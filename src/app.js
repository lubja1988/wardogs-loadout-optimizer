import {
  applyLocalIconsToDataset,
  indexLocalIconFiles,
  resolveLocalIcon,
  revokeLocalIcons,
} from './data/icons.js';
import { fetchLiveDataset, loadLocalDatasetFiles } from './data/loader.js';
import { getWeaponMetaGuide, resolveCommunityMetaLoadout } from './data/metaGuide.js';
import { diagnoseWeapon } from './engine/diagnosis.js';
import {
  AUTO_BUILD_PRESETS,
  calculateLoadoutStats,
  DEFAULT_FILTERS,
  DEFAULT_WEIGHTS,
  getDefaultLoadout,
  optimizeLoadout,
} from './engine/stats.js';
import { renderAnalysisView } from './ui/analysisView.js';
import { renderBuilderView, renderStickyStatsInner } from './ui/builderView.js';
import { renderCompareView } from './ui/compareView.js';
import {
  renderLocalDataModal,
  renderWeaponPickerModal,
  renderWeaponPickerPreview,
} from './ui/modals.js';
import { esc, icon } from './ui/svg.js';

const rootEl = document.getElementById('root');

const state = {
  rawDataset: null,
  dataset: null,
  localIcons: null,
  localIconsMatched: 0,
  loading: true,
  error: null,
  toast: null,
  toastTimer: null,

  activeTab: 'compare',
  compareSubTab: 'weapons',
  compareWeaponIds: [],
  compareAttSlot: 'muzzle',
  compareAttIdsBySlot: {},

  selectedWeaponId: null,
  slotOverrides: {},
  activePresetId: null,
  customPresetLabel: null,
  savedBuilds: [],
  justSavedBuild: false,
  builderActiveSlot: 'sight',
  builderSlotSearch: '',
  builderSlotSort: 'level',
  builderSlotSubFilter: 'all',
  builderTileMode: 'diff',

  analysisSlot: 'underbarrel',
  analysisFilter: 'all',
  analysisRulesExpanded: false,

  openDropdownId: null,
  dropdownSearch: '',
  dropdownCategory: 'Alle',

  weaponPickerOpen: false,
  pickerQuery: '',
  pickerCategory: 'Alle',
  pickerHoverId: null,

  localModalOpen: false,
  localModalError: null,
};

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
  }, 5000);
}

function syncDerivedDataset() {
  const { dataset, matchedItems } = applyLocalIconsToDataset(state.rawDataset, state.localIcons);
  state.dataset = dataset;
  state.localIconsMatched = matchedItems;

  if (!dataset || dataset.weapons.length === 0) return;

  // Ensure default Compare weapons (M4 + AK74)
  if (state.compareWeaponIds.length === 0) {
    const m4 = dataset.weapons.find((w) => w.name.toLowerCase() === 'm4');
    const ak = dataset.weapons.find((w) => w.name.toLowerCase().includes('ak74'));
    const picks = [];
    if (m4) picks.push(m4.idLower);
    if (ak && ak.idLower !== m4?.idLower) picks.push(ak.idLower);
    for (const w of dataset.weapons) {
      if (picks.length >= 2) break;
      if (!picks.includes(w.idLower)) picks.push(w.idLower);
    }
    state.compareWeaponIds = picks;
  }

  // Ensure valid active weapon
  if (
    !state.selectedWeaponId ||
    !dataset.weapons.some((w) => w.idLower === state.selectedWeaponId)
  ) {
    const def =
      dataset.weapons.find((w) => w.name.toLowerCase() === 'm4' && !w.unableToEquipAttachments) ??
      dataset.weapons.find((w) => !w.unableToEquipAttachments) ??
      dataset.weapons[0];
    state.selectedWeaponId = def.idLower;
  }
}

function getDerivedViewState() {
  const dataset = state.dataset;
  const activeWeapon =
    dataset && state.selectedWeaponId
      ? dataset.weapons.find((w) => w.idLower === state.selectedWeaponId) ?? null
      : null;

  const baseOptimization = activeWeapon
    ? optimizeLoadout(activeWeapon, DEFAULT_WEIGHTS, DEFAULT_FILTERS, 'max_net_gain')
    : null;

  let effectiveLoadout = null;
  let effectiveStats = null;
  let hasAnyEquippedMod = false;

  if (activeWeapon) {
    const def = getDefaultLoadout(activeWeapon);
    const pick = (slot) => {
      if (!Object.prototype.hasOwnProperty.call(state.slotOverrides, slot)) return def[slot];
      const ovId = state.slotOverrides[slot];
      if (!ovId) return null;
      return activeWeapon.compatibleSlots[slot].find((a) => a.idLower === ovId) ?? def[slot];
    };
    effectiveLoadout = {
      sight: pick('sight'),
      muzzle: pick('muzzle'),
      underbarrel: pick('underbarrel'),
      magazine: pick('magazine'),
    };
    effectiveStats = calculateLoadoutStats(activeWeapon, effectiveLoadout);
    const nonDefaultMag =
      effectiveLoadout.magazine !== null &&
      effectiveLoadout.magazine.idLower !== activeWeapon.defaultMagazineId;
    hasAnyEquippedMod = Boolean(
      effectiveLoadout.sight ||
        effectiveLoadout.muzzle ||
        effectiveLoadout.underbarrel ||
        nonDefaultMag
    );
  }

  const activePresetName =
    state.customPresetLabel ??
    (state.activePresetId
      ? AUTO_BUILD_PRESETS.find((p) => p.id === state.activePresetId)?.label ?? null
      : null);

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
    activePresetName,
    savedBuilds,
  };
}

function renderHeader(view) {
  const navItems = [
    {
      id: 'compare',
      label: 'Vergleich',
      ic: 'scale',
      badge: view.savedBuilds.length > 0 ? String(view.savedBuilds.length) : null,
    },
    { id: 'builder', label: 'Loadout Builder', ic: 'sliders', badge: null },
    { id: 'analysis', label: 'Analyse & Meta', ic: 'activity', badge: 'S3' },
  ];

  return `
    <header class="site-header">
      <div class="container header-inner">
        <div class="brand">
          <div class="brand-mark">${icon('crosshair', 20)}</div>
          <div>
            <div class="brand-title">WARDOGS <span>Loadout Optimizer</span></div>
            <div class="brand-meta">
              <span>Live-Spieldaten</span>
              ${
                view.dataset
                  ? `<span>·</span><span class="font-mono" style="color:var(--text-secondary);">Build ${esc(view.dataset.gameBuild)}</span>
                     <span class="badge ${view.dataset.source === 'live' ? 'badge-emerald' : 'badge-sky'}" style="font-size:10px;padding:0 5px;">${view.dataset.source === 'live' ? 'Live' : 'Lokal'}</span>`
                  : ''
              }
            </div>
          </div>
        </div>

        <div class="header-controls">
          <nav class="nav-tabs" aria-label="Hauptnavigation">
            ${navItems
              .map(
                (item) => `
              <button type="button" class="nav-tab ${view.activeTab === item.id ? 'is-active' : ''}" data-action="nav-tab" data-tab="${item.id}">
                ${icon(item.ic, 14)}
                <span>${esc(item.label)}</span>
                ${item.badge ? `<span class="nav-badge ${item.id === 'analysis' ? 'is-amber' : ''}">${esc(item.badge)}</span>` : ''}
              </button>
            `
              )
              .join('')}
          </nav>

          <button type="button" class="btn btn-icon" ${view.loading ? 'disabled' : ''} data-action="refresh-live" title="Neueste Spieldaten live von warpuppies.github.io neu laden" aria-label="Live-Spieldaten aktualisieren">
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

  let mainContent = '';
  if (view.loading && !view.dataset) {
    mainContent = `
      <div style="min-height:60vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;">
        <span class="text-amber">${icon('loader', 36, 'spin')}</span>
        <div>
          <h1 class="sub-heading" style="font-size:18px;">Lade aktuelle WARDOGS-Spieldaten…</h1>
          <p class="muted" style="margin:6px 0 0;font-size:12px;">
            Live-Abruf von items.json, weapons.json, attachments.json, ammo.json &amp; weapon-compatibility.csv
          </p>
        </div>
      </div>
    `;
  } else if (!view.loading && view.error && !view.dataset) {
    mainContent = `
      <div class="card stack-md" style="max-width:520px;margin:40px auto;text-align:center;border-color:var(--border-rose);padding:30px;">
        <div style="width:48px;height:48px;margin:0 auto;border-radius:12px;background:var(--rose-bg);color:var(--rose-light);display:flex;align-items:center;justify-content:center;">
          ${icon('alert', 24)}
        </div>
        <h1 class="sub-heading" style="font-size:18px;">Live-Spieldaten konnten nicht geladen werden</h1>
        <p class="muted" style="margin:0;font-size:12px;line-height:1.55;">${esc(view.error)}</p>
        <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;padding-top:6px;">
          <button type="button" class="btn btn-primary" data-action="refresh-live">${icon('refresh', 14)} <span>Erneut versuchen</span></button>
          <button type="button" class="btn btn-secondary" data-action="open-local-modal">${icon('upload', 14)} <span>Lokale JSONs laden</span></button>
        </div>
      </div>
    `;
  } else if (view.dataset) {
    if (view.activeTab === 'compare') mainContent = renderCompareView(view);
    else if (view.activeTab === 'builder') mainContent = renderBuilderView(view);
    else mainContent = renderAnalysisView(view);
  }

  rootEl.innerHTML = `
    <div class="app-shell">
      ${renderHeader(view)}

      ${
        view.toast
          ? `
        <div class="container">
          <div class="toast-bar">
            <span style="display:inline-flex;align-items:center;gap:8px;">
              ${icon('checkCircle', 15)}
              <span>${esc(view.toast)}</span>
            </span>
            <button type="button" class="btn btn-ghost btn-sm" style="border:none;color:var(--emerald-soft);" data-action="dismiss-toast">OK</button>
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
          <span>WARDOGS Loadout Optimizer · Deterministische Berechnung auf Live-Spieldaten</span>
          <div style="display:flex;align-items:center;gap:16px;">
            ${
              view.dataset
                ? `<span class="font-mono">${view.dataset.weapons.length} Waffen · ${view.dataset.attachments.length} Attachments · Build ${esc(view.dataset.gameBuild)}</span>`
                : ''
            }
            <button type="button" class="btn btn-ghost btn-sm" style="border:none;padding:2px 4px;text-decoration:underline;" data-action="open-local-modal">
              Daten &amp; Icons
            </button>
          </div>
        </div>
      </footer>

      ${renderWeaponPickerModal(view)}
      ${renderLocalDataModal(view)}
    </div>
  `;

  // Restore focus on active search input if user was typing
  if (state.weaponPickerOpen) {
    const input = document.getElementById('weapon-picker-search');
    if (input && document.activeElement !== input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  } else if (state.openDropdownId) {
    const input = rootEl.querySelector('[data-input="dropdown-search"]');
    if (input && document.activeElement !== input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }
}

async function loadLiveData(withToast = false) {
  state.loading = true;
  state.error = null;
  render();
  try {
    const ds = await fetchLiveDataset();
    state.rawDataset = ds;
    syncDerivedDataset();
    if (withToast) {
      showToast(
        `Neueste Spieldaten geladen (Build ${ds.gameBuild} · ${ds.weapons.length} Waffen · ${ds.attachments.length} Attachments).`
      );
    }
  } catch (err) {
    state.error = err instanceof Error ? err.message : 'Spieldaten konnten nicht geladen werden.';
  } finally {
    state.loading = false;
    render();
  }
}

/* ---- Event Delegation ---- */
rootEl.addEventListener('click', (e) => {
  const target = e.target.closest('[data-action], [data-stop-propagation]');

  // Close open dropdown if clicking outside any dropdown-wrap
  if (!e.target.closest('.dropdown-wrap') && state.openDropdownId) {
    state.openDropdownId = null;
    state.dropdownSearch = '';
    if (!target || target.dataset.action !== 'toggle-dropdown') {
      render();
    }
  }

  if (!target) return;
  if (target.dataset.stopPropagation === 'true' && !target.dataset.action) return;

  const action = target.dataset.action;
  if (!action) return;

  const view = getDerivedViewState();

  switch (action) {
    case 'nav-tab': {
      state.activeTab = target.dataset.tab;
      state.openDropdownId = null;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      render();
      break;
    }
    case 'refresh-live': {
      void loadLiveData(true);
      break;
    }
    case 'refresh-live-and-close': {
      state.localModalOpen = false;
      void loadLiveData(true);
      break;
    }
    case 'dismiss-toast': {
      state.toast = null;
      render();
      break;
    }
    case 'open-local-modal': {
      state.localModalOpen = true;
      state.localModalError = null;
      render();
      break;
    }
    case 'open-weapon-picker': {
      state.weaponPickerOpen = true;
      state.pickerQuery = '';
      state.pickerHoverId = null;
      state.openDropdownId = null;
      render();
      break;
    }
    case 'close-modals': {
      state.weaponPickerOpen = false;
      state.localModalOpen = false;
      state.pickerHoverId = null;
      render();
      break;
    }
    case 'trigger-local-json': {
      jsonFileInput.click();
      break;
    }
    case 'trigger-local-icons': {
      folderFileInput.click();
      break;
    }
    case 'clear-local-icons': {
      revokeLocalIcons(state.localIcons);
      state.localIcons = null;
      syncDerivedDataset();
      showToast('Lokale Icons wurden entfernt.');
      render();
      break;
    }
    case 'toggle-dropdown': {
      const id = target.dataset.dropdown;
      if (state.openDropdownId === id) {
        state.openDropdownId = null;
      } else {
        state.openDropdownId = id;
        state.dropdownSearch = '';
        state.dropdownCategory = 'Alle';
      }
      render();
      break;
    }
    case 'dropdown-category': {
      state.dropdownCategory = target.dataset.category;
      render();
      break;
    }

    /* ---- Compare Actions ---- */
    case 'compare-subtab': {
      state.compareSubTab = target.dataset.subtab;
      state.openDropdownId = null;
      render();
      break;
    }
    case 'compare-set-weapon': {
      const idx = Number(target.dataset.index);
      const next = [...state.compareWeaponIds];
      next[idx] = target.dataset.weaponId;
      state.compareWeaponIds = next;
      state.openDropdownId = null;
      render();
      break;
    }
    case 'compare-add-weapon': {
      if (state.compareWeaponIds.length < 3 && state.dataset) {
        const nextW = state.dataset.weapons.find(
          (w) => !state.compareWeaponIds.includes(w.idLower)
        );
        if (nextW) state.compareWeaponIds = [...state.compareWeaponIds, nextW.idLower];
      }
      render();
      break;
    }
    case 'compare-remove-weapon': {
      const idx = Number(target.dataset.index);
      if (state.compareWeaponIds.length > 1) {
        state.compareWeaponIds = state.compareWeaponIds.filter((_, i) => i !== idx);
      }
      render();
      break;
    }
    case 'compare-att-slot': {
      state.compareAttSlot = target.dataset.slot;
      state.openDropdownId = null;
      render();
      break;
    }
    case 'compare-set-att': {
      const idx = Number(target.dataset.index);
      const slot = state.compareAttSlot;
      const slotList = (state.dataset?.attachments ?? [])
        .filter((a) => a.slotKey === slot && (slot === 'magazine' || a.isEquippable))
        .sort((a, b) => a.name.localeCompare(b.name, 'de'));
      const current = state.compareAttIdsBySlot[slot] ??
        (slotList.filter((a) => a.modifiers.length > 0).length >= 2
          ? slotList.filter((a) => a.modifiers.length > 0)
          : slotList
        )
          .slice(0, 2)
          .map((a) => a.idLower);
      const next = [...current];
      next[idx] = target.dataset.attId;
      state.compareAttIdsBySlot = { ...state.compareAttIdsBySlot, [slot]: next };
      state.openDropdownId = null;
      render();
      break;
    }
    case 'compare-add-att': {
      const slot = state.compareAttSlot;
      const slotList = (state.dataset?.attachments ?? [])
        .filter((a) => a.slotKey === slot && (slot === 'magazine' || a.isEquippable))
        .sort((a, b) => a.name.localeCompare(b.name, 'de'));
      const current = state.compareAttIdsBySlot[slot] ??
        (slotList.filter((a) => a.modifiers.length > 0).length >= 2
          ? slotList.filter((a) => a.modifiers.length > 0)
          : slotList
        )
          .slice(0, 2)
          .map((a) => a.idLower);
      if (current.length < 3) {
        const nextAtt = slotList.find((a) => !current.includes(a.idLower));
        if (nextAtt) {
          state.compareAttIdsBySlot = {
            ...state.compareAttIdsBySlot,
            [slot]: [...current, nextAtt.idLower],
          };
        }
      }
      render();
      break;
    }
    case 'compare-remove-att': {
      const idx = Number(target.dataset.index);
      const slot = state.compareAttSlot;
      const current = state.compareAttIdsBySlot[slot] ?? [];
      if (current.length > 1) {
        state.compareAttIdsBySlot = {
          ...state.compareAttIdsBySlot,
          [slot]: current.filter((_, i) => i !== idx),
        };
      }
      render();
      break;
    }

    /* ---- Navigation / Weapon Pick ---- */
    case 'open-in-builder': {
      const wId = target.dataset.weaponId;
      if (wId && wId !== state.selectedWeaponId) {
        state.selectedWeaponId = wId;
        state.slotOverrides = {};
        state.activePresetId = null;
        state.customPresetLabel = null;
      }
      state.activeTab = 'builder';
      state.openDropdownId = null;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      render();
      break;
    }
    case 'open-in-analysis': {
      const wId = target.dataset.weaponId;
      if (wId && wId !== state.selectedWeaponId) {
        state.selectedWeaponId = wId;
        state.slotOverrides = {};
        state.activePresetId = null;
        state.customPresetLabel = null;
      }
      state.activeTab = 'analysis';
      state.openDropdownId = null;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      render();
      break;
    }
    case 'picker-category': {
      state.pickerCategory = target.dataset.category;
      render();
      break;
    }
    case 'picker-select-weapon': {
      state.selectedWeaponId = target.dataset.weaponId;
      state.slotOverrides = {};
      state.activePresetId = null;
      state.customPresetLabel = null;
      state.weaponPickerOpen = false;
      state.pickerHoverId = null;
      render();
      break;
    }

    /* ---- Builder Actions ---- */
    case 'builder-focus-slot': {
      const slot = target.dataset.slot;
      if (slot && slot !== state.builderActiveSlot) {
        state.builderActiveSlot = slot;
        state.builderSlotSearch = '';
        state.builderSlotSubFilter = 'all';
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
      state.slotOverrides = {
        ...state.slotOverrides,
        [slot]: attId === '__null__' ? null : attId,
      };
      state.activePresetId = null;
      state.customPresetLabel = null;
      state.openDropdownId = null;
      render();
      break;
    }
    case 'builder-reset': {
      state.slotOverrides = {};
      state.activePresetId = null;
      state.customPresetLabel = null;
      render();
      break;
    }
    case 'apply-preset': {
      if (!view.activeWeapon) break;
      const preset = AUTO_BUILD_PRESETS.find((p) => p.id === target.dataset.presetId);
      if (!preset) break;
      const res = optimizeLoadout(
        view.activeWeapon,
        preset.weights,
        { ...DEFAULT_FILTERS, ...(preset.filterPatch ?? {}) },
        preset.mode ?? 'weighted'
      );
      state.activePresetId = preset.id;
      state.customPresetLabel = null;
      state.slotOverrides = {
        sight: res.optimalLoadout.sight?.idLower ?? null,
        muzzle: res.optimalLoadout.muzzle?.idLower ?? null,
        underbarrel: res.optimalLoadout.underbarrel?.idLower ?? null,
        magazine: res.optimalLoadout.magazine?.idLower ?? null,
      };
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
        presetName: view.activePresetName,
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
      }, 1500);
      break;
    }
    case 'open-builds-compare': {
      state.compareSubTab = 'builds';
      state.activeTab = 'compare';
      window.scrollTo({ top: 0, behavior: 'smooth' });
      render();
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
      state.activePresetId = null;
      state.customPresetLabel = b.presetName;
      state.activeTab = 'builder';
      window.scrollTo({ top: 0, behavior: 'smooth' });
      render();
      break;
    }

    /* ---- Analysis & Meta Actions ---- */
    case 'analysis-slot': {
      state.analysisSlot = target.dataset.slot;
      render();
      break;
    }
    case 'analysis-filter': {
      state.analysisFilter = target.dataset.filter;
      render();
      break;
    }
    case 'toggle-meta-rules': {
      state.analysisRulesExpanded = !state.analysisRulesExpanded;
      render();
      break;
    }
    case 'apply-counter-build': {
      if (!state.dataset) break;
      const w = state.dataset.weapons.find((x) => x.idLower === target.dataset.weaponId);
      if (!w) break;
      const diag = diagnoseWeapon(w, state.dataset.weapons);
      const lo = diag.counterBuild.optimalLoadout;
      state.selectedWeaponId = w.idLower;
      state.activePresetId = null;
      state.customPresetLabel = 'Schwächen-Ausgleich';
      state.slotOverrides = {
        sight: lo.sight?.idLower ?? null,
        muzzle: lo.muzzle?.idLower ?? null,
        underbarrel: lo.underbarrel?.idLower ?? null,
        magazine: lo.magazine?.idLower ?? null,
      };
      state.activeTab = 'builder';
      showToast(`„Schwächen-Ausgleich“ für ${w.name} im Loadout Builder übernommen.`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      render();
      break;
    }
    case 'apply-community-build': {
      if (!state.dataset) break;
      const w = state.dataset.weapons.find((x) => x.idLower === target.dataset.weaponId);
      if (!w) break;
      const meta = getWeaponMetaGuide(w);
      if (!meta) break;
      const lo = resolveCommunityMetaLoadout(w, meta);
      state.selectedWeaponId = w.idLower;
      state.activePresetId = null;
      state.customPresetLabel = 'Season 3 Community-Meta';
      state.slotOverrides = {
        sight: lo.sight?.idLower ?? null,
        muzzle: lo.muzzle?.idLower ?? null,
        underbarrel: lo.underbarrel?.idLower ?? null,
        magazine: lo.magazine?.idLower ?? null,
      };
      state.activeTab = 'builder';
      showToast(`„Season 3 Community-Meta“ für ${w.name} im Loadout Builder übernommen.`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      render();
      break;
    }
    case 'equip-single-in-builder': {
      if (!state.dataset) break;
      const wId = target.dataset.weaponId;
      const slot = target.dataset.slot;
      const attId = target.dataset.attId;
      const w = state.dataset.weapons.find((x) => x.idLower === wId);
      const att = w?.compatibleSlots[slot]?.find((a) => a.idLower === attId);
      if (!w || !att) break;
      if (w.idLower !== state.selectedWeaponId) {
        state.selectedWeaponId = w.idLower;
        state.slotOverrides = { [slot]: att.idLower };
      } else {
        state.slotOverrides = { ...state.slotOverrides, [slot]: att.idLower };
      }
      state.activePresetId = null;
      state.customPresetLabel = null;
      state.builderActiveSlot = slot;
      state.builderSlotSearch = '';
      state.builderSlotSubFilter = 'all';
      state.activeTab = 'builder';
      showToast(`${att.name} auf ${w.name} im Builder ausgerüstet.`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      render();
      break;
    }
  }
});

// Live search input updates
rootEl.addEventListener('input', (e) => {
  const kind = e.target.dataset?.input;
  if (kind === 'picker-query') {
    state.pickerQuery = e.target.value;
    render();
  } else if (kind === 'dropdown-search') {
    state.dropdownSearch = e.target.value;
    render();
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

// Instant hover preview in Builder & Weapon Picker modal (deduplicated DOM patch, zero flicker!)
rootEl.addEventListener('mouseover', (e) => {
  const slotOpt = e.target.closest('[data-hover-slot]');
  if (slotOpt && state.activeTab === 'builder') {
    const slot = slotOpt.dataset.hoverSlot;
    const attId = slotOpt.dataset.hoverAtt;
    const hoverKey = `${slot}:${attId}`;
    if (hoverKey === lastBuilderHoverKey) return;
    lastBuilderHoverKey = hoverKey;

    const view = getDerivedViewState();
    const stickyEl = document.getElementById('builder-sticky-stats');
    if (stickyEl && view.activeWeapon && view.effectiveLoadout && view.effectiveStats) {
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
      stickyEl.innerHTML = renderStickyStatsInner({
        weapon: view.activeWeapon,
        effectiveStats: view.effectiveStats,
        previewStats,
        hoveredOption: previewStats ? { slot, attachment: att } : null,
        activeSlot: slot,
        currentSlotAttachment: view.effectiveLoadout[slot] ?? null,
        hasAnyEquippedMod: view.hasAnyEquippedMod,
      });
    }
    return;
  }

  const pickerOpt = e.target.closest('[data-picker-hover]');
  if (pickerOpt && state.weaponPickerOpen && state.dataset) {
    const hoverId = pickerOpt.dataset.pickerHover;
    if (hoverId !== state.pickerHoverId) {
      state.pickerHoverId = hoverId;
      const previewBox = document.getElementById('weapon-picker-preview');
      const view = getDerivedViewState();
      const previewW = state.dataset.weapons.find((w) => w.idLower === hoverId);
      if (previewBox && view.activeWeapon && previewW) {
        previewBox.innerHTML = renderWeaponPickerPreview(
          state.dataset.weapons,
          view.activeWeapon,
          previewW
        );
      }
    }
  }
});

rootEl.addEventListener('mouseout', (e) => {
  const menu = e.target.closest('[data-hover-clear-slot]');
  if (menu && !menu.contains(e.relatedTarget) && state.activeTab === 'builder') {
    lastBuilderHoverKey = null;
    const clearSlot = menu.dataset.hoverClearSlot;
    const view = getDerivedViewState();
    const stickyEl = document.getElementById('builder-sticky-stats');
    if (stickyEl && view.activeWeapon && view.effectiveLoadout && view.effectiveStats) {
      stickyEl.classList.remove('is-previewing');
      stickyEl.innerHTML = renderStickyStatsInner({
        weapon: view.activeWeapon,
        effectiveStats: view.effectiveStats,
        previewStats: null,
        hoveredOption: null,
        activeSlot: clearSlot,
        currentSlotAttachment: view.effectiveLoadout[clearSlot] ?? null,
        hasAnyEquippedMod: view.hasAnyEquippedMod,
      });
    }
  }
});

// Close modals/dropdowns on Escape
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (state.weaponPickerOpen || state.localModalOpen || state.openDropdownId) {
    state.weaponPickerOpen = false;
    state.localModalOpen = false;
    state.openDropdownId = null;
    state.pickerHoverId = null;
    render();
  }
});

jsonFileInput.addEventListener('change', async (e) => {
  const files = e.target.files;
  if (!files || files.length === 0) return;
  try {
    const ds = await loadLocalDatasetFiles(files);
    state.rawDataset = ds;
    state.error = null;
    state.loading = false;
    state.localModalOpen = false;
    state.localModalError = null;
    syncDerivedDataset();
    showToast(`Lokale Spieldaten geladen (Build ${ds.gameBuild}).`);
    render();
  } catch (err) {
    state.localModalError =
      err instanceof Error ? err.message : 'Dateien konnten nicht gelesen werden.';
    render();
  } finally {
    e.target.value = '';
  }
});

folderFileInput.addEventListener('change', (e) => {
  const files = e.target.files;
  if (!files || files.length === 0) return;
  const idx = indexLocalIconFiles(files);
  revokeLocalIcons(state.localIcons);
  state.localIcons = idx;
  syncDerivedDataset();
  state.localModalOpen = false;
  if (idx.fileCount === 0) {
    showToast('Im gewählten Ordner wurden keine PNG/WebP/JPG-Bilder gefunden.');
  } else {
    showToast(
      `${state.localIconsMatched} Waffen & Attachments aus „${idx.folderName}“ mit lokalen Icons verknüpft.`
    );
  }
  render();
  e.target.value = '';
});

// Initial live fetch
void loadLiveData(false);
