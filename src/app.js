import {
  applyLocalIconsToDataset,
  indexLocalIconFiles,
  resolveLocalIcon,
  revokeLocalIcons,
} from './data/icons.js?v=14';
import { fetchLiveDataset, loadLocalDatasetFiles } from './data/loader.js?v=14';
import { getWeaponMetaGuide, resolveCommunityMetaLoadout } from './data/metaGuide.js?v=14';
import { diagnoseWeapon } from './engine/diagnosis.js?v=14';
import {
  AUTO_BUILD_PRESETS,
  calculateLoadoutStats,
  DEFAULT_FILTERS,
  DEFAULT_WEIGHTS,
  getDefaultLoadout,
  optimizeLoadout,
} from './engine/stats.js?v=14';
import { renderArsenalView } from './ui/arsenalView.js?v=14';
import { renderCompareOverlayView } from './ui/compareOverlayView.js?v=14';
import { renderCheatSheetModal, renderLocalDataModal } from './ui/modals.js?v=14';
import { esc, icon } from './ui/svg.js?v=14';
import { renderWorkbenchInspector, renderWorkbenchView } from './ui/workbenchView.js?v=14';

const rootEl = document.getElementById('root');

const state = {
  // Screens: 'arsenal' (home) | 'workbench' | 'compare'
  screen: 'arsenal',
  previousScreen: 'arsenal',

  rawDataset: null,
  dataset: null,
  loading: true,
  error: null,
  localIcons: null,
  localIconsMatched: 0,
  toast: null,
  toastTimer: null,

  // Screen 1: Arsenal
  arsenalCategory: 'Alle',
  arsenalQuery: '',
  arsenalSort: 'meta',
  compareWeaponIds: [],

  // Screen 2: Werkbank
  selectedWeaponId: null,
  slotOverrides: {},
  activePresetKey: 'stock',
  activePresetLabel: null,
  builderActiveSlot: 'sight',
  builderSlotSearch: '',
  builderSlotSort: 'recommended',
  builderSlotSubFilter: 'all',
  builderTileMode: 'diff',
  mobileStatsOpen: false,
  mobilePreviewOption: null,
  savedBuilds: [],
  justSavedBuild: false,

  // Screen 3: Compare
  compareMode: 'weapons',

  // On-Demand Modals
  cheatSheetOpen: false,
  localModalOpen: false,
  localModalError: null,
};

function isMobileWorkbenchViewport() {
  return (
    typeof window !== 'undefined' &&
    (window.innerWidth < 1080 || Boolean(window.matchMedia?.('(hover: none)').matches))
  );
}

// Hidden file inputs persisted outside #root so re-renders never drop file pickers
const jsonFileInput = document.createElement('input');
jsonFileInput.type = 'file';
jsonFileInput.multiple = true;
jsonFileInput.accept = '.json,.csv';
jsonFileInput.style.display = 'none';
document.body.appendChild(jsonFileInput);

const folderFileInput = document.createElement('input');
folderFileInput.type = 'file';
folderFileInput.multiple = true;
folderFileInput.setAttribute('webkitdirectory', '');
folderFileInput.style.display = 'none';
document.body.appendChild(folderFileInput);

function showToast(message) {
  if (state.toastTimer) window.clearTimeout(state.toastTimer);
  state.toast = message;
  state.toastTimer = window.setTimeout(() => {
    state.toast = null;
    render();
  }, 4500);
}

function syncDerivedDataset() {
  const { dataset, matchedItems } = applyLocalIconsToDataset(state.rawDataset, state.localIcons);
  state.dataset = dataset;
  state.localIconsMatched = matchedItems;

  if (!dataset || dataset.weapons.length === 0) return;

  if (
    !state.selectedWeaponId ||
    !dataset.weapons.some((w) => w.idLower === state.selectedWeaponId)
  ) {
    const m4 = dataset.weapons.find((w) => w.name.toLowerCase() === 'm4');
    state.selectedWeaponId = (m4 ?? dataset.weapons[0]).idLower;
  }

  state.compareWeaponIds = state.compareWeaponIds.filter((id) =>
    dataset.weapons.some((w) => w.idLower === id)
  );
}

function getDerivedViewState() {
  const ds = state.dataset;
  const activeWeapon = ds
    ? ds.weapons.find((w) => w.idLower === state.selectedWeaponId) ?? ds.weapons[0] ?? null
    : null;

  const baseOptimization = activeWeapon
    ? optimizeLoadout(activeWeapon, DEFAULT_WEIGHTS, DEFAULT_FILTERS, 'weighted')
    : null;

  let effectiveLoadout = null;
  if (activeWeapon) {
    const def = getDefaultLoadout(activeWeapon);
    const resolveSlot = (slot) => {
      if (slot in state.slotOverrides) {
        const id = state.slotOverrides[slot];
        if (!id) return null;
        return activeWeapon.compatibleSlots[slot].find((a) => a.idLower === id) ?? null;
      }
      return def[slot];
    };
    effectiveLoadout = {
      sight: resolveSlot('sight'),
      muzzle: resolveSlot('muzzle'),
      underbarrel: resolveSlot('underbarrel'),
      magazine: resolveSlot('magazine'),
    };
  }

  const effectiveStats =
    activeWeapon && effectiveLoadout
      ? calculateLoadoutStats(activeWeapon, effectiveLoadout)
      : null;

  const hasAnyEquippedMod = Boolean(
    activeWeapon &&
      effectiveLoadout &&
      (effectiveLoadout.sight !== null ||
        effectiveLoadout.muzzle !== null ||
        effectiveLoadout.underbarrel !== null ||
        (effectiveLoadout.magazine !== null &&
          effectiveLoadout.magazine.idLower !== activeWeapon.defaultMagazineId))
  );

  const savedBuilds = state.localIcons
    ? state.savedBuilds.map((b) => {
        const patch = (att) => {
          if (!att) return null;
          const url = resolveLocalIcon(att.icon, state.localIcons);
          return url ? { ...att, imageUrl: url } : att;
        };
        const wUrl = resolveLocalIcon(b.weapon.icon, state.localIcons);
        return {
          ...b,
          weapon: wUrl ? { ...b.weapon, imageUrl: wUrl } : b.weapon,
          loadout: {
            sight: patch(b.loadout.sight),
            muzzle: patch(b.loadout.muzzle),
            underbarrel: patch(b.loadout.underbarrel),
            magazine: patch(b.loadout.magazine),
          },
        };
      })
    : state.savedBuilds;

  return {
    ...state,
    activeWeapon,
    baseOptimization,
    effectiveLoadout,
    effectiveStats,
    hasAnyEquippedMod,
    savedBuilds,
  };
}

function renderHeader(view) {
  return `
    <header class="site-header">
      <div class="container header-inner">
        <button type="button" class="brand brand-btn" data-action="go-arsenal" title="Zurück zum Arsenal">
          <div class="brand-mark">${icon('crosshair', 19)}</div>
          <div style="text-align:left;">
            <div class="brand-title">WARDOGS <span class="brand-sub">Loadout Optimizer</span></div>
            <div class="brand-meta">
              ${
                view.dataset
                  ? `<span class="font-mono" style="color:var(--text-secondary);">Build ${esc(view.dataset.gameBuild)}</span>
                     <span class="badge ${view.dataset.source === 'live' ? 'badge-emerald' : 'badge-sky'}" style="font-size:10px;padding:0 5px;">${view.dataset.source === 'live' ? 'Live' : 'Lokal'}</span>`
                  : `<span>Live-Spieldaten</span>`
              }
            </div>
          </div>
        </button>

        <div class="header-controls">
          ${
            view.savedBuilds.length > 0
              ? `
            <button
              type="button"
              class="btn btn-secondary btn-sm ${view.screen === 'compare' && view.compareMode === 'builds' ? 'is-active-header' : ''}"
              data-action="open-compare"
              data-compare-mode="builds"
            >
              ${icon('bookmark', 13)}
              <span class="hide-xs">Gemerkt (${view.savedBuilds.length})</span>
              <span class="show-xs">${view.savedBuilds.length}</span>
            </button>
          `
              : ''
          }

          <button
            type="button"
            class="btn btn-secondary btn-sm"
            data-action="open-cheatsheet"
            title="Die 4 Season-3 Meta-Regeln & Slot-Favoriten"
          >
            ${icon('book', 13)}
            <span class="hide-xs">Meta-Spickzettel</span>
            <span class="show-xs">Meta</span>
          </button>

          <button
            type="button"
            class="btn btn-icon"
            ${view.loading ? 'disabled' : ''}
            data-action="refresh-live"
            title="Neueste Spieldaten live neu laden"
            aria-label="Live-Spieldaten aktualisieren"
          >
            ${icon('refresh', 15, view.loading ? 'spin text-amber' : '')}
          </button>
        </div>
      </div>
    </header>
  `;
}

let lastBuilderHoverKey = null;

function render() {
  lastBuilderHoverKey = null;
  const view = getDerivedViewState();
  if (typeof document !== 'undefined' && document.body) {
    const sheetActive =
      view.screen === 'workbench' && Boolean(state.mobileStatsOpen || state.mobilePreviewOption);
    document.body.classList.toggle('is-sheet-open', sheetActive);
  }

  let mainContent = '';
  if (view.loading && !view.dataset) {
    mainContent = `
      <div style="min-height:60vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;">
        <span class="text-amber">${icon('loader', 34, 'spin')}</span>
        <div>
          <h1 class="sub-heading" style="font-size:17px;">Lade aktuelle WARDOGS-Spieldaten…</h1>
          <p class="muted" style="margin:6px 0 0;font-size:12px;">
            Live-Abruf von warpuppies.github.io/wardogs-data
          </p>
        </div>
      </div>
    `;
  } else if (!view.loading && view.error && !view.dataset) {
    mainContent = `
      <div class="card stack-md" style="max-width:480px;margin:48px auto;text-align:center;border-color:var(--border-rose);padding:28px;">
        <div style="width:44px;height:44px;margin:0 auto;border-radius:12px;background:var(--rose-bg);color:var(--rose-light);display:flex;align-items:center;justify-content:center;">
          ${icon('alert', 22)}
        </div>
        <h1 class="sub-heading" style="font-size:17px;">Live-Spieldaten nicht erreichbar</h1>
        <p class="muted" style="margin:0;font-size:12px;line-height:1.5;">${esc(view.error)}</p>
        <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;padding-top:4px;">
          <button type="button" class="btn btn-primary btn-sm" data-action="refresh-live">${icon('refresh', 13)} <span>Erneut versuchen</span></button>
          <button type="button" class="btn btn-secondary btn-sm" data-action="open-local-modal">${icon('upload', 13)} <span>Lokale Dateien</span></button>
        </div>
      </div>
    `;
  } else if (view.dataset) {
    if (view.screen === 'workbench') {
      mainContent = renderWorkbenchView(view);
    } else if (view.screen === 'compare') {
      mainContent = renderCompareOverlayView(view);
    } else {
      mainContent = renderArsenalView(view);
    }
  }

  rootEl.innerHTML = `
    <div class="app-shell">
      ${renderHeader(view)}

      ${
        view.toast
          ? `
        <div class="container">
          <div class="toast-bar">
            <span>${esc(view.toast)}</span>
            <button type="button" style="background:none;border:none;color:inherit;padding:2px;" data-action="dismiss-toast" aria-label="Hinweis schließen">${icon('x', 14)}</button>
          </div>
        </div>
      `
          : ''
      }

      <main class="container app-main">
        ${mainContent}
      </main>

      <footer class="site-footer">
        <div class="container footer-inner">
          <div>
            Live-Spieldaten:
            <a href="https://warpuppies.github.io/wardogs-data/" target="_blank" rel="noreferrer" style="color:var(--text-secondary);">warpuppies.github.io/wardogs-data</a>
            · 100 % deterministische Berechnung
          </div>
          <div style="display:flex;align-items:center;gap:14px;">
            <button type="button" class="footer-link-btn" data-action="open-local-modal">
              Lokale Dateien / Icons${view.localIconsMatched > 0 ? ` (${view.localIconsMatched})` : ''}
            </button>
          </div>
        </div>
      </footer>

      ${renderCheatSheetModal(view.cheatSheetOpen)}
      ${renderLocalDataModal({
        open: view.localModalOpen,
        error: view.localModalError,
        localIconsCount: view.localIcons ? view.localIcons.fileCount : 0,
        localIconsMatched: view.localIconsMatched,
      })}
    </div>
  `;
}

async function refreshLive(isManual = false) {
  state.loading = true;
  state.error = null;
  render();
  try {
    const ds = await fetchLiveDataset();
    state.rawDataset = ds;
    syncDerivedDataset();
    if (isManual) {
      showToast(`Live-Spieldaten aktualisiert (Build ${ds.gameBuild}, ${ds.weapons.length} Waffen).`);
    }
  } catch (err) {
    state.error = err instanceof Error ? err.message : 'Unbekannter Fehler beim Laden.';
  } finally {
    state.loading = false;
    render();
  }
}

function applyWorkbenchPreset(presetId, weapon) {
  if (!weapon) return;
  if (presetId === 'stock') {
    state.slotOverrides = {};
    state.activePresetKey = 'stock';
    state.activePresetLabel = 'Basis ($0)';
    return;
  }

  if (presetId === 'community_meta') {
    const meta = getWeaponMetaGuide(weapon);
    if (!meta) return;
    const lo = resolveCommunityMetaLoadout(weapon, meta);
    state.slotOverrides = {
      sight: lo.sight?.idLower ?? null,
      muzzle: lo.muzzle?.idLower ?? null,
      underbarrel: lo.underbarrel?.idLower ?? null,
      magazine: lo.magazine?.idLower ?? null,
    };
    state.activePresetKey = 'community_meta';
    state.activePresetLabel = 'Season-3 Meta';
    return;
  }

  if (presetId === 'counter') {
    const diag = diagnoseWeapon(weapon, state.dataset.weapons);
    const lo = diag.counterBuild.optimalLoadout;
    state.slotOverrides = {
      sight: lo.sight?.idLower ?? null,
      muzzle: lo.muzzle?.idLower ?? null,
      underbarrel: lo.underbarrel?.idLower ?? null,
      magazine: lo.magazine?.idLower ?? null,
    };
    state.activePresetKey = 'counter';
    state.activePresetLabel = 'Schwächen-Ausgleich';
    return;
  }

  const preset = AUTO_BUILD_PRESETS.find((p) => p.id === presetId);
  if (!preset) return;
  const res = optimizeLoadout(
    weapon,
    preset.weights,
    { ...DEFAULT_FILTERS, ...(preset.filterPatch ?? {}) },
    preset.mode ?? 'weighted'
  );
  state.slotOverrides = {
    sight: res.optimalLoadout.sight?.idLower ?? null,
    muzzle: res.optimalLoadout.muzzle?.idLower ?? null,
    underbarrel: res.optimalLoadout.underbarrel?.idLower ?? null,
    magazine: res.optimalLoadout.magazine?.idLower ?? null,
  };
  state.activePresetKey = preset.id;
  state.activePresetLabel = preset.label;
}

/* ---- Global Event Delegation ---- */
rootEl.addEventListener('click', (e) => {
  const target = e.target.closest('[data-action]');
  if (!target) return;

  const action = target.dataset.action;
  const view = getDerivedViewState();

  switch (action) {
    /* Navigation */
    case 'go-arsenal': {
      state.screen = 'arsenal';
      state.mobileStatsOpen = false;
      state.mobilePreviewOption = null;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      render();
      break;
    }
    case 'go-workbench-back': {
      state.screen = 'workbench';
      state.mobileStatsOpen = false;
      state.mobilePreviewOption = null;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      render();
      break;
    }
    case 'open-workbench': {
      const wId = target.dataset.weaponId;
      if (wId && wId !== state.selectedWeaponId) {
        state.selectedWeaponId = wId;
        state.slotOverrides = {};
        state.activePresetKey = 'stock';
        state.activePresetLabel = null;
        state.builderSlotSearch = '';
        state.builderSlotSubFilter = 'all';
      }
      state.mobileStatsOpen = false;
      state.mobilePreviewOption = null;
      state.screen = 'workbench';
      window.scrollTo({ top: 0, behavior: 'smooth' });
      render();
      break;
    }
    case 'open-compare': {
      state.previousScreen = state.screen === 'compare' ? state.previousScreen : state.screen;
      state.compareMode = target.dataset.compareMode || 'weapons';
      state.mobileStatsOpen = false;
      state.mobilePreviewOption = null;
      state.screen = 'compare';
      window.scrollTo({ top: 0, behavior: 'smooth' });
      render();
      break;
    }
    case 'compare-switch-mode': {
      state.compareMode = target.dataset.mode || 'weapons';
      render();
      break;
    }

    /* Arsenal Filters & Compare Selection */
    case 'arsenal-category': {
      state.arsenalCategory = target.dataset.category;
      render();
      break;
    }
    case 'arsenal-sort': {
      state.arsenalSort = target.dataset.sort;
      render();
      break;
    }
    case 'arsenal-clear-filters': {
      state.arsenalCategory = 'Alle';
      state.arsenalQuery = '';
      state.arsenalSort = 'meta';
      render();
      break;
    }
    case 'toggle-compare-weapon': {
      const id = target.dataset.weaponId;
      if (!id) break;
      if (state.compareWeaponIds.includes(id)) {
        state.compareWeaponIds = state.compareWeaponIds.filter((x) => x !== id);
      } else if (state.compareWeaponIds.length < 3) {
        state.compareWeaponIds = [...state.compareWeaponIds, id];
      }
      render();
      break;
    }
    case 'clear-compare-weapons': {
      state.compareWeaponIds = [];
      render();
      break;
    }

    /* Workbench Actions */
    case 'wb-preset': {
      applyWorkbenchPreset(target.dataset.preset, view.activeWeapon);
      state.mobileStatsOpen = false;
      state.mobilePreviewOption = null;
      render();
      break;
    }
    case 'builder-focus-slot': {
      const slot = target.dataset.slot;
      if (slot && slot !== state.builderActiveSlot) {
        state.builderActiveSlot = slot;
        state.builderSlotSearch = '';
        state.builderSlotSubFilter = 'all';
        state.mobilePreviewOption = null;
        render();
      }
      break;
    }
    case 'builder-slot-subfilter': {
      state.builderSlotSubFilter = target.dataset.subfilter;
      render();
      break;
    }
    case 'builder-slot-sort': {
      state.builderSlotSort = target.dataset.sort;
      render();
      break;
    }
    case 'builder-tile-mode': {
      const mode = target.dataset.mode;
      if (mode && mode !== state.builderTileMode) {
        state.builderTileMode = mode;
        render();
      }
      break;
    }
    case 'builder-select-slot': {
      const slot = target.dataset.slot;
      const attId = target.dataset.attId;
      const immediate = target.dataset.immediate === 'true';

      // Mobile / Touch: preview before applying so users see the full diff first
      if (!immediate && isMobileWorkbenchViewport() && view.effectiveLoadout) {
        const currentId = view.effectiveLoadout[slot]?.idLower ?? '__null__';
        if (currentId === attId) {
          state.mobilePreviewOption = null;
          state.mobileStatsOpen = true;
        } else {
          state.mobilePreviewOption = { slot, attId };
          state.mobileStatsOpen = false;
        }
        render();
        break;
      }

      state.slotOverrides = {
        ...state.slotOverrides,
        [slot]: attId === '__null__' ? null : attId,
      };
      state.activePresetKey = null;
      state.activePresetLabel = 'Eigener Build';
      state.mobilePreviewOption = null;
      render();
      break;
    }
    case 'open-mobile-stats': {
      state.mobilePreviewOption = null;
      state.mobileStatsOpen = true;
      render();
      break;
    }
    case 'close-mobile-sheet': {
      if (target.classList.contains('wb-sheet-backdrop') && e.target !== target) {
        break;
      }
      state.mobileStatsOpen = false;
      state.mobilePreviewOption = null;
      render();
      break;
    }
    case 'mobile-apply-preview': {
      if (!state.mobilePreviewOption) break;
      const { slot, attId } = state.mobilePreviewOption;
      state.slotOverrides = {
        ...state.slotOverrides,
        [slot]: attId === '__null__' ? null : attId,
      };
      state.activePresetKey = null;
      state.activePresetLabel = 'Eigener Build';
      state.mobilePreviewOption = null;
      state.mobileStatsOpen = false;
      render();
      break;
    }
    case 'save-current-build': {
      if (!view.activeWeapon || !view.effectiveLoadout || !view.effectiveStats) break;
      const entry = {
        label: `Build ${state.savedBuilds.length + 1}`,
        weapon: view.activeWeapon,
        loadout: { ...view.effectiveLoadout },
        stats: { ...view.effectiveStats },
        presetName: state.activePresetLabel || 'Eigener Build',
        pinnedAt: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      state.savedBuilds =
        state.savedBuilds.length >= 3
          ? [...state.savedBuilds.slice(1), entry]
          : [...state.savedBuilds, entry];
      state.justSavedBuild = true;
      render();
      window.setTimeout(() => {
        state.justSavedBuild = false;
        render();
      }, 1400);
      break;
    }
    case 'remove-saved-build': {
      state.savedBuilds = state.savedBuilds.filter((b) => b.pinnedAt !== target.dataset.pinnedAt);
      render();
      break;
    }
    case 'adopt-saved-build': {
      const b = state.savedBuilds.find((x) => x.pinnedAt === target.dataset.pinnedAt);
      if (!b) break;
      state.selectedWeaponId = b.weapon.idLower;
      state.slotOverrides = {
        sight: b.loadout.sight?.idLower ?? null,
        muzzle: b.loadout.muzzle?.idLower ?? null,
        underbarrel: b.loadout.underbarrel?.idLower ?? null,
        magazine: b.loadout.magazine?.idLower ?? null,
      };
      state.activePresetKey = null;
      state.activePresetLabel = b.presetName;
      state.screen = 'workbench';
      window.scrollTo({ top: 0, behavior: 'smooth' });
      render();
      break;
    }

    /* Modals & Utilities */
    case 'open-cheatsheet': {
      state.cheatSheetOpen = true;
      render();
      break;
    }
    case 'close-cheatsheet': {
      state.cheatSheetOpen = false;
      render();
      break;
    }
    case 'close-cheatsheet-backdrop': {
      if (e.target === target) {
        state.cheatSheetOpen = false;
        render();
      }
      break;
    }
    case 'open-local-modal': {
      state.localModalOpen = true;
      state.localModalError = null;
      render();
      break;
    }
    case 'close-local-modal': {
      state.localModalOpen = false;
      render();
      break;
    }
    case 'close-local-modal-backdrop': {
      if (e.target === target) {
        state.localModalOpen = false;
        render();
      }
      break;
    }
    case 'trigger-json-upload': {
      jsonFileInput.value = '';
      jsonFileInput.click();
      break;
    }
    case 'trigger-folder-upload': {
      folderFileInput.value = '';
      folderFileInput.click();
      break;
    }
    case 'refresh-live': {
      refreshLive(true);
      break;
    }
    case 'dismiss-toast': {
      state.toast = null;
      render();
      break;
    }
  }
});

// Live search inputs
rootEl.addEventListener('input', (e) => {
  const kind = e.target.dataset?.input;
  if (!kind) return;

  if (kind === 'arsenal-query') {
    state.arsenalQuery = e.target.value;
    render();
    const el = document.getElementById('arsenal-search');
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  } else if (kind === 'builder-slot-search') {
    state.builderSlotSearch = e.target.value;
    render();
    const el = document.getElementById('builder-slot-search');
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }
});

// Instant hover preview in Werkbank (deduplicated DOM patch, zero flicker; desktop only)
rootEl.addEventListener('mouseover', (e) => {
  if (isMobileWorkbenchViewport()) return;
  const slotOpt = e.target.closest('[data-hover-slot]');
  if (slotOpt && state.screen === 'workbench') {
    const slot = slotOpt.dataset.hoverSlot;
    const attId = slotOpt.dataset.hoverAtt;
    const hoverKey = `${slot}:${attId}`;
    if (hoverKey === lastBuilderHoverKey) return;
    lastBuilderHoverKey = hoverKey;

    const view = getDerivedViewState();
    const stickyEl = document.getElementById('builder-sticky-stats');
    if (stickyEl && view.dataset && view.activeWeapon && view.effectiveLoadout && view.effectiveStats) {
      const att =
        attId === '__null__'
          ? null
          : view.activeWeapon.compatibleSlots[slot].find((a) => a.idLower === attId) ?? null;
      const currentId = view.effectiveLoadout[slot]?.idLower ?? null;
      const nextId = att?.idLower ?? null;
      const previewStats =
        currentId === nextId
          ? null
          : calculateLoadoutStats(view.activeWeapon, { ...view.effectiveLoadout, [slot]: att });

      stickyEl.classList.toggle('is-previewing', Boolean(previewStats));
      stickyEl.innerHTML = renderWorkbenchInspector({
        weapon: view.activeWeapon,
        allWeapons: view.dataset.weapons,
        effectiveLoadout: view.effectiveLoadout,
        effectiveStats: view.effectiveStats,
        previewStats,
        hoveredOption: previewStats ? { slot, attachment: att } : null,
        activeSlot: slot,
        currentSlotAttachment: view.effectiveLoadout[slot] ?? null,
      });
    }
  }
});

rootEl.addEventListener('mouseout', (e) => {
  if (isMobileWorkbenchViewport()) return;
  const menu = e.target.closest('[data-hover-clear-slot]');
  if (menu && !menu.contains(e.relatedTarget) && state.screen === 'workbench') {
    lastBuilderHoverKey = null;
    const clearSlot = menu.dataset.hoverClearSlot;
    const view = getDerivedViewState();
    const stickyEl = document.getElementById('builder-sticky-stats');
    if (stickyEl && view.dataset && view.activeWeapon && view.effectiveLoadout && view.effectiveStats) {
      stickyEl.classList.remove('is-previewing');
      stickyEl.innerHTML = renderWorkbenchInspector({
        weapon: view.activeWeapon,
        allWeapons: view.dataset.weapons,
        effectiveLoadout: view.effectiveLoadout,
        effectiveStats: view.effectiveStats,
        previewStats: null,
        hoveredOption: null,
        activeSlot: clearSlot,
        currentSlotAttachment: view.effectiveLoadout[clearSlot] ?? null,
      });
    }
  }
});

// Escape closes modals and mobile preview/stats sheet
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (state.cheatSheetOpen || state.localModalOpen || state.mobileStatsOpen || state.mobilePreviewOption) {
    state.cheatSheetOpen = false;
    state.localModalOpen = false;
    state.mobileStatsOpen = false;
    state.mobilePreviewOption = null;
    render();
  }
});

jsonFileInput.addEventListener('change', async (e) => {
  const files = e.target.files;
  if (!files || files.length === 0) return;
  try {
    const ds = await loadLocalDatasetFiles(files);
    state.rawDataset = ds;
    state.localModalError = null;
    state.localModalOpen = false;
    syncDerivedDataset();
    showToast(`Lokale Spieldaten geladen (Build ${ds.gameBuild}, ${ds.weapons.length} Waffen).`);
    render();
  } catch (err) {
    state.localModalError = err instanceof Error ? err.message : 'Fehler beim Einlesen.';
    render();
  }
});

folderFileInput.addEventListener('change', (e) => {
  const files = e.target.files;
  if (!files || files.length === 0) return;
  const idx = indexLocalIconFiles(files);
  if (idx.fileCount === 0) {
    state.localModalError = 'Keine PNG/WebP/JPG-Dateien im Ordner gefunden.';
    render();
    return;
  }
  revokeLocalIcons(state.localIcons);
  state.localIcons = idx;
  state.localModalError = null;
  state.localModalOpen = false;
  syncDerivedDataset();
  showToast(`${state.localIconsMatched} Item-Icons aus dem lokalen Ordner zugeordnet.`);
  render();
});

// Boot
refreshLive(false);
