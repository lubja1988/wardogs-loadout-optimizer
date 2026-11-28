import {
  AUTO_BUILD_PRESETS,
  calculateAttachmentStats,
  formatMoa,
  formatPct,
  formatPrice,
  formatWeight,
  getAttachmentBadges,
} from '../engine/stats.js';
import { esc, icon, renderThumb } from './svg.js';

const SLOT_CARDS = [
  { key: 'sight', title: 'Optik', emptyLabel: 'Kimme & Korn (Standard)' },
  { key: 'muzzle', title: 'Mündung', emptyLabel: 'Standard-Mündung' },
  { key: 'underbarrel', title: 'Unterlauf', emptyLabel: 'Kein Griff / Bipod' },
  { key: 'magazine', title: 'Magazin', emptyLabel: 'Standard-Magazin' },
];

const SORT_MODES = [
  { id: 'level', label: 'Freischalt-Level' },
  { id: 'recoil', label: 'Bester Recoil' },
  { id: 'ads', label: 'Schnellstes ADS' },
  { id: 'price', label: 'Preis' },
];

export function renderStatDeltaBar({
  label,
  pct,
  previewPct,
  lowerIsBetter,
  subValue,
  previewSubValue,
}) {
  const shown = previewPct !== undefined && previewPct !== null ? previewPct : pct;
  const rounded = Math.round(shown * 10) / 10;
  const diff = previewPct !== undefined && previewPct !== null ? previewPct - pct : 0;
  const isImproved = lowerIsBetter ? rounded < -0.05 : rounded > 0.05;
  const isWorse = lowerIsBetter ? rounded > 0.05 : rounded < -0.05;
  const widthPct = Math.min(100, Math.abs(rounded) * 2);
  const displaySub = previewSubValue ?? subValue;

  return `
    <div class="stat-row">
      <div class="stat-row-head">
        <span class="muted">${esc(label)}</span>
        <div style="display:flex;align-items:center;gap:6px;" class="font-mono">
          ${displaySub ? `<span class="muted" style="font-size:11px;">${esc(displaySub)}</span>` : ''}
          <span class="${isImproved ? 'text-emerald' : isWorse ? 'text-rose' : ''}" style="font-weight:700;">
            ${esc(formatPct(rounded))}
          </span>
          ${
            previewPct !== undefined && previewPct !== null && Math.abs(diff) >= 0.1
              ? `<span class="badge badge-mono ${(lowerIsBetter ? diff < 0 : diff > 0) ? 'badge-emerald' : 'badge-rose'}" style="font-size:10px;padding:1px 5px;">${esc(formatPct(diff))}</span>`
              : ''
          }
        </div>
      </div>
      <div class="stat-track">
        <div class="stat-fill ${isImproved ? 'fill-emerald' : isWorse ? 'fill-rose' : 'fill-slate'}" style="width:${rounded === 0 ? 0 : Math.max(6, widthPct)}%"></div>
      </div>
    </div>
  `;
}

export function renderStickyStatsInner({
  weapon,
  effectiveStats,
  previewStats,
  hoveredOption,
  hasAnyEquippedMod,
}) {
  const shown = previewStats ?? effectiveStats;
  const priceDiff = previewStats ? previewStats.totalPrice - effectiveStats.totalPrice : 0;

  return `
    <div class="sticky-stats-top">
      <div class="stats-summary-pills">
        <div style="display:flex;align-items:baseline;gap:6px;">
          <span class="muted">Gesamt:</span>
          <strong class="font-mono text-amber" style="font-size:15px;">$${shown.totalPrice.toLocaleString('de-DE')}</strong>
          ${
            previewStats && priceDiff !== 0
              ? `<span class="badge badge-mono ${priceDiff < 0 ? 'badge-emerald' : 'badge-rose'}" style="font-size:10px;padding:1px 5px;">${priceDiff > 0 ? '+' : ''}$${priceDiff.toLocaleString('de-DE')}</span>`
              : `<span class="font-mono faint" style="font-size:11px;">(Mods $${effectiveStats.attachmentsPrice.toLocaleString('de-DE')})</span>`
          }
        </div>
        <div style="display:flex;align-items:center;gap:6px;" class="font-mono">
          <span class="muted" style="font-family:var(--font-sans);">Mag:</span>
          <strong>${shown.magazineCapacity}</strong>
          <span class="faint">·</span>
          <span>${shown.zoom ? `${shown.zoom}x` : 'Kimme & Korn'}</span>
          ${shown.isSuppressed ? `<span class="badge badge-emerald" style="font-size:10px;padding:1px 6px;">Leise</span>` : ''}
        </div>
        <div class="font-mono muted" style="font-size:11px;">${esc(formatWeight(shown.totalWeight))}</div>
      </div>

      <div>
        ${
          previewStats && hoveredOption
            ? `
              <span class="badge badge-amber" style="max-width:300px;padding:3px 9px 3px 4px;">
                ${renderThumb(
                  hoveredOption.attachment?.imageUrl ?? null,
                  hoveredOption.attachment?.name ?? 'Basis',
                  hoveredOption.slot,
                  'thumb-chip'
                )}
                <span class="truncate">Vorschau: ${esc(hoveredOption.attachment?.name ?? 'Basis / Kein Mod')}</span>
              </span>
            `
            : hasAnyEquippedMod
              ? `<button type="button" class="btn btn-secondary btn-sm" data-action="builder-reset">${icon('rotateCcw', 12)} <span>Auf Basis leeren</span></button>`
              : ''
        }
      </div>
    </div>

    <div class="stats-bars-grid">
      ${renderStatDeltaBar({
        label: 'Vert. Recoil',
        pct: effectiveStats.verticalRecoilPct,
        previewPct: previewStats?.verticalRecoilPct,
        lowerIsBetter: true,
      })}
      ${renderStatDeltaBar({
        label: 'Horiz. Recoil',
        pct: effectiveStats.horizontalRecoilPct,
        previewPct: previewStats?.horizontalRecoilPct,
        lowerIsBetter: true,
      })}
      ${renderStatDeltaBar({
        label: weapon.adsTimeEstimated ? 'ADS-Zeit (~Basis)' : 'ADS-Zeit',
        pct: effectiveStats.adsTimePct,
        previewPct: previewStats?.adsTimePct,
        lowerIsBetter: true,
        subValue: `${effectiveStats.finalAdsTime.toFixed(2).replace('.', ',')}s`,
        previewSubValue: previewStats
          ? `${previewStats.finalAdsTime.toFixed(2).replace('.', ',')}s`
          : undefined,
      })}
      ${renderStatDeltaBar({
        label: 'Präzision (Spread)',
        pct: effectiveStats.spreadPct,
        previewPct: previewStats?.spreadPct,
        lowerIsBetter: true,
      })}
    </div>
  `;
}

function getSlotSubFilters(slotKey) {
  if (slotKey === 'sight') {
    return [
      { id: 'all', label: 'Alle Optiken' },
      { id: 'short', label: '1.2x Nah' },
      { id: 'mid', label: '1.5x–3x Allround' },
      { id: 'long', label: '≥ 4x Distanz' },
    ];
  }
  if (slotKey === 'muzzle') {
    return [
      { id: 'all', label: 'Alle Mündungen' },
      { id: 'suppressor', label: 'Schalldämpfer' },
      { id: 'brake', label: 'Brakes & Flash Hider' },
    ];
  }
  if (slotKey === 'underbarrel') {
    return [
      { id: 'all', label: 'Alle Unterläufe' },
      { id: 'grip', label: 'Vordergriffe' },
      { id: 'bipod', label: 'Bipods' },
    ];
  }
  return [];
}

function matchesSubFilter(att, slotKey, subFilter) {
  if (!att || subFilter === 'all') return true;
  if (slotKey === 'sight') {
    const z = att.zoom ?? 1.2;
    if (subFilter === 'short') return z <= 1.3;
    if (subFilter === 'mid') return z >= 1.4 && z <= 3.5;
    if (subFilter === 'long') return z >= 4;
  }
  if (slotKey === 'muzzle') {
    if (subFilter === 'suppressor') return att.isSuppressor;
    if (subFilter === 'brake') return !att.isSuppressor;
  }
  if (slotKey === 'underbarrel') {
    if (subFilter === 'grip') return att.type === 'Grip';
    if (subFilter === 'bipod') return att.type === 'Bipod';
  }
  return true;
}

export function renderBuilderView(state) {
  const {
    activeWeapon: weapon,
    baseOptimization: optimization,
    effectiveLoadout,
    effectiveStats,
    hasAnyEquippedMod,
    activePresetId,
    activePresetName,
    savedBuilds,
    justSavedBuild,
    builderActiveSlot,
    builderSlotSearch,
    builderSlotSort,
    builderSlotSubFilter,
  } = state;

  if (!weapon || !optimization || !effectiveLoadout || !effectiveStats) return '';

  // Ensure active slot has compatible options if possible
  const resolvedActiveSlot =
    weapon.compatibleSlots[builderActiveSlot]?.length > 0
      ? builderActiveSlot
      : SLOT_CARDS.find((s) => weapon.compatibleSlots[s.key].length > 0)?.key ?? 'sight';

  const activeSlotMeta = SLOT_CARDS.find((s) => s.key === resolvedActiveSlot) ?? SLOT_CARDS[0];

  const presetIcon = (id) => {
    if (id === 'best_overall') return 'trophy';
    if (id === 'laser') return 'target';
    if (id === 'run_and_gun') return 'zap';
    return 'volumeX';
  };

  /* ---- 1. Top 4 Compact Gunsmith Slot Cards ---- */
  const slotBarHtml = SLOT_CARDS.map(({ key, title, emptyLabel }) => {
    const equipped = effectiveLoadout[key];
    const compatCount = weapon.compatibleSlots[key].length;
    const isDefaultMag =
      equipped !== null && key === 'magazine' && weapon.defaultMagazineId === equipped.idLower;
    const isModded = equipped !== null && !isDefaultMag;
    const isActive = resolvedActiveSlot === key;
    const badges = isModded ? getAttachmentBadges(equipped, weapon).slice(0, 3) : [];

    return `
      <div style="position:relative;display:flex;">
        <button
          type="button"
          class="gunsmith-slot-card ${isActive ? 'is-active' : ''} ${isModded ? 'is-equipped' : ''}"
          style="width:100%;"
          ${compatCount === 0 ? 'disabled' : ''}
          data-action="builder-focus-slot"
          data-slot="${key}"
        >
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-right:${isModded && key !== 'magazine' ? '26px' : '0'};">
            <span class="label-caps ${isActive ? 'text-amber' : 'muted'}">${esc(title)}</span>
            <span class="font-mono faint" style="font-size:10px;">
              ${compatCount > 0 ? `${compatCount} Mods` : '—'}
            </span>
          </div>

          <div style="display:flex;align-items:center;gap:11px;min-width:0;">
            ${renderThumb(equipped?.imageUrl ?? null, equipped ? equipped.name : emptyLabel, key, 'thumb-md')}
            <div style="min-width:0;flex:1;">
              <div class="font-display truncate" style="font-size:14px;font-weight:700;color:${isModded ? 'var(--text-primary)' : 'var(--text-muted)'};">
                ${esc(equipped ? equipped.name : emptyLabel)}
              </div>
              <div class="font-mono muted" style="font-size:11px;margin-top:2px;">
                ${esc(equipped ? (isDefaultMag ? 'Inkl. ($0)' : formatPrice(equipped.price, equipped.unlockCost)) : '$0')} · ${esc(equipped ? formatWeight(equipped.weight) : '0,00 kg')}
              </div>
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:4px;min-height:20px;align-items:center;">
            ${
              badges.length > 0
                ? badges
                    .map(
                      (b) =>
                        `<span class="badge badge-mono ${b.sentiment === 'positive' ? 'badge-emerald' : b.sentiment === 'negative' ? 'badge-rose' : 'badge-neutral'}" style="font-size:10px;padding:1px 5px;">${esc(b.label)}</span>`
                    )
                    .join('')
                : `<span class="faint" style="font-size:11px;">${compatCount === 0 ? 'Nicht verfügbar' : isActive ? 'Unten auswählen ↓' : 'Klicken zum Ändern'}</span>`
            }
          </div>
        </button>

        ${
          isModded && key !== 'magazine'
            ? `<button type="button" class="gunsmith-slot-clear" data-action="builder-select-slot" data-slot="${key}" data-att-id="__null__" title="${esc(title)} entfernen" aria-label="${esc(title)} entfernen">${icon('x', 12)}</button>`
            : ''
        }
      </div>
    `;
  }).join('');

  /* ---- 2. Open Gunsmith Attachment Tile Grid for Active Slot ---- */
  const rankedForActive = optimization.rankedOptions[resolvedActiveSlot] ?? [];
  const activeEquipped = effectiveLoadout[resolvedActiveSlot];
  const subFilters = getSlotSubFilters(resolvedActiveSlot);
  const searchLower = builderSlotSearch.trim().toLowerCase();

  const filteredOptions = rankedForActive.filter((opt) => {
    const att = opt.attachment;
    if (!att) {
      return !searchLower && builderSlotSubFilter === 'all';
    }
    if (!matchesSubFilter(att, resolvedActiveSlot, builderSlotSubFilter)) return false;
    if (searchLower && !att.name.toLowerCase().includes(searchLower)) return false;
    return true;
  });

  const sortedOptions = [...filteredOptions].sort((a, b) => {
    const aNull = a.attachment === null;
    const bNull = b.attachment === null;
    if (aNull !== bNull) return aNull ? -1 : 1;
    if (!a.attachment || !b.attachment) return 0;

    if (builderSlotSort === 'recoil') {
      const sa = calculateAttachmentStats(a.attachment, weapon.effectiveAdsBase);
      const sb = calculateAttachmentStats(b.attachment, weapon.effectiveAdsBase);
      const ra = sa.verticalRecoilPct + sa.horizontalRecoilPct;
      const rb = sb.verticalRecoilPct + sb.horizontalRecoilPct;
      if (Math.abs(ra - rb) > 0.05) return ra - rb;
    } else if (builderSlotSort === 'ads') {
      const sa = calculateAttachmentStats(a.attachment, weapon.effectiveAdsBase);
      const sb = calculateAttachmentStats(b.attachment, weapon.effectiveAdsBase);
      if (Math.abs(sa.adsTimePct - sb.adsTimePct) > 0.05) return sa.adsTimePct - sb.adsTimePct;
    } else if (builderSlotSort === 'price') {
      const pa =
        resolvedActiveSlot === 'magazine' && a.attachment.idLower === weapon.defaultMagazineId
          ? 0
          : a.attachment.price ?? a.attachment.unlockCost ?? 0;
      const pb =
        resolvedActiveSlot === 'magazine' && b.attachment.idLower === weapon.defaultMagazineId
          ? 0
          : b.attachment.price ?? b.attachment.unlockCost ?? 0;
      if (pa !== pb) return pa - pb;
    } else {
      const aDef =
        resolvedActiveSlot === 'magazine' && a.attachment.idLower === weapon.defaultMagazineId;
      const bDef =
        resolvedActiveSlot === 'magazine' && b.attachment.idLower === weapon.defaultMagazineId;
      if (aDef !== bDef) return aDef ? -1 : 1;
      const aLvl = a.attachment.unlock?.level ?? 0;
      const bLvl = b.attachment.unlock?.level ?? 0;
      if (aLvl !== bLvl) return aLvl - bLvl;
    }
    return a.attachment.name.localeCompare(b.attachment.name, 'de');
  });

  const optPrice = (att) => {
    if (!att) return '$0';
    if (resolvedActiveSlot === 'magazine' && weapon.defaultMagazineId === att.idLower) {
      return 'Inkl. ($0)';
    }
    return formatPrice(att.price, att.unlockCost);
  };

  const tilesHtml = sortedOptions
    .map((opt) => {
      const att = opt.attachment;
      const isSelected = (activeEquipped?.idLower ?? null) === (att?.idLower ?? null);
      const title = att ? att.name : activeSlotMeta.emptyLabel;

      return `
        <button
          type="button"
          class="gunsmith-tile ${isSelected ? 'is-selected' : ''}"
          data-action="builder-select-slot"
          data-slot="${resolvedActiveSlot}"
          data-att-id="${esc(att?.idLower ?? '__null__')}"
          data-hover-slot="${resolvedActiveSlot}"
          data-hover-att="${esc(att?.idLower ?? '__null__')}"
        >
          <div style="display:flex;align-items:flex-start;gap:12px;min-width:0;">
            ${renderThumb(att?.imageUrl ?? null, title, resolvedActiveSlot, 'thumb-md')}
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:6px;">
                <span class="font-display" style="font-size:13px;font-weight:700;line-height:1.25;color:var(--text-primary);">
                  ${esc(title)}
                </span>
                ${
                  isSelected
                    ? `<span class="badge badge-amber" style="font-size:10px;padding:1px 6px;flex-shrink:0;">${icon('check', 11)} Aktiv</span>`
                    : ''
                }
              </div>
              <div class="weapon-meta-line font-mono" style="font-size:11px;margin-top:4px;">
                <span style="color:var(--text-secondary);">${esc(optPrice(att))}</span>
                <span>·</span>
                <span>${esc(att ? formatWeight(att.weight) : '0,00 kg')}</span>
              </div>
              ${
                att?.unlock
                  ? `<div class="text-amber" style="font-size:10px;margin-top:2px;">${esc(att.unlock.role)} Lvl ${att.unlock.level}</div>`
                  : ''
              }
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:4px;">
            ${opt.badges
              .map(
                (b) =>
                  `<span class="badge badge-mono ${b.sentiment === 'positive' ? 'badge-emerald' : b.sentiment === 'negative' ? 'badge-rose' : 'badge-neutral'}" style="font-size:10px;padding:1px 6px;">${esc(b.label)}</span>`
              )
              .join('')}
          </div>
        </button>
      `;
    })
    .join('');

  return `
    <section class="builder-wrap stack-md">
      <!-- Weapon Header -->
      <div class="card">
        <div class="weapon-banner">
          <button type="button" class="weapon-banner-trigger" data-action="open-weapon-picker" title="Andere Waffe mit Live-Statistik-Vorschau wählen">
            ${renderThumb(weapon.imageUrl, weapon.name, 'weapon', 'thumb-weapon-lg')}
            <div style="min-width:0;" class="stack-sm">
              <div class="weapon-meta-line">
                <span class="text-amber" style="font-weight:700;">${esc(weapon.category)}</span>
                <span>·</span>
                <span class="font-mono">${esc(weapon.calibers.join(' / ') || '—')}</span>
                <span>·</span>
                <span class="font-mono">${weapon.rpmEstimated ? '~' : ''}${Math.round(weapon.rpm)} RPM</span>
                <span>·</span>
                <span class="font-mono">${weapon.damage} DMG</span>
                <span>·</span>
                <span class="font-mono">${esc(formatMoa(weapon.accuracyMoa))}</span>
                ${weapon.unlock ? `<span>·</span><span>${esc(weapon.unlock.role)} Lvl ${weapon.unlock.level}</span>` : ''}
              </div>
              <div style="display:flex;flex-wrap:wrap;align-items:baseline;gap:14px;">
                <h1 class="weapon-banner-name">${esc(weapon.name)}</h1>
                <div class="font-mono muted" style="font-size:12px;">
                  Basis: ${esc(formatPrice(weapon.price, weapon.unlockCost))} · ${esc(formatWeight(weapon.weight))}
                </div>
                ${activePresetName ? `<span class="badge badge-emerald">${esc(activePresetName)}</span>` : ''}
              </div>
            </div>
          </button>

          <div class="weapon-banner-actions">
            <button type="button" class="btn btn-secondary" data-action="open-weapon-picker">
              ${icon('sliders', 14)}
              <span>Waffe wechseln</span>
            </button>
            <button type="button" class="btn btn-amber-soft" data-action="open-in-analysis" data-weapon-id="${esc(weapon.idLower)}">
              ${icon('activity', 14)}
              <span>Schwächen &amp; Meta</span>
            </button>
            ${
              !weapon.unableToEquipAttachments
                ? `
              <button type="button" class="btn ${justSavedBuild ? 'btn-emerald' : 'btn-primary'}" data-action="save-current-build">
                ${icon(justSavedBuild ? 'check' : 'bookmark', 14)}
                <span>${justSavedBuild ? 'Gepinnt!' : 'Build merken'}</span>
              </button>
            `
                : ''
            }
            ${
              savedBuilds.length > 0
                ? `<button type="button" class="btn btn-secondary font-mono" data-action="open-builds-compare">Vergleich (${savedBuilds.length}/3)</button>`
                : ''
            }
          </div>
        </div>
      </div>

      ${
        weapon.unableToEquipAttachments
          ? `
        <div class="card empty-box stack-md" style="border-style:solid;">
          <div class="sub-heading">${esc(weapon.name)} akzeptiert keine Aufsätze</div>
          <p class="muted" style="max-width:460px;margin:0 auto;font-size:12px;line-height:1.5;">
            Laut Spieldaten sind für diese Waffe keine Optiken, Mündungen oder Vordergriffe montierbar. Im Tab „Analyse &amp; Meta“ findest du trotzdem den Klassen-Benchmark &amp; Praxis-Tipps.
          </p>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" data-action="open-weapon-picker">Andere Waffe wählen</button>
            <button type="button" class="btn btn-secondary" data-action="open-in-analysis" data-weapon-id="${esc(weapon.idLower)}">Analyse ansehen</button>
          </div>
        </div>
      `
          : `
        <!-- Sticky Live Stats -->
        <div id="builder-sticky-stats" class="sticky-stats">
          ${renderStickyStatsInner({
            weapon,
            effectiveStats,
            previewStats: null,
            hoveredOption: null,
            hasAnyEquippedMod,
          })}
        </div>

        <!-- Option 1: 4-Slot Gunsmith Bar -->
        <div class="gunsmith-slots-grid">${slotBarHtml}</div>

        <!-- Option 1: Wide Attachment Tile Grid for the Focused Slot -->
        <div class="gunsmith-panel">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">
            <div>
              <div style="display:flex;align-items:center;gap:8px;">
                <span class="text-amber">${icon('wrench', 15)}</span>
                <h2 class="sub-heading">${esc(activeSlotMeta.title)} auswählen</h2>
                <span class="badge badge-neutral badge-mono">${weapon.compatibleSlots[resolvedActiveSlot].length} kompatibel</span>
              </div>
              <div class="muted" style="font-size:11px;margin-top:3px;">
                Fahre über eine Kachel für die Live-Stat-Vorschau oben – 1 Klick rüstet direkt aus.
              </div>
            </div>

            <div class="search-box" style="width:100%;max-width:250px;">
              <span class="search-icon">${icon('search', 14)}</span>
              <input
                type="text"
                id="builder-slot-search"
                class="search-input"
                style="padding:7px 10px 7px 32px;font-size:12px;"
                placeholder="${esc(activeSlotMeta.title)} filtern…"
                value="${esc(builderSlotSearch)}"
                data-input="builder-slot-search"
              />
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding-bottom:10px;border-bottom:1px solid var(--border-subtle);">
            <div class="pill-group">
              ${
                subFilters.length > 0
                  ? subFilters
                      .map(
                        (f) => `
                      <button type="button" class="pill-btn ${builderSlotSubFilter === f.id ? 'is-active' : ''}" style="padding:5px 10px;font-size:11px;" data-action="builder-slot-subfilter" data-subfilter="${f.id}">
                        ${esc(f.label)}
                      </button>
                    `
                      )
                      .join('')
                  : `<span class="muted" style="font-size:11px;">Alle kompatiblen Magazine</span>`
              }
            </div>

            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
              <span class="faint" style="font-size:11px;">Sortieren:</span>
              ${SORT_MODES.map(
                (m) => `
                <button type="button" class="pill-btn ${builderSlotSort === m.id ? 'is-active' : ''}" style="padding:4px 9px;font-size:11px;" data-action="builder-slot-sort" data-sort="${m.id}">
                  ${esc(m.label)}
                </button>
              `
              ).join('')}
            </div>
          </div>

          ${
            sortedOptions.length > 0
              ? `<div class="gunsmith-tiles-grid" data-hover-clear-slot="${resolvedActiveSlot}">${tilesHtml}</div>`
              : `<div class="empty-box muted" style="padding:24px;font-size:12px;">Keine passenden Aufsätze für diesen Filter gefunden.</div>`
          }
        </div>

        <!-- Auto-Build Presets -->
        <div class="card stack-sm">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="text-amber">${icon('sparkles', 16)}</span>
              <h2 class="sub-heading">Auto-Build Vorschläge (Bestes Setup per Klick)</h2>
            </div>
            <span class="muted" style="font-size:11px;">
              Für waffenspezifischen Schwächen-Ausgleich &amp; Season-3-Builds siehe Tab „Analyse &amp; Meta“
            </span>
          </div>
          <div class="grid-4">
            ${AUTO_BUILD_PRESETS.map((p) => {
              const isAct = activePresetId === p.id;
              return `
                <button type="button" class="preset-btn ${isAct ? 'is-active' : ''} ${p.id === 'best_overall' ? 'is-best' : ''}" data-action="apply-preset" data-preset-id="${p.id}">
                  <span class="${isAct ? '' : 'muted'}">${icon(presetIcon(p.id), 16)}</span>
                  <div style="min-width:0;">
                    <div style="font-size:12px;font-weight:700;">${esc(p.label)}</div>
                    <div class="truncate muted" style="font-size:11px;">${esc(p.shortDesc)}</div>
                  </div>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `
      }
    </section>
  `;
}
