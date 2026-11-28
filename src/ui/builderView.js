import {
  AUTO_BUILD_PRESETS,
  calculateAttachmentStats,
  calculateLoadoutStats,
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

// Calibrated to real WARDOGS full-loadout distribution (±40% keeps Grip+Brake & ADS unclipped)
const DIFF_SCALE_MAX = 40;

function clampBarPos(goodnessPct) {
  const scaled = 50 + (goodnessPct / DIFF_SCALE_MAX) * 48;
  return Math.max(2, Math.min(98, scaled));
}

function fmtAbsDelta(val) {
  const abs = Math.round(Math.abs(val) * 10) / 10;
  return Number.isInteger(abs) ? String(abs) : abs.toFixed(1).replace('.', ',');
}

export function renderStatDeltaBar({
  label,
  pct,
  previewPct,
  lowerIsBetter,
  displayValue,
  previewDisplayValue,
  isHoveringAny = false,
}) {
  const curVal = Math.round(pct * 10) / 10;
  const hasPreview = previewPct !== undefined && previewPct !== null;
  const nextVal = hasPreview ? Math.round(previewPct * 10) / 10 : curVal;

  // Convert raw % into "goodness" where POSITIVE is ALWAYS better (right of 0% center)
  const curGood = lowerIsBetter ? -curVal : curVal;
  const nextGood = lowerIsBetter ? -nextVal : nextVal;
  const deltaGood = Math.round((nextGood - curGood) * 10) / 10;
  const hasChange = hasPreview && Math.abs(deltaGood) >= 0.1;

  const curPos = clampBarPos(curGood);
  const nextPos = clampBarPos(nextGood);

  const curLeft = Math.min(50, curPos);
  const curWidth = Math.abs(curPos - 50);

  const deltaLeft = Math.min(curPos, nextPos);
  const deltaWidth = Math.max(hasChange ? 2.2 : 0, Math.abs(nextPos - curPos));

  const overflowLeft = Math.min(curGood, hasChange ? nextGood : curGood) < -DIFF_SCALE_MAX;
  const overflowRight = Math.max(curGood, hasChange ? nextGood : curGood) > DIFF_SCALE_MAX;

  const rowStateClass = hasChange
    ? deltaGood > 0
      ? 'is-gain'
      : 'is-loss'
    : isHoveringAny
      ? 'is-unchanged'
      : '';

  const shownValue = hasChange
    ? previewDisplayValue ?? formatPct(nextVal)
    : displayValue ?? formatPct(curVal);

  const valueColorClass = hasChange
    ? deltaGood > 0
      ? 'text-emerald'
      : 'text-rose'
    : curGood > 0.05
      ? 'text-emerald'
      : curGood < -0.05
        ? 'text-rose'
        : 'muted';

  let deltaCellHtml = '';
  if (hasChange) {
    deltaCellHtml = `<span class="diff-delta-pill ${deltaGood > 0 ? 'is-gain' : 'is-loss'}">${deltaGood > 0 ? '▲' : '▼'} ${fmtAbsDelta(deltaGood)}%</span>`;
  } else if (isHoveringAny) {
    deltaCellHtml = `<span class="faint">—</span>`;
  } else if (Math.abs(curGood) >= 0.1) {
    deltaCellHtml = `<span class="${curGood > 0 ? 'text-emerald' : 'text-rose'}" style="opacity:0.8;">${curGood > 0 ? '+' : '−'}${fmtAbsDelta(curGood)}%</span>`;
  } else {
    deltaCellHtml = `<span class="faint">0%</span>`;
  }

  return `
    <div class="diff-row ${rowStateClass}">
      <span class="diff-row-label" title="${esc(label)}">${esc(label)}</span>

      <div class="diff-track" aria-hidden="true">
        <div class="diff-center-tick"></div>
        ${
          curWidth > 0.2
            ? `<div class="diff-bar-current ${curGood >= 0 ? 'is-pos' : 'is-neg'}" style="left:${curLeft}%;width:${curWidth}%;"></div>`
            : ''
        }
        ${
          hasChange
            ? `<div class="diff-bar-delta ${deltaGood > 0 ? 'is-gain' : 'is-loss'}" style="left:${deltaLeft}%;width:${deltaWidth}%;"></div>
               <div class="diff-cursor" style="left:${curPos}%;"></div>`
            : ''
        }
        ${overflowLeft ? `<span class="diff-overflow is-left">«</span>` : ''}
        ${overflowRight ? `<span class="diff-overflow is-right">»</span>` : ''}
      </div>

      <span class="diff-row-val ${valueColorClass}">${esc(shownValue)}</span>
      <div class="diff-row-delta">${deltaCellHtml}</div>
    </div>
  `;
}

export function renderStickyStatsInner({
  weapon,
  effectiveStats,
  previewStats,
  hoveredOption,
  activeSlot = 'sight',
  currentSlotAttachment = null,
  hasAnyEquippedMod,
}) {
  const isHovering = Boolean(previewStats && hoveredOption);
  const shown = previewStats ?? effectiveStats;
  const priceDiff = previewStats ? previewStats.totalPrice - effectiveStats.totalPrice : 0;
  const weightDiff = previewStats ? previewStats.totalWeight - effectiveStats.totalWeight : 0;
  const magDiff = previewStats ? previewStats.magazineCapacity - effectiveStats.magazineCapacity : 0;

  const focusSlot = hoveredOption?.slot ?? activeSlot;
  const slotMeta = SLOT_CARDS.find((s) => s.key === focusSlot) ?? SLOT_CARDS[0];
  const curName = currentSlotAttachment?.name ?? slotMeta.emptyLabel;
  const nextName = hoveredOption?.attachment?.name ?? slotMeta.emptyLabel;

  // Build crisp 1-glance Trade-off Verdict (Gewinn vs. Kosten)
  const statChecks = [
    {
      short: 'Vert. Recoil',
      cur: -effectiveStats.verticalRecoilPct,
      next: -(previewStats?.verticalRecoilPct ?? effectiveStats.verticalRecoilPct),
    },
    {
      short: 'Horiz. Recoil',
      cur: -effectiveStats.horizontalRecoilPct,
      next: -(previewStats?.horizontalRecoilPct ?? effectiveStats.horizontalRecoilPct),
    },
    {
      short: 'ADS',
      cur: -effectiveStats.adsTimePct,
      next: -(previewStats?.adsTimePct ?? effectiveStats.adsTimePct),
    },
    {
      short: 'Spread',
      cur: -effectiveStats.spreadPct,
      next: -(previewStats?.spreadPct ?? effectiveStats.spreadPct),
    },
    {
      short: 'Equip',
      cur: effectiveStats.equipSpeedPct,
      next: previewStats?.equipSpeedPct ?? effectiveStats.equipSpeedPct,
    },
    {
      short: 'Sway',
      cur: -effectiveStats.swayPct,
      next: -(previewStats?.swayPct ?? effectiveStats.swayPct),
    },
  ];

  const gains = [];
  const losses = [];
  if (isHovering) {
    for (const c of statChecks) {
      const d = Math.round((c.next - c.cur) * 10) / 10;
      if (d >= 0.1) gains.push(`${fmtAbsDelta(d)}% ${c.short}`);
      else if (d <= -0.1) losses.push(`${fmtAbsDelta(d)}% ${c.short}`);
    }
    if (magDiff > 0) gains.push(`+${magDiff} Mag`);
    else if (magDiff < 0) losses.push(`${magDiff} Mag`);
    if (previewStats.isSuppressed && !effectiveStats.isSuppressed) gains.push('Leise');
    else if (!previewStats.isSuppressed && effectiveStats.isSuppressed) losses.push('Laut');
    if (priceDiff < 0) gains.push(`-$${Math.abs(priceDiff).toLocaleString('de-DE')}`);
    else if (priceDiff > 0) losses.push(`+$${priceDiff.toLocaleString('de-DE')}`);
    if (weightDiff <= -0.05) gains.push(`${weightDiff.toFixed(2).replace('.', ',')} kg`);
    else if (weightDiff >= 0.05) losses.push(`+${weightDiff.toFixed(2).replace('.', ',')} kg`);
  }

  const verdictClass = !isHovering
    ? ''
    : gains.length > 0 && losses.length === 0
      ? 'is-upgrade'
      : losses.length > 0 && gains.length === 0
        ? 'is-downgrade'
        : gains.length > 0 && losses.length > 0
          ? 'is-tradeoff'
          : '';

  const idleSummaryParts = [];
  if (Math.abs(effectiveStats.verticalRecoilPct) >= 0.1) {
    idleSummaryParts.push(`Vert ${formatPct(effectiveStats.verticalRecoilPct)}`);
  }
  if (Math.abs(effectiveStats.horizontalRecoilPct) >= 0.1) {
    idleSummaryParts.push(`Horiz ${formatPct(effectiveStats.horizontalRecoilPct)}`);
  }
  if (Math.abs(effectiveStats.adsTimePct) >= 0.1) {
    idleSummaryParts.push(`ADS ${formatPct(effectiveStats.adsTimePct)}`);
  }
  if (Math.abs(effectiveStats.spreadPct) >= 0.1) {
    idleSummaryParts.push(`Spread ${formatPct(effectiveStats.spreadPct)}`);
  }

  const zoomChanged = isHovering && effectiveStats.zoom !== previewStats.zoom;
  const zoomText = zoomChanged
    ? `Zoom ${effectiveStats.zoom ? `${effectiveStats.zoom}x` : '1x'} → ${previewStats.zoom ? `${previewStats.zoom}x` : '1x'}`
    : '';

  return `
    <!-- Fixed Header Row -->
    <div class="inspector-head">
      <div style="display:flex;align-items:center;gap:7px;">
        <span class="${isHovering ? 'text-amber' : 'muted'}">${icon('activity', 14)}</span>
        <span class="label-caps ${isHovering ? 'text-amber' : ''}" style="font-size:11px;">
          ${isHovering ? `${esc(slotMeta.title)}-Vergleich` : 'Live-Stat-Inspektor'}
        </span>
      </div>
      <div>
        ${
          isHovering
            ? `<span class="badge badge-amber" style="font-size:10px;padding:2px 7px;">Klick = Übernehmen</span>`
            : hasAnyEquippedMod
              ? `<button type="button" class="btn btn-secondary btn-sm" style="padding:3px 8px;font-size:11px;" data-action="builder-reset">${icon('rotateCcw', 11)} <span>Basis</span></button>`
              : `<span class="badge badge-neutral" style="font-size:10px;padding:2px 7px;">Werkstandard</span>`
        }
      </div>
    </div>

    <!-- Fixed-Height Swap / Context Box (Zero Layout Shift) -->
    <div class="inspector-swap-box ${isHovering ? 'is-previewing' : ''}">
      <div class="label-caps ${isHovering ? 'text-amber' : 'faint'}" style="font-size:9px;">
        ${isHovering ? `Tausch in ${esc(slotMeta.title)}` : `Aktiv in ${esc(slotMeta.title)}`}
      </div>
      ${
        isHovering
          ? `
        <div class="inspector-swap-row">
          <div class="inspector-swap-item" style="opacity:0.78;">
            ${renderThumb(currentSlotAttachment?.imageUrl ?? null, curName, focusSlot, 'thumb-chip')}
            <span class="truncate" title="${esc(curName)}">${esc(curName)}</span>
          </div>
          <span class="inspector-swap-arrow">→</span>
          <div class="inspector-swap-item">
            ${renderThumb(hoveredOption.attachment?.imageUrl ?? null, nextName, focusSlot, 'thumb-chip')}
            <strong class="truncate text-amber" title="${esc(nextName)}">${esc(nextName)}</strong>
          </div>
        </div>
      `
          : `
        <div class="inspector-swap-row" style="justify-content:space-between;">
          <div class="inspector-swap-item">
            ${renderThumb(currentSlotAttachment?.imageUrl ?? null, curName, focusSlot, 'thumb-chip')}
            <span class="truncate" style="font-weight:600;" title="${esc(curName)}">${esc(curName)}</span>
          </div>
          <span class="faint" style="font-size:10px;flex-shrink:0;">Hover links vergleicht</span>
        </div>
      `
      }
    </div>

    <!-- Fixed 3-Cell Summary Meta Strip -->
    <div class="inspector-meta-grid">
      <div class="inspector-meta-cell">
        <span class="label-caps" style="font-size:9px;">Gesamtpreis</span>
        <strong class="font-mono text-amber" style="font-size:14px;">$${shown.totalPrice.toLocaleString('de-DE')}</strong>
        <div class="inspector-meta-sub font-mono">
          ${
            isHovering && priceDiff !== 0
              ? `<span class="${priceDiff < 0 ? 'text-emerald' : 'text-rose'}" style="font-weight:700;">${priceDiff > 0 ? '+' : '−'}$${Math.abs(priceDiff).toLocaleString('de-DE')}</span>`
              : `<span class="faint">Mods $${effectiveStats.attachmentsPrice.toLocaleString('de-DE')}</span>`
          }
        </div>
      </div>

      <div class="inspector-meta-cell">
        <span class="label-caps" style="font-size:9px;">Mag &amp; Optik</span>
        <strong class="font-mono" style="font-size:13px;">${shown.magazineCapacity} · ${shown.zoom ? `${shown.zoom}x` : '1x'}</strong>
        <div class="inspector-meta-sub font-mono">
          ${
            isHovering && magDiff !== 0
              ? `<span class="${magDiff > 0 ? 'text-emerald' : 'text-rose'}" style="font-weight:700;">${magDiff > 0 ? '+' : ''}${magDiff} Schuss</span>`
              : shown.isSuppressed
                ? `<span class="text-emerald" style="font-weight:600;">Schallgedämpft</span>`
                : `<span class="faint">${shown.zoom ? 'Visier' : 'Kimme & Korn'}</span>`
          }
        </div>
      </div>

      <div class="inspector-meta-cell">
        <span class="label-caps" style="font-size:9px;">Gewicht</span>
        <strong class="font-mono" style="font-size:13px;">${esc(formatWeight(shown.totalWeight))}</strong>
        <div class="inspector-meta-sub font-mono">
          ${
            isHovering && Math.abs(weightDiff) >= 0.01
              ? `<span class="${weightDiff < 0 ? 'text-emerald' : 'text-rose'}" style="font-weight:700;">${weightDiff > 0 ? '+' : ''}${weightDiff.toFixed(2).replace('.', ',')} kg</span>`
              : `<span class="faint">Basis ${esc(formatWeight(weapon.weight))}</span>`
          }
        </div>
      </div>
    </div>

    <!-- 1-Column Aligned Diff Table (All 6 Stats Fixed, ±40% Scale) -->
    <div class="diff-table">
      <div class="diff-axis-row" aria-hidden="true">
        <span>Stat</span>
        <div class="diff-axis-scale">
          <span>−40%</span>
          <span>Basis 0%</span>
          <span>+40%</span>
        </div>
        <span style="text-align:right;">Wert</span>
        <span style="text-align:right;">${isHovering ? 'Delta' : 'vs. Basis'}</span>
      </div>

      ${renderStatDeltaBar({
        label: 'Vert. Recoil',
        pct: effectiveStats.verticalRecoilPct,
        previewPct: previewStats?.verticalRecoilPct,
        lowerIsBetter: true,
        isHoveringAny: isHovering,
      })}
      ${renderStatDeltaBar({
        label: 'Horiz. Recoil',
        pct: effectiveStats.horizontalRecoilPct,
        previewPct: previewStats?.horizontalRecoilPct,
        lowerIsBetter: true,
        isHoveringAny: isHovering,
      })}
      ${renderStatDeltaBar({
        label: weapon.adsTimeEstimated ? 'ADS (~Basis)' : 'ADS-Tempo',
        pct: effectiveStats.adsTimePct,
        previewPct: previewStats?.adsTimePct,
        lowerIsBetter: true,
        displayValue: `${effectiveStats.finalAdsTime.toFixed(2).replace('.', ',')}s`,
        previewDisplayValue: previewStats
          ? `${previewStats.finalAdsTime.toFixed(2).replace('.', ',')}s`
          : undefined,
        isHoveringAny: isHovering,
      })}
      ${renderStatDeltaBar({
        label: 'Präzision',
        pct: effectiveStats.spreadPct,
        previewPct: previewStats?.spreadPct,
        lowerIsBetter: true,
        isHoveringAny: isHovering,
      })}
      ${renderStatDeltaBar({
        label: 'Equip-Tempo',
        pct: effectiveStats.equipSpeedPct,
        previewPct: previewStats?.equipSpeedPct,
        lowerIsBetter: false,
        isHoveringAny: isHovering,
      })}
      ${renderStatDeltaBar({
        label: 'Waffen-Sway',
        pct: effectiveStats.swayPct,
        previewPct: previewStats?.swayPct,
        lowerIsBetter: true,
        isHoveringAny: isHovering,
      })}
    </div>

    <!-- Fixed-Height Trade-off Summary Bar -->
    <div class="inspector-verdict ${verdictClass}">
      ${
        isHovering
          ? gains.length === 0 && losses.length === 0
            ? `<div class="muted">${zoomText ? `${esc(zoomText)} · ` : ''}Keine Stat-Änderung gegenüber dem aktuellen Aufsatz.</div>`
            : `
              ${
                gains.length > 0
                  ? `<div class="verdict-line"><span class="verdict-tag text-emerald">Gewinn</span><span class="text-emerald truncate" style="font-weight:600;" title="${esc(gains.join(' · '))}">${esc(gains.slice(0, 4).join(' · '))}</span></div>`
                  : ''
              }
              ${
                losses.length > 0
                  ? `<div class="verdict-line"><span class="verdict-tag text-rose">Kosten</span><span class="text-rose truncate" style="font-weight:600;" title="${esc(losses.join(' · '))}">${esc(losses.slice(0, 4).join(' · '))}</span></div>`
                  : ''
              }
              ${
                zoomText && (gains.length === 0 || losses.length === 0)
                  ? `<div class="verdict-line"><span class="verdict-tag text-amber">Optik</span><span class="muted truncate">${esc(zoomText)}</span></div>`
                  : ''
              }
            `
          : `
            <div class="verdict-line">
              <span class="verdict-tag faint">Setup</span>
              <span class="muted truncate">${
                idleSummaryParts.length > 0
                  ? esc(idleSummaryParts.join(' · '))
                  : 'Keine Modifikatoren aktiv — fahre links über Kacheln'
              }</span>
            </div>
          `
      }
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

function buildTileSwapDiff(weapon, effectiveLoadout, effectiveStats, slot, att) {
  const candStats = calculateLoadoutStats(weapon, {
    ...effectiveLoadout,
    [slot]: att,
  });

  const badges = [];
  const pushStat = (label, deltaGood) => {
    const d = Math.round(deltaGood * 10) / 10;
    if (Math.abs(d) < 0.1) return;
    badges.push({
      label: `${d > 0 ? '▲' : '▼'} ${fmtAbsDelta(d)}% ${label}`,
      sentiment: d > 0 ? 'positive' : 'negative',
    });
  };

  pushStat('Vert', -(candStats.verticalRecoilPct - effectiveStats.verticalRecoilPct));
  pushStat('Horiz', -(candStats.horizontalRecoilPct - effectiveStats.horizontalRecoilPct));
  pushStat('ADS', -(candStats.adsTimePct - effectiveStats.adsTimePct));
  pushStat('Spread', -(candStats.spreadPct - effectiveStats.spreadPct));
  pushStat('Equip', candStats.equipSpeedPct - effectiveStats.equipSpeedPct);
  pushStat('Sway', -(candStats.swayPct - effectiveStats.swayPct));

  const magDiff = candStats.magazineCapacity - effectiveStats.magazineCapacity;
  if (magDiff !== 0) {
    badges.push({
      label: `${magDiff > 0 ? '+' : ''}${magDiff} Mag`,
      sentiment: magDiff > 0 ? 'positive' : 'negative',
    });
  }

  if (candStats.isSuppressed !== effectiveStats.isSuppressed) {
    badges.push({
      label: candStats.isSuppressed ? '+ Leise' : '− Laut',
      sentiment: candStats.isSuppressed ? 'positive' : 'neutral',
    });
  }

  if (slot === 'sight' && candStats.zoom !== effectiveStats.zoom) {
    badges.push({
      label: candStats.zoom ? `${candStats.zoom}x Zoom` : '1x Kimme',
      sentiment: 'neutral',
    });
  }

  if (badges.length === 0) {
    badges.push({ label: 'Gleiche Stats', sentiment: 'neutral' });
  }

  return {
    badges,
    priceDiff: candStats.totalPrice - effectiveStats.totalPrice,
    weightDiff: candStats.totalWeight - effectiveStats.totalWeight,
  };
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
    builderTileMode = 'diff',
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

      const useSwapDiff = builderTileMode === 'diff' && !isSelected;
      const swapInfo = useSwapDiff
        ? buildTileSwapDiff(weapon, effectiveLoadout, effectiveStats, resolvedActiveSlot, att)
        : null;
      const tileBadges = swapInfo ? swapInfo.badges : opt.badges;

      const priceDeltaHtml =
        swapInfo && swapInfo.priceDiff !== 0
          ? `<span class="tile-meta-delta ${swapInfo.priceDiff < 0 ? 'text-emerald' : 'text-rose'}">(${swapInfo.priceDiff > 0 ? '+' : '−'}$${Math.abs(swapInfo.priceDiff).toLocaleString('de-DE')})</span>`
          : '';

      const weightDeltaHtml =
        swapInfo && Math.abs(swapInfo.weightDiff) >= 0.01
          ? `<span class="tile-meta-delta ${swapInfo.weightDiff < 0 ? 'text-emerald' : 'text-rose'}">(${swapInfo.weightDiff > 0 ? '+' : ''}${swapInfo.weightDiff.toFixed(2).replace('.', ',')})</span>`
          : '';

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
              <div class="weapon-meta-line font-mono" style="font-size:11px;margin-top:4px;gap:5px;">
                <span style="color:var(--text-secondary);">${esc(optPrice(att))}${priceDeltaHtml}</span>
                <span>·</span>
                <span>${esc(att ? formatWeight(att.weight) : '0,00 kg')}${weightDeltaHtml}</span>
              </div>
              ${
                att?.unlock
                  ? `<div class="text-amber" style="font-size:10px;margin-top:2px;">${esc(att.unlock.role)} Lvl ${att.unlock.level}</div>`
                  : ''
              }
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:4px;">
            ${tileBadges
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
        <!-- 4-Slot Gunsmith Bar -->
        <div class="gunsmith-slots-grid">${slotBarHtml}</div>

        <!-- 2-Column Gunsmith Workspace: Tiles Left + Fixed-Height Stat Inspector Right -->
        <div class="builder-workspace">
          <div class="gunsmith-panel">
            <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">
              <div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="text-amber">${icon('wrench', 15)}</span>
                  <h2 class="sub-heading">${esc(activeSlotMeta.title)} auswählen</h2>
                  <span class="badge badge-neutral badge-mono">${weapon.compatibleSlots[resolvedActiveSlot].length} kompatibel</span>
                </div>
                <div class="muted" style="font-size:11px;margin-top:3px;">
                  ${
                    builderTileMode === 'diff'
                      ? 'Jede Kachel zeigt das direkte Tausch-Delta gegen dein aktuelles Teil — Details rechts im Inspektor.'
                      : 'Kacheln zeigen Rohwerte — fahre drüber für den direkten Tausch-Vergleich rechts.'
                  }
                </div>
              </div>

              <div class="search-box" style="width:100%;max-width:230px;">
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

              <div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;">
                <div style="display:flex;align-items:center;gap:4px;">
                  <span class="faint" style="font-size:11px;">Kacheln:</span>
                  <button type="button" class="pill-btn ${builderTileMode === 'diff' ? 'is-active' : ''}" style="padding:4px 8px;font-size:11px;" data-action="builder-tile-mode" data-mode="diff" title="Zeigt auf jeder Kachel direkt den Unterschied zum aktuell ausgerüsteten Teil">
                    Diff vs. Aktiv
                  </button>
                  <button type="button" class="pill-btn ${builderTileMode === 'raw' ? 'is-active' : ''}" style="padding:4px 8px;font-size:11px;" data-action="builder-tile-mode" data-mode="raw" title="Zeigt die rohen Grundwerte jedes Aufsatzes">
                    Rohwerte
                  </button>
                </div>

                <div style="display:flex;flex-wrap:wrap;align-items:center;gap:4px;">
                  <span class="faint" style="font-size:11px;">Sort:</span>
                  ${SORT_MODES.map(
                    (m) => `
                    <button type="button" class="pill-btn ${builderSlotSort === m.id ? 'is-active' : ''}" style="padding:4px 8px;font-size:11px;" data-action="builder-slot-sort" data-sort="${m.id}">
                      ${esc(m.label)}
                    </button>
                  `
                  ).join('')}
                </div>
              </div>
            </div>

            ${
              sortedOptions.length > 0
                ? `<div class="gunsmith-tiles-grid" data-hover-clear-slot="${resolvedActiveSlot}">${tilesHtml}</div>`
                : `<div class="empty-box muted" style="padding:24px;font-size:12px;">Keine passenden Aufsätze für diesen Filter gefunden.</div>`
            }
          </div>

          <!-- Sticky Side Stat Inspector (Zero Layout Shift) -->
          <aside class="builder-workspace-sidebar">
            <div id="builder-sticky-stats" class="sticky-stats">
              ${renderStickyStatsInner({
                weapon,
                effectiveStats,
                previewStats: null,
                hoveredOption: null,
                activeSlot: resolvedActiveSlot,
                currentSlotAttachment: activeEquipped ?? null,
                hasAnyEquippedMod,
              })}
            </div>
          </aside>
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
