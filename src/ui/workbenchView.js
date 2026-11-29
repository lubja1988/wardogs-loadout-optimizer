import {
  getAttachmentPraxisHints,
  getWeaponMetaGuide,
  resolveCommunityMetaLoadout,
} from '../data/metaGuide.js?v=15';
import { diagnoseWeapon } from '../engine/diagnosis.js?v=15';
import {
  calculateAttachmentStats,
  calculateLoadoutStats,
  formatMoa,
  formatPct,
  formatPrice,
  formatWeight,
  getAttachmentBadges,
} from '../engine/stats.js?v=15';
import { esc, icon, renderThumb } from './svg.js?v=15';

const SLOT_TABS = [
  { key: 'sight', title: 'Optik', emptyLabel: 'Kimme & Korn' },
  { key: 'muzzle', title: 'Mündung', emptyLabel: 'Standard' },
  { key: 'underbarrel', title: 'Unterlauf', emptyLabel: 'Kein Griff' },
  { key: 'magazine', title: 'Magazin', emptyLabel: 'Standard-Mag' },
];

const SORT_MODES = [
  { id: 'recommended', label: 'Empfohlen' },
  { id: 'level', label: 'Level' },
  { id: 'recoil', label: 'Recoil' },
  { id: 'ads', label: 'ADS' },
  { id: 'price', label: 'Preis' },
];

// Idle shows current build vs. naked weapon (±40%); hover zooms in on Hover vs. Aktuell (±25%)
const IDLE_SCALE_MAX = 40;
const HOVER_SCALE_MAX = 25;

function fmtAbsDelta(val) {
  const abs = Math.round(Math.abs(val) * 10) / 10;
  return Number.isInteger(abs) ? String(abs) : abs.toFixed(1).replace('.', ',');
}

function fmtSignedSec(sec) {
  return `${Math.abs(sec).toFixed(2).replace('.', ',')}s`;
}

function getSlotSubFilters(slotKey) {
  if (slotKey === 'sight') {
    return [
      { id: 'all', label: 'Alle' },
      { id: 'short', label: '1.2x Nah' },
      { id: 'mid', label: '1.5x–3x' },
      { id: 'long', label: '≥ 4x' },
    ];
  }
  if (slotKey === 'muzzle') {
    return [
      { id: 'all', label: 'Alle' },
      { id: 'suppressor', label: 'Schalldämpfer' },
      { id: 'brake', label: 'Brakes & Hider' },
    ];
  }
  if (slotKey === 'underbarrel') {
    return [
      { id: 'all', label: 'Alle' },
      { id: 'grip', label: 'Griffe' },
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

function isMetaRecommendedAttachment(att, slot, meta, metaLoadout) {
  if (!att || !meta) return false;
  if (metaLoadout && metaLoadout[slot]?.idLower === att.idLower) return true;
  const lower = att.name.toLowerCase();
  return meta.favoriteKeywords.some((kw) => lower.includes(kw.toLowerCase()));
}

function collectWeaponNotes(weapon, meta, diag) {
  const notes = [];
  const seen = new Set();
  const add = (label, text, tone) => {
    if (!text || seen.has(text)) return;
    seen.add(text);
    notes.push({ label, text, tone });
  };

  if (meta?.ammo?.note) {
    add(`Munition (${meta.ammo.primary})`, meta.ammo.note, 'tip');
  }
  if (meta?.caution) {
    add('Waffen-Hinweis', meta.caution, 'warning');
  }
  if (diag?.weaknesses?.length > 0) {
    const topWeak = diag.weaknesses[0];
    add(
      'Klassen-Schwäche',
      `${topWeak.label} (${topWeak.weaponValueLabel} vs. ${topWeak.classAvgLabel})`,
      'info'
    );
  }
  if (notes.length === 0 && meta?.highlights?.[0]) {
    add('Stärke', meta.highlights[0], 'tip');
  }
  return notes.slice(0, 3);
}

function collectAttachmentHints(weapon, loadout, meta, hoveredOption) {
  const warnings = [];
  const tips = [];
  const seen = new Set();

  const add = (attName, text, tone) => {
    if (!text || seen.has(text)) return;
    seen.add(text);
    const entry = { attName, text, tone };
    if (tone === 'warning') warnings.push(entry);
    else tips.push(entry);
  };

  // When hovering an attachment, show ONLY praxis hints for that hovered attachment
  if (hoveredOption) {
    const att = hoveredOption.attachment;
    if (!att) return { title: null, items: [] };
    for (const h of getAttachmentPraxisHints(att, weapon, meta)) {
      if (h.tone === 'warning' || h.tone === 'tip' || h.tone === 'meta') {
        add(att.name, h.text, h.tone);
      }
    }
    const items = [...warnings, ...tips].slice(0, 2);
    return { title: `Aufsatz-Hinweis · ${att.name}`, items };
  }

  // When idle, show ONLY praxis hints for currently equipped attachments
  for (const slot of ['sight', 'muzzle', 'underbarrel', 'magazine']) {
    const att = loadout[slot];
    if (!att) continue;
    for (const h of getAttachmentPraxisHints(att, weapon, meta)) {
      if (h.tone === 'warning' || h.tone === 'tip') {
        add(att.name, h.text, h.tone);
      }
    }
  }
  const items = [...warnings, ...tips].slice(0, 2);
  return { title: 'Aktive Aufsätze', items };
}

export function renderCoreStatRow({
  label,
  pct,
  previewPct,
  lowerIsBetter,
  displayValue,
  previewDisplayValue,
  deltaBadgeText,
  isHoveringAny = false,
  isSecondary = false,
}) {
  const curVal = Math.round(pct * 10) / 10;
  const hasPreview = isHoveringAny && previewPct !== undefined && previewPct !== null;
  const nextVal = hasPreview ? Math.round(previewPct * 10) / 10 : curVal;

  const curGood = lowerIsBetter ? -curVal : curVal;
  const nextGood = lowerIsBetter ? -nextVal : nextVal;
  const deltaGood = Math.round((nextGood - curGood) * 10) / 10;
  const hasChange = hasPreview && Math.abs(deltaGood) >= 0.1;

  // On hover: center line IS the currently equipped attachment (pure Hover vs. Aktuell delta).
  // On idle: center line IS the naked weapon (Aktuell vs. Basis).
  const activeScore = isHoveringAny ? (hasChange ? deltaGood : 0) : curGood;
  const scaleMax = isHoveringAny ? HOVER_SCALE_MAX : IDLE_SCALE_MAX;

  const absRatio = Math.min(1, Math.abs(activeScore) / scaleMax);
  const barWidth = Math.abs(activeScore) >= 0.1 ? Math.max(4, absRatio * 48) : 0;
  const barLeft = activeScore >= 0 ? 50 : 50 - barWidth;
  const overflowLeft = activeScore < -scaleMax;
  const overflowRight = activeScore > scaleMax;

  const rowStateClass = isHoveringAny
    ? hasChange
      ? deltaGood > 0
        ? 'is-gain'
        : 'is-loss'
      : 'is-unchanged'
    : isSecondary && Math.abs(curGood) < 0.1
      ? 'is-quiet'
      : '';

  const curLabel = displayValue ?? (Math.abs(curVal) < 0.1 ? 'Basis' : formatPct(curVal));
  const nextLabel =
    previewDisplayValue ?? (Math.abs(nextVal) < 0.1 ? 'Basis' : formatPct(nextVal));
  const subValueHtml = hasChange
    ? `<span class="diff-sub-val"><span class="faint">${esc(curLabel)}</span><span class="diff-sub-arrow">→</span><span class="${deltaGood > 0 ? 'text-emerald' : 'text-rose'}">${esc(nextLabel)}</span></span>`
    : `<span class="diff-sub-val faint">${esc(curLabel)}</span>`;

  let badgeHtml = '';
  if (isHoveringAny) {
    if (hasChange) {
      const amount = deltaBadgeText ?? `${fmtAbsDelta(deltaGood)}%`;
      badgeHtml = `<span class="diff-delta-pill ${deltaGood > 0 ? 'is-gain' : 'is-loss'}">${deltaGood > 0 ? '▲' : '▼'} ${esc(amount)}</span>`;
    } else {
      badgeHtml = `<span class="diff-equal">=</span>`;
    }
  } else if (Math.abs(curGood) >= 0.1) {
    badgeHtml = `<span class="diff-idle-pill ${curGood > 0 ? 'is-pos' : 'is-neg'}">${curGood > 0 ? '▲' : '▼'} ${fmtAbsDelta(curGood)}%</span>`;
  } else {
    badgeHtml = `<span class="diff-equal">Basis</span>`;
  }

  const barToneClass = isHoveringAny
    ? deltaGood > 0
      ? 'is-hover-gain'
      : 'is-hover-loss'
    : curGood > 0
      ? 'is-idle-pos'
      : 'is-idle-neg';

  return `
    <div class="diff-row ${rowStateClass} ${isSecondary ? 'is-secondary' : ''}">
      <div class="diff-row-head">
        <span class="diff-row-label" title="${esc(label)}">${esc(label)}</span>
        ${subValueHtml}
      </div>

      <div class="diff-track ${isHoveringAny ? 'is-hover-mode' : ''}" aria-hidden="true">
        <div class="diff-center-tick"></div>
        ${
          barWidth > 0
            ? `<div class="diff-bar-fill ${barToneClass}" style="left:${barLeft}%;width:${barWidth}%;"></div>`
            : ''
        }
        ${overflowLeft ? `<span class="diff-overflow is-left">«</span>` : ''}
        ${overflowRight ? `<span class="diff-overflow is-right">»</span>` : ''}
      </div>

      <div class="diff-row-delta">${badgeHtml}</div>
    </div>
  `;
}

export function renderWorkbenchInspector({
  weapon,
  allWeapons,
  effectiveLoadout,
  effectiveStats,
  previewStats,
  hoveredOption,
  activeSlot = 'sight',
  currentSlotAttachment = null,
  isTouchMode = false,
}) {
  const isHovering = Boolean(previewStats && hoveredOption);
  const shown = previewStats ?? effectiveStats;
  const priceDiff = previewStats ? previewStats.totalPrice - effectiveStats.totalPrice : 0;
  const weightDiff = previewStats ? previewStats.totalWeight - effectiveStats.totalWeight : 0;
  const magDiff = previewStats ? previewStats.magazineCapacity - effectiveStats.magazineCapacity : 0;

  const focusSlot = hoveredOption?.slot ?? activeSlot;
  const slotMeta = SLOT_TABS.find((s) => s.key === focusSlot) ?? SLOT_TABS[0];
  const curName = currentSlotAttachment?.name ?? slotMeta.emptyLabel;
  const nextName = hoveredOption?.attachment?.name ?? slotMeta.emptyLabel;

  const adsDeltaSec = isHovering ? effectiveStats.finalAdsTime - previewStats.finalAdsTime : 0;
  const adsBadgeText = Math.abs(adsDeltaSec) >= 0.01 ? fmtSignedSec(adsDeltaSec) : undefined;

  // Count how many stats improve vs. worsen on hover/preview for a 1-glance verdict pill
  const statDeltas = isHovering
    ? [
        -(previewStats.verticalRecoilPct - effectiveStats.verticalRecoilPct),
        -(previewStats.horizontalRecoilPct - effectiveStats.horizontalRecoilPct),
        -(previewStats.adsTimePct - effectiveStats.adsTimePct),
        -(previewStats.spreadPct - effectiveStats.spreadPct),
        previewStats.equipSpeedPct - effectiveStats.equipSpeedPct,
        -(previewStats.swayPct - effectiveStats.swayPct),
      ]
    : [];

  let gainCount = statDeltas.filter((d) => d >= 0.1).length;
  let lossCount = statDeltas.filter((d) => d <= -0.1).length;
  if (magDiff > 0) gainCount += 1;
  else if (magDiff < 0) lossCount += 1;
  if (isHovering && previewStats.isSuppressed !== effectiveStats.isSuppressed) {
    if (previewStats.isSuppressed) gainCount += 1;
    else lossCount += 1;
  }

  let verdictBadgeHtml = isTouchMode
    ? `<span class="faint" style="font-size:10px;">Aktueller Stand</span>`
    : `<span class="faint" style="font-size:10px;">Hover links vergleicht</span>`;
  if (isHovering) {
    if (gainCount > 0 && lossCount === 0) {
      verdictBadgeHtml = `<span class="badge badge-emerald" style="font-size:10px;padding:1px 7px;">▲ Klar besser</span>`;
    } else if (lossCount > 0 && gainCount === 0) {
      verdictBadgeHtml = `<span class="badge badge-rose" style="font-size:10px;padding:1px 7px;">▼ Schlechter</span>`;
    } else if (gainCount > 0 && lossCount > 0) {
      verdictBadgeHtml = `<span class="badge badge-amber" style="font-size:10px;padding:1px 7px;">▲ ${gainCount} · ▼ ${lossCount}</span>`;
    } else {
      verdictBadgeHtml = `<span class="badge badge-neutral" style="font-size:10px;padding:1px 7px;">Gleiche Stats</span>`;
    }
  }

  // Extra non-bar swap highlights (Mag, Zoom, Schalldämpfer) shown inline when hovering/previewing
  const swapExtras = [];
  if (isHovering) {
    if (magDiff !== 0) {
      swapExtras.push(
        `<span class="badge ${magDiff > 0 ? 'badge-emerald' : 'badge-rose'}" style="font-size:10px;padding:1px 6px;">${magDiff > 0 ? '+' : ''}${magDiff} Schuss</span>`
      );
    }
    if (effectiveStats.zoom !== previewStats.zoom) {
      swapExtras.push(
        `<span class="badge badge-sky" style="font-size:10px;padding:1px 6px;">Zoom ${effectiveStats.zoom ? `${effectiveStats.zoom}x` : '1x'} → ${previewStats.zoom ? `${previewStats.zoom}x` : '1x'}</span>`
      );
    }
    if (previewStats.isSuppressed !== effectiveStats.isSuppressed) {
      swapExtras.push(
        `<span class="badge ${previewStats.isSuppressed ? 'badge-emerald' : 'badge-neutral'}" style="font-size:10px;padding:1px 6px;">${previewStats.isSuppressed ? 'Schallgedämpft' : 'Ungedämpft'}</span>`
      );
    }
  }

  const meta = getWeaponMetaGuide(weapon);
  const attHints = collectAttachmentHints(weapon, effectiveLoadout, meta, hoveredOption);

  return `
    <!-- 1. Risk per Death (Primary WARDOGS Economic Signal) -->
    <div class="inspector-risk-head">
      <div>
        <div class="label-caps" style="font-size:9px;">Risiko pro Tod</div>
        <div style="display:flex;align-items:baseline;gap:8px;margin-top:2px;">
          <strong class="font-mono text-amber" style="font-size:21px;line-height:1;">
            $${shown.totalPrice.toLocaleString('de-DE')}
          </strong>
          <span class="font-mono" style="font-size:11px;min-height:15px;">
            ${
              isHovering && priceDiff !== 0
                ? `<span class="${priceDiff < 0 ? 'text-emerald' : 'text-rose'}" style="font-weight:700;">${priceDiff > 0 ? '+' : '−'}$${Math.abs(priceDiff).toLocaleString('de-DE')}</span>`
                : `<span class="faint">Mods $${shown.attachmentsPrice.toLocaleString('de-DE')}</span>`
            }
          </span>
        </div>
      </div>

      <div class="inspector-risk-chips font-mono">
        <span>
          <strong>${shown.magazineCapacity}</strong> Mag
          ${
            isHovering && magDiff !== 0
              ? `<span class="${magDiff > 0 ? 'text-emerald' : 'text-rose'}" style="font-weight:700;">(${magDiff > 0 ? '+' : ''}${magDiff})</span>`
              : ''
          }
        </span>
        <span class="faint">·</span>
        <span>${shown.zoom ? `${shown.zoom}x` : '1x'}</span>
        ${shown.isSuppressed ? `<span class="badge badge-emerald" style="font-size:9px;padding:0 5px;">Leise</span>` : ''}
        <span class="faint">·</span>
        <span>
          ${esc(formatWeight(shown.totalWeight))}
          ${
            isHovering && Math.abs(weightDiff) >= 0.01
              ? `<span class="${weightDiff < 0 ? 'text-emerald' : 'text-rose'}" style="font-weight:700;">(${weightDiff > 0 ? '+' : ''}${weightDiff.toFixed(2).replace('.', ',')})</span>`
              : ''
          }
        </span>
      </div>
    </div>

    <!-- 2. Fixed-Height Swap / Context Box (Zero Layout Shift) -->
    <div class="inspector-swap-box ${isHovering ? 'is-previewing' : ''}">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <span class="label-caps ${isHovering ? 'text-amber' : 'faint'}" style="font-size:9px;">
          ${isHovering ? `${esc(slotMeta.title)}: ${isTouchMode ? 'Vorschau' : 'Hover'} vs. Aktuell` : `Aktiv in ${esc(slotMeta.title)}`}
        </span>
        ${verdictBadgeHtml}
      </div>
      ${
        isHovering
          ? `
        <div class="inspector-swap-row">
          <div class="inspector-swap-item" style="opacity:0.75;">
            ${renderThumb(currentSlotAttachment?.imageUrl ?? null, curName, focusSlot, 'thumb-chip')}
            <span class="truncate" title="${esc(curName)}">${esc(curName)}</span>
          </div>
          <span class="inspector-swap-arrow">→</span>
          <div class="inspector-swap-item">
            ${renderThumb(hoveredOption.attachment?.imageUrl ?? null, nextName, focusSlot, 'thumb-chip')}
            <strong class="truncate text-amber" title="${esc(nextName)}">${esc(nextName)}</strong>
          </div>
        </div>
        ${swapExtras.length > 0 ? `<div class="inspector-swap-extras">${swapExtras.join('')}</div>` : ''}
      `
          : `
        <div class="inspector-swap-row">
          <div class="inspector-swap-item">
            ${renderThumb(currentSlotAttachment?.imageUrl ?? null, curName, focusSlot, 'thumb-chip')}
            <span class="truncate" style="font-weight:600;" title="${esc(curName)}">${esc(curName)}</span>
          </div>
        </div>
      `
      }
    </div>

    <!-- 3. Unified Center-Anchored Diff Bars (Hover = vs. Aktuell, Idle = vs. Basis) -->
    <div class="diff-table">
      <div class="diff-axis-row ${isHovering ? 'is-hover-mode' : ''}" aria-hidden="true">
        <span>Wert</span>
        <div class="diff-axis-scale">
          <span class="text-rose" style="opacity:0.85;"><span class="hide-xxs">← Schlechter</span><span class="show-xxs">← Schlecht</span></span>
          <span class="diff-axis-center">${isHovering ? 'Aktuell' : 'Basis'}</span>
          <span class="text-emerald" style="opacity:0.85;"><span class="hide-xxs">Besser →</span><span class="show-xxs">Besser →</span></span>
        </div>
        <span style="text-align:right;">${isHovering ? 'Delta' : 'vs. Basis'}</span>
      </div>

      ${renderCoreStatRow({
        label: 'Vert. Recoil',
        pct: effectiveStats.verticalRecoilPct,
        previewPct: previewStats?.verticalRecoilPct,
        lowerIsBetter: true,
        isHoveringAny: isHovering,
      })}
      ${renderCoreStatRow({
        label: 'Horiz. Recoil',
        pct: effectiveStats.horizontalRecoilPct,
        previewPct: previewStats?.horizontalRecoilPct,
        lowerIsBetter: true,
        isHoveringAny: isHovering,
      })}
      ${renderCoreStatRow({
        label: weapon.adsTimeEstimated ? 'ADS (~Basis)' : 'ADS-Tempo',
        pct: effectiveStats.adsTimePct,
        previewPct: previewStats?.adsTimePct,
        lowerIsBetter: true,
        displayValue: `${effectiveStats.finalAdsTime.toFixed(2).replace('.', ',')}s`,
        previewDisplayValue: previewStats
          ? `${previewStats.finalAdsTime.toFixed(2).replace('.', ',')}s`
          : undefined,
        deltaBadgeText: adsBadgeText,
        isHoveringAny: isHovering,
      })}
      ${renderCoreStatRow({
        label: 'Präzision',
        pct: effectiveStats.spreadPct,
        previewPct: previewStats?.spreadPct,
        lowerIsBetter: true,
        isHoveringAny: isHovering,
      })}
      ${renderCoreStatRow({
        label: 'Equip-Tempo',
        pct: effectiveStats.equipSpeedPct,
        previewPct: previewStats?.equipSpeedPct,
        lowerIsBetter: false,
        isHoveringAny: isHovering,
        isSecondary: true,
      })}
      ${renderCoreStatRow({
        label: 'Waffen-Sway',
        pct: effectiveStats.swayPct,
        previewPct: previewStats?.swayPct,
        lowerIsBetter: true,
        isHoveringAny: isHovering,
        isSecondary: true,
      })}
    </div>

    <!-- 4. Attachment-Only Praxis Hints (Strictly for hovered or equipped attachments) -->
    ${
      attHints.items.length > 0
        ? `
      <div class="inspector-hints">
        <div class="label-caps ${isHovering ? 'text-amber' : 'faint'}" style="font-size:9px;">
          ${esc(attHints.title)}
        </div>
        ${attHints.items
          .map((h) => {
            const ic =
              h.tone === 'warning' ? 'alert' : h.tone === 'meta' ? 'star' : 'sparkles';
            const cls =
              h.tone === 'warning' ? 'is-warn' : h.tone === 'meta' ? 'is-meta' : 'is-tip';
            const prefix = !isHovering && h.attName ? `<strong>${esc(h.attName)}:</strong> ` : '';
            return `
              <div class="inspector-hint-item ${cls}">
                <span class="inspector-hint-icon">${icon(ic, 12)}</span>
                <span>${prefix}${esc(h.text)}</span>
              </div>
            `;
          })
          .join('')}
      </div>
    `
        : ''
    }
  `;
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

export function renderWorkbenchView(state) {
  const {
    dataset,
    activeWeapon: weapon,
    baseOptimization: optimization,
    effectiveLoadout,
    effectiveStats,
    hasAnyEquippedMod,
    activePresetKey,
    justSavedBuild,
    compareWeaponIds = [],
    builderActiveSlot = 'sight',
    builderSlotSearch = '',
    builderSlotSort = 'recommended',
    builderSlotSubFilter = 'all',
    builderTileMode = 'diff',
    mobileStatsOpen = false,
    mobilePreviewOption = null,
  } = state;

  if (!dataset || !weapon || !optimization || !effectiveLoadout || !effectiveStats) return '';

  const meta = getWeaponMetaGuide(weapon);
  const metaLoadout = meta ? resolveCommunityMetaLoadout(weapon, meta) : null;
  const diag = diagnoseWeapon(weapon, dataset.weapons);
  const isCompared = compareWeaponIds.includes(weapon.idLower);

  const resolvedActiveSlot =
    weapon.compatibleSlots[builderActiveSlot]?.length > 0
      ? builderActiveSlot
      : SLOT_TABS.find((s) => weapon.compatibleSlots[s.key].length > 0)?.key ?? 'sight';

  const activeSlotMeta = SLOT_TABS.find((s) => s.key === resolvedActiveSlot) ?? SLOT_TABS[0];
  const activeEquipped = effectiveLoadout[resolvedActiveSlot];

  // Unified 1-click preset pills (one place for Stock, Season-3 Meta, Counter-Build, Laser, Fast, Stealth)
  const presets = [
    { id: 'stock', label: 'Basis ($0)', icon: 'rotateCcw', accent: '' },
    ...(meta
      ? [{ id: 'community_meta', label: 'Season-3 Meta', icon: 'star', accent: 'is-meta' }]
      : []),
    { id: 'counter', label: 'Schwächen-Ausgleich', icon: 'sparkles', accent: '' },
    { id: 'laser', label: 'Laser (Recoil)', icon: 'target', accent: '' },
    { id: 'run_and_gun', label: 'Schnell (ADS)', icon: 'zap', accent: '' },
    { id: 'stealth', label: 'Leise', icon: 'volumeX', accent: '' },
  ];

  // Compact 4-Slot Tab Bar
  const slotTabsHtml = SLOT_TABS.map(({ key, title, emptyLabel }) => {
    const equipped = effectiveLoadout[key];
    const compatCount = weapon.compatibleSlots[key].length;
    const isDefaultMag =
      equipped !== null && key === 'magazine' && weapon.defaultMagazineId === equipped.idLower;
    const isModded = equipped !== null && !isDefaultMag;
    const isActive = resolvedActiveSlot === key;

    return `
      <div class="wb-slot-tab-wrap">
        <button
          type="button"
          class="wb-slot-tab ${isActive ? 'is-active' : ''} ${isModded ? 'is-equipped' : ''}"
          ${compatCount === 0 ? 'disabled' : ''}
          data-action="builder-focus-slot"
          data-slot="${key}"
        >
          ${renderThumb(equipped?.imageUrl ?? null, equipped ? equipped.name : emptyLabel, key, 'thumb-sm')}
          <div class="wb-slot-tab-body ${isModded && key !== 'magazine' ? 'has-clear' : ''}">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
              <span class="label-caps ${isActive ? 'text-amber' : 'faint'}" style="font-size:9px;">${esc(title)}</span>
              <span class="font-mono faint wb-slot-count" style="font-size:9px;">${compatCount > 0 ? compatCount : '—'}</span>
            </div>
            <div class="truncate" style="font-size:12px;font-weight:700;color:${isModded ? 'var(--text-primary)' : 'var(--text-muted)'};margin-top:2px;">
              ${esc(equipped ? equipped.name : emptyLabel)}
            </div>
          </div>
        </button>
        ${
          isModded && key !== 'magazine'
            ? `<button type="button" class="wb-slot-clear" data-action="builder-select-slot" data-immediate="true" data-slot="${key}" data-att-id="__null__" title="${esc(title)} entfernen" aria-label="${esc(title)} entfernen">${icon('x', 11)}</button>`
            : ''
        }
      </div>
    `;
  }).join('');

  // Attachment Tiles for Active Slot
  const rankedForActive = optimization.rankedOptions[resolvedActiveSlot] ?? [];
  const subFilters = getSlotSubFilters(resolvedActiveSlot);
  const searchLower = builderSlotSearch.trim().toLowerCase();

  const filteredOptions = rankedForActive.filter((opt) => {
    const att = opt.attachment;
    if (!att) return !searchLower && builderSlotSubFilter === 'all';
    if (!matchesSubFilter(att, resolvedActiveSlot, builderSlotSubFilter)) return false;
    if (searchLower && !att.name.toLowerCase().includes(searchLower)) return false;
    return true;
  });

  const sortedOptions = [...filteredOptions].sort((a, b) => {
    const aNull = a.attachment === null;
    const bNull = b.attachment === null;
    if (aNull !== bNull) return aNull ? -1 : 1;
    if (!a.attachment || !b.attachment) return 0;

    if (builderSlotSort === 'recommended') {
      const aMeta = isMetaRecommendedAttachment(a.attachment, resolvedActiveSlot, meta, metaLoadout)
        ? 1
        : 0;
      const bMeta = isMetaRecommendedAttachment(b.attachment, resolvedActiveSlot, meta, metaLoadout)
        ? 1
        : 0;
      if (aMeta !== bMeta) return bMeta - aMeta;
      // Preserve deterministic optimization ranking
      const sa = calculateAttachmentStats(a.attachment, weapon.effectiveAdsBase);
      const sb = calculateAttachmentStats(b.attachment, weapon.effectiveAdsBase);
      const scoreA = -(sa.verticalRecoilPct + sa.horizontalRecoilPct) - sa.adsTimePct * 0.6;
      const scoreB = -(sb.verticalRecoilPct + sb.horizontalRecoilPct) - sb.adsTimePct * 0.6;
      if (Math.abs(scoreB - scoreA) > 0.2) return scoreB - scoreA;
    } else if (builderSlotSort === 'recoil') {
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
      const attKey = att?.idLower ?? '__null__';
      const isSelected = (activeEquipped?.idLower ?? null) === (att?.idLower ?? null);
      const isPreviewed =
        Boolean(mobilePreviewOption) &&
        mobilePreviewOption.slot === resolvedActiveSlot &&
        mobilePreviewOption.attId === attKey;
      const isMetaPick = isMetaRecommendedAttachment(att, resolvedActiveSlot, meta, metaLoadout);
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
          class="gunsmith-tile ${isSelected ? 'is-selected' : ''} ${isPreviewed ? 'is-previewed' : ''} ${isMetaPick && !isSelected ? 'is-meta-pick' : ''}"
          data-action="builder-select-slot"
          data-slot="${resolvedActiveSlot}"
          data-att-id="${esc(attKey)}"
          data-hover-slot="${resolvedActiveSlot}"
          data-hover-att="${esc(attKey)}"
        >
          <div class="gunsmith-tile-top">
            ${renderThumb(att?.imageUrl ?? null, title, resolvedActiveSlot, 'thumb-md')}
            <div style="min-width:0;flex:1;">
              <div class="gunsmith-tile-head">
                <span class="font-display gunsmith-tile-title">
                  ${esc(title)}
                </span>
                ${
                  isMetaPick || isSelected
                    ? `
                  <div class="gunsmith-tile-tags">
                    ${
                      isMetaPick
                        ? `<span class="badge badge-amber" style="font-size:9px;padding:1px 6px;" title="Season-3 Community-Empfehlung für ${esc(weapon.name)}">${icon('star', 9)} Meta</span>`
                        : ''
                    }
                    ${
                      isSelected
                        ? `<span class="badge badge-emerald" style="font-size:9px;padding:1px 6px;">${icon('check', 10)} Aktiv</span>`
                        : ''
                    }
                  </div>
                `
                    : ''
                }
              </div>
              <div class="weapon-meta-line font-mono" style="font-size:11px;margin-top:5px;gap:6px;">
                <span style="color:var(--text-secondary);">${esc(optPrice(att))}${priceDeltaHtml}</span>
                <span>·</span>
                <span>${esc(att ? formatWeight(att.weight) : '0,00 kg')}${weightDeltaHtml}</span>
              </div>
              ${
                att?.unlock
                  ? `<div class="text-amber" style="font-size:10px;margin-top:3px;">${esc(att.unlock.role)} Lvl ${att.unlock.level}</div>`
                  : ''
              }
            </div>
          </div>

          <div class="gunsmith-tile-badges">
            ${tileBadges
              .map(
                (b) =>
                  `<span class="badge badge-mono ${b.sentiment === 'positive' ? 'badge-emerald' : b.sentiment === 'negative' ? 'badge-rose' : 'badge-neutral'}" style="font-size:10px;padding:2px 7px;">${esc(b.label)}</span>`
              )
              .join('')}
          </div>
        </button>
      `;
    })
    .join('');

  // Build mobile sticky bar & bottom sheet (preview-before-apply + full stats drawer)
  let mobileBarHtml = '';
  let mobileSheetHtml = '';
  if (!weapon.unableToEquipAttachments) {
    const vertPct = Math.round(effectiveStats.verticalRecoilPct * 10) / 10;
    const vertSummary =
      Math.abs(vertPct) >= 0.1
        ? `<span class="${vertPct < 0 ? 'text-emerald' : 'text-rose'}">Vert ${formatPct(vertPct)}</span>`
        : `<span class="faint">Vert Basis</span>`;

    mobileBarHtml = `
      <div class="wb-mobile-bar" role="region" aria-label="Aktuelle Build-Zusammenfassung">
        <button type="button" class="wb-mobile-bar-summary" data-action="open-mobile-stats">
          <strong class="font-mono text-amber" style="font-size:16px;">$${effectiveStats.totalPrice.toLocaleString('de-DE')}</strong>
          <div class="wb-mobile-bar-meta font-mono">
            <span>${effectiveStats.magazineCapacity} Mag</span>
            <span class="faint">·</span>
            ${vertSummary}
            <span class="faint">·</span>
            <span>ADS ${effectiveStats.finalAdsTime.toFixed(2).replace('.', ',')}s</span>
          </div>
        </button>
        <button type="button" class="btn btn-primary btn-sm wb-mobile-stats-btn" data-action="open-mobile-stats">
          <span>Stats ▲</span>
        </button>
      </div>
    `;

    const sheetOpen = Boolean(mobilePreviewOption || mobileStatsOpen);
    if (sheetOpen) {
      let previewSlot = resolvedActiveSlot;
      let previewAtt = null;
      let previewStats = null;
      let isPreviewMode = false;

      if (mobilePreviewOption) {
        previewSlot = mobilePreviewOption.slot;
        previewAtt =
          mobilePreviewOption.attId === '__null__'
            ? null
            : weapon.compatibleSlots[previewSlot]?.find(
                (a) => a.idLower === mobilePreviewOption.attId
              ) ?? null;
        const currentId = effectiveLoadout[previewSlot]?.idLower ?? null;
        const nextId = previewAtt?.idLower ?? null;
        if (currentId !== nextId) {
          previewStats = calculateLoadoutStats(weapon, {
            ...effectiveLoadout,
            [previewSlot]: previewAtt,
          });
          isPreviewMode = true;
        }
      }

      const previewSlotMeta = SLOT_TABS.find((s) => s.key === previewSlot) ?? activeSlotMeta;
      const sheetTitle = isPreviewMode
        ? `Vorschau: ${previewAtt ? previewAtt.name : previewSlotMeta.emptyLabel}`
        : `Build-Stats · ${weapon.name}`;
      const applyLabel = previewAtt ? 'Übernehmen' : `${previewSlotMeta.emptyLabel} nutzen`;

      mobileSheetHtml = `
        <div class="wb-sheet-backdrop" data-action="close-mobile-sheet" role="dialog" aria-modal="true" aria-label="${esc(sheetTitle)}">
          <div class="wb-sheet" data-stop-propagation="true">
            <div class="wb-sheet-handle" aria-hidden="true"></div>
            <div class="wb-sheet-head">
              <strong class="font-display truncate" style="font-size:14px;">${esc(sheetTitle)}</strong>
              <button type="button" class="btn btn-secondary btn-sm" style="padding:5px 8px;" data-action="close-mobile-sheet" aria-label="Schließen">
                ${icon('x', 14)}
              </button>
            </div>
            <div class="wb-sheet-body">
              ${renderWorkbenchInspector({
                weapon,
                allWeapons: dataset.weapons,
                effectiveLoadout,
                effectiveStats,
                previewStats,
                hoveredOption: isPreviewMode ? { slot: previewSlot, attachment: previewAtt } : null,
                activeSlot: previewSlot,
                currentSlotAttachment: effectiveLoadout[previewSlot] ?? null,
                isTouchMode: true,
              })}
            </div>
            ${
              isPreviewMode
                ? `
              <div class="wb-sheet-actions">
                <button type="button" class="btn btn-secondary" data-action="close-mobile-sheet">
                  Abbrechen
                </button>
                <button type="button" class="btn btn-primary" data-action="mobile-apply-preview">
                  ${icon('check', 15)}
                  <span>${esc(applyLabel)}</span>
                </button>
              </div>
            `
                : `
              <div class="wb-sheet-actions is-single">
                <button type="button" class="btn btn-secondary" data-action="close-mobile-sheet">
                  Schließen
                </button>
              </div>
            `
            }
          </div>
        </div>
      `;
    }
  }

  return `
    <section class="builder-wrap stack-md ${!weapon.unableToEquipAttachments ? 'has-mobile-bar' : ''}">
      <!-- 1. Unified Weapon Header + Preset Bar -->
      <div class="card wb-header-card">
        <div class="wb-header-top">
          <div class="wb-header-nav">
            <button type="button" class="btn btn-secondary btn-sm wb-back-btn" data-action="go-arsenal" title="Zurück zur Waffenübersicht">
              ${icon('arrowLeft', 14)}
              <span>Arsenal</span>
            </button>

            <div class="weapon-banner-actions">
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                data-action="toggle-compare-weapon"
                data-weapon-id="${esc(weapon.idLower)}"
              >
                ${isCompared ? icon('check', 13) : icon('scale', 13)}
                <span class="hide-xs">${isCompared ? 'Im Vergleich' : '+ Vergleichen'}</span>
                <span class="show-xs">${isCompared ? 'Vergleich' : '+ Vergl.'}</span>
              </button>

              ${
                !weapon.unableToEquipAttachments
                  ? `
                <button type="button" class="btn btn-sm ${justSavedBuild ? 'btn-emerald' : 'btn-primary'}" data-action="save-current-build">
                  ${icon(justSavedBuild ? 'check' : 'bookmark', 13)}
                  <span class="hide-xs">${justSavedBuild ? 'Gemerkt!' : 'Build merken'}</span>
                  <span class="show-xs">${justSavedBuild ? 'Gemerkt' : 'Merken'}</span>
                </button>
              `
                  : ''
              }
            </div>
          </div>

          <div class="wb-header-identity">
            ${renderThumb(weapon.imageUrl, weapon.name, 'weapon', 'thumb-weapon-lg')}

            <div class="wb-header-info">
              <div class="weapon-meta-line" style="font-size:11px;">
                <span class="text-amber" style="font-weight:700;">${esc(weapon.category)}</span>
                <span>·</span>
                <span class="font-mono">${esc(weapon.calibers.join(' / ') || '—')}</span>
                <span>·</span>
                <span class="font-mono">${weapon.rpmEstimated ? '~' : ''}${Math.round(weapon.rpm)} RPM</span>
                <span>·</span>
                <span class="font-mono">${weapon.damage} DMG</span>
                <span>·</span>
                <span class="font-mono">${esc(formatMoa(weapon.accuracyMoa))}</span>
                ${
                  meta?.tierBadge
                    ? `<span class="badge badge-amber" style="font-size:10px;padding:1px 6px;">${icon('star', 10)} ${esc(meta.tierBadge)}</span>`
                    : ''
                }
              </div>

              <h1 class="weapon-banner-name" style="margin-top:3px;">${esc(weapon.name)}</h1>

              <p class="muted" style="margin:4px 0 0;font-size:12px;line-height:1.45;">
                ${esc(
                  meta?.verdict ??
                    (diag.weaknesses[0]
                      ? `Basis ${formatPrice(weapon.price, weapon.unlockCost)} · Hauptschwäche: ${diag.weaknesses[0].label}.`
                      : `Basis ${formatPrice(weapon.price, weapon.unlockCost)} · Ausgewogene ${weapon.category}-Plattform.`)
                )}
              </p>
            </div>
          </div>
        </div>

        ${(() => {
          const weaponNotes = collectWeaponNotes(weapon, meta, diag);
          if (weaponNotes.length === 0) return '';
          return `
            <div class="wb-weapon-notes">
              ${weaponNotes
                .map((n) => {
                  const ic = n.tone === 'warning' ? 'alert' : n.tone === 'tip' ? 'sparkles' : 'info';
                  const cls =
                    n.tone === 'warning' ? 'is-warn' : n.tone === 'tip' ? 'is-tip' : 'is-info';
                  return `
                    <div class="wb-weapon-note ${cls}">
                      <span class="inspector-hint-icon">${icon(ic, 12)}</span>
                      <span><strong>${esc(n.label)}:</strong> ${esc(n.text)}</span>
                    </div>
                  `;
                })
                .join('')}
            </div>
          `;
        })()}

        ${
          !weapon.unableToEquipAttachments
            ? `
          <div class="wb-preset-strip">
            <span class="label-caps faint" style="flex-shrink:0;">Schnell-Build:</span>
            <div class="wb-preset-pills">
              ${presets
                .map((p) => {
                  const isAct =
                    activePresetKey === p.id || (p.id === 'stock' && !hasAnyEquippedMod);
                  return `
                    <button
                      type="button"
                      class="wb-preset-pill ${p.accent} ${isAct ? 'is-active' : ''}"
                      data-action="wb-preset"
                      data-preset="${p.id}"
                    >
                      ${icon(p.icon, 12)}
                      <span>${esc(p.label)}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>
          </div>
        `
            : ''
        }
      </div>

      ${
        weapon.unableToEquipAttachments
          ? `
        <div class="card stack-md" style="padding:24px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="text-amber">${icon('info', 18)}</span>
            <h2 class="sub-heading">${esc(weapon.name)} akzeptiert keine Aufsätze</h2>
          </div>
          <p class="muted" style="margin:0;font-size:13px;line-height:1.55;">
            Laut Live-Spieldaten sind für diese Waffe keine Optiken, Mündungen oder Vordergriffe montierbar. Risiko pro Tod bleibt konstant bei <strong class="text-amber font-mono">${esc(formatPrice(weapon.price, weapon.unlockCost))}</strong>.
          </p>
          ${
            meta?.highlights?.[0]
              ? `<div class="inspector-hint-item is-tip"><span class="inspector-hint-icon">${icon('sparkles', 13)}</span><span>${esc(meta.highlights[0])}</span></div>`
              : ''
          }
          <div>
            <button type="button" class="btn btn-primary btn-sm" data-action="go-arsenal">${icon('arrowLeft', 13)} <span>Andere Waffe im Arsenal wählen</span></button>
          </div>
        </div>
      `
          : `
        <!-- 2. Main 2-Column Gunsmith Workspace -->
        <div class="builder-workspace">
          <!-- Left: 4 Slot Tabs + Attachment Tiles -->
          <div class="stack-md" style="min-width:0;">
            <div class="wb-slot-tabs">${slotTabsHtml}</div>

            <div class="gunsmith-panel">
              <div class="wb-panel-head">
                <div class="wb-panel-title-row">
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span class="text-amber">${icon('wrench', 15)}</span>
                    <h2 class="sub-heading">${esc(activeSlotMeta.title)}</h2>
                    <span class="badge badge-neutral badge-mono">${weapon.compatibleSlots[resolvedActiveSlot].length}</span>
                  </div>

                  <div class="segmented-mini" role="group" aria-label="Kachel-Anzeige">
                    <button type="button" class="segmented-mini-btn ${builderTileMode === 'diff' ? 'is-active' : ''}" data-action="builder-tile-mode" data-mode="diff">Diff</button>
                    <button type="button" class="segmented-mini-btn ${builderTileMode === 'raw' ? 'is-active' : ''}" data-action="builder-tile-mode" data-mode="raw">Roh</button>
                  </div>
                </div>

                <div class="search-box wb-slot-search-wrap">
                  <span class="search-icon">${icon('search', 13)}</span>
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

              <div class="wb-filter-row">
                <div class="pill-group wb-scroll-strip">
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

                <div class="wb-sort-row wb-scroll-strip">
                  <span class="faint" style="font-size:11px;flex-shrink:0;">Sort:</span>
                  ${SORT_MODES.map(
                    (m) => `
                    <button type="button" class="pill-btn ${builderSlotSort === m.id ? 'is-active' : ''}" style="padding:5px 9px;font-size:11px;" data-action="builder-slot-sort" data-sort="${m.id}">
                      ${esc(m.label)}
                    </button>
                  `
                  ).join('')}
                </div>
              </div>

              <div class="wb-mobile-touch-hint faint">
                Tippe auf einen Aufsatz für den Vergleich — erst danach übernehmen.
              </div>

              ${
                sortedOptions.length > 0
                  ? `<div class="gunsmith-tiles-grid" data-hover-clear-slot="${resolvedActiveSlot}">${tilesHtml}</div>`
                  : `<div class="empty-box muted" style="padding:24px;font-size:12px;">Keine passenden Aufsätze für diesen Filter gefunden.</div>`
              }
            </div>
          </div>

          <!-- Right: Fixed-Height Sticky Stat & Risk Inspector (Desktop >= 1080px) -->
          <aside class="builder-workspace-sidebar">
            <div id="builder-sticky-stats" class="sticky-stats">
              ${renderWorkbenchInspector({
                weapon,
                allWeapons: dataset.weapons,
                effectiveLoadout,
                effectiveStats,
                previewStats: null,
                hoveredOption: null,
                activeSlot: resolvedActiveSlot,
                currentSlotAttachment: activeEquipped ?? null,
              })}
            </div>
          </aside>
        </div>
      `
      }
      ${mobileBarHtml}
      ${mobileSheetHtml}
    </section>
  `;
}
