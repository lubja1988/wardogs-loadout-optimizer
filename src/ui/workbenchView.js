import {
  getAttachmentPraxisHints,
  getWeaponMetaGuide,
  resolveCommunityMetaLoadout,
} from '../data/metaGuide.js?v=10';
import { diagnoseWeapon } from '../engine/diagnosis.js?v=10';
import {
  calculateAttachmentStats,
  calculateLoadoutStats,
  formatMoa,
  formatPct,
  formatPrice,
  formatWeight,
  getAttachmentBadges,
} from '../engine/stats.js?v=10';
import { esc, icon, renderThumb } from './svg.js?v=10';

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

function collectLivePraxisHints(weapon, loadout, meta, diag, hoveredOption) {
  const effective = hoveredOption
    ? { ...loadout, [hoveredOption.slot]: hoveredOption.attachment }
    : loadout;

  const warnings = [];
  const tips = [];
  const seen = new Set();

  const add = (text, tone) => {
    if (!text || seen.has(text)) return;
    seen.add(text);
    if (tone === 'warning') warnings.push({ text, tone });
    else tips.push({ text, tone });
  };

  for (const slot of ['sight', 'muzzle', 'underbarrel', 'magazine']) {
    const att = effective[slot];
    if (!att) continue;
    for (const h of getAttachmentPraxisHints(att, weapon, meta)) {
      if (h.tone === 'warning') add(h.text, 'warning');
      else if (h.tone === 'tip') add(h.text, 'tip');
    }
  }

  if (meta?.caution) add(meta.caution, 'warning');
  if (diag?.weaknesses?.length > 0) {
    const topWeak = diag.weaknesses[0];
    add(
      `Klassen-Schwäche: ${topWeak.label} (${topWeak.weaponValueLabel} vs. ${topWeak.classAvgLabel})`,
      'info'
    );
  }
  if (meta?.ammo?.note) add(`Munition (${meta.ammo.primary}): ${meta.ammo.note}`, 'tip');
  else if (meta?.highlights?.[0]) add(meta.highlights[0], 'tip');

  return [...warnings, ...tips].slice(0, 3);
}

export function renderCoreStatRow({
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

export function renderWorkbenchInspector({
  weapon,
  allWeapons,
  effectiveLoadout,
  effectiveStats,
  previewStats,
  hoveredOption,
  activeSlot = 'sight',
  currentSlotAttachment = null,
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

  // Secondary stats (Equip & Sway) — stay quiet unless they change!
  const equipDeltaGood = isHovering
    ? Math.round((previewStats.equipSpeedPct - effectiveStats.equipSpeedPct) * 10) / 10
    : 0;
  const swayDeltaGood = isHovering
    ? Math.round(-(previewStats.swayPct - effectiveStats.swayPct) * 10) / 10
    : 0;
  const secondaryChanged = Math.abs(equipDeltaGood) >= 0.1 || Math.abs(swayDeltaGood) >= 0.1;

  // Trade-off Verdict (Gewinn vs. Kosten)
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
    if (priceDiff < 0) gains.push(`−$${Math.abs(priceDiff).toLocaleString('de-DE')}`);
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

  const zoomChanged = isHovering && effectiveStats.zoom !== previewStats.zoom;
  const zoomText = zoomChanged
    ? `Zoom ${effectiveStats.zoom ? `${effectiveStats.zoom}x` : '1x'} → ${previewStats.zoom ? `${previewStats.zoom}x` : '1x'}`
    : '';

  const meta = getWeaponMetaGuide(weapon);
  const diag = allWeapons ? diagnoseWeapon(weapon, allWeapons) : null;
  const liveHints = collectLivePraxisHints(weapon, effectiveLoadout, meta, diag, hoveredOption);

  const idleParts = [];
  if (Math.abs(effectiveStats.verticalRecoilPct) >= 0.1) {
    idleParts.push(`Vert ${formatPct(effectiveStats.verticalRecoilPct)}`);
  }
  if (Math.abs(effectiveStats.horizontalRecoilPct) >= 0.1) {
    idleParts.push(`Horiz ${formatPct(effectiveStats.horizontalRecoilPct)}`);
  }
  if (Math.abs(effectiveStats.adsTimePct) >= 0.1) {
    idleParts.push(`ADS ${formatPct(effectiveStats.adsTimePct)}`);
  }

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
          ${isHovering ? `${esc(slotMeta.title)}-Tausch (Vorschau)` : `Aktiv in ${esc(slotMeta.title)}`}
        </span>
        <span class="faint" style="font-size:10px;">
          ${isHovering ? 'Klick = Übernehmen' : 'Hover links vergleicht'}
        </span>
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
        <div class="inspector-swap-row">
          <div class="inspector-swap-item">
            ${renderThumb(currentSlotAttachment?.imageUrl ?? null, curName, focusSlot, 'thumb-chip')}
            <span class="truncate" style="font-weight:600;" title="${esc(curName)}">${esc(curName)}</span>
          </div>
        </div>
      `
      }
    </div>

    <!-- 3. The 4 Core Stat Rows (Always Fixed, ±40% Scale) -->
    <div class="diff-table">
      <div class="diff-axis-row" aria-hidden="true">
        <span>Hauptwert</span>
        <div class="diff-axis-scale">
          <span>−40%</span>
          <span>Basis 0%</span>
          <span>+40%</span>
        </div>
        <span style="text-align:right;">Wert</span>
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
        isHoveringAny: isHovering,
      })}
      ${renderCoreStatRow({
        label: 'Präzision',
        pct: effectiveStats.spreadPct,
        previewPct: previewStats?.spreadPct,
        lowerIsBetter: true,
        isHoveringAny: isHovering,
      })}
    </div>

    <!-- 4. Reserved 1-Line Secondary Strip (Equip & Sway — Quiet unless changed, Zero Layout Shift) -->
    <div class="inspector-secondary-strip ${secondaryChanged ? 'is-active' : ''}">
      <span class="label-caps" style="font-size:9px;flex-shrink:0;">Nebenwerte</span>
      <div class="font-mono" style="display:flex;align-items:center;gap:10px;font-size:11px;">
        <span>
          Equip
          ${
            Math.abs(equipDeltaGood) >= 0.1
              ? `<span class="badge badge-mono ${equipDeltaGood > 0 ? 'badge-emerald' : 'badge-rose'}" style="font-size:10px;padding:0 5px;margin-left:3px;">${equipDeltaGood > 0 ? '▲' : '▼'} ${fmtAbsDelta(equipDeltaGood)}%</span>`
              : `<span class="faint">${esc(formatPct(shown.equipSpeedPct))}</span>`
          }
        </span>
        <span class="faint">·</span>
        <span>
          Sway
          ${
            Math.abs(swayDeltaGood) >= 0.1
              ? `<span class="badge badge-mono ${swayDeltaGood > 0 ? 'badge-emerald' : 'badge-rose'}" style="font-size:10px;padding:0 5px;margin-left:3px;">${swayDeltaGood > 0 ? '▲' : '▼'} ${fmtAbsDelta(swayDeltaGood)}%</span>`
              : `<span class="faint">${esc(formatPct(shown.swayPct))}</span>`
          }
        </span>
      </div>
    </div>

    <!-- 5. Fixed-Height Trade-off Summary Bar -->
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
                idleParts.length > 0
                  ? esc(idleParts.join(' · '))
                  : 'Werkstandard — wähle oben ein Preset oder klicke links Aufsätze'
              }</span>
            </div>
          `
      }
    </div>

    <!-- 6. Contextual Live Praxis-Hinweise (Max 3 sharp points for THIS weapon + loadout) -->
    ${
      liveHints.length > 0
        ? `
      <div class="inspector-hints">
        ${liveHints
          .map((h) => {
            const ic = h.tone === 'warning' ? 'alert' : h.tone === 'tip' ? 'sparkles' : 'info';
            const cls =
              h.tone === 'warning' ? 'is-warn' : h.tone === 'tip' ? 'is-tip' : 'is-info';
            return `
              <div class="inspector-hint-item ${cls}">
                <span class="inspector-hint-icon">${icon(ic, 12)}</span>
                <span>${esc(h.text)}</span>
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
          <div style="min-width:0;flex:1;padding-right:${isModded && key !== 'magazine' ? '18px' : '0'};">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
              <span class="label-caps ${isActive ? 'text-amber' : 'faint'}" style="font-size:9px;">${esc(title)}</span>
              <span class="font-mono faint" style="font-size:9px;">${compatCount > 0 ? compatCount : '—'}</span>
            </div>
            <div class="truncate" style="font-size:12px;font-weight:700;color:${isModded ? 'var(--text-primary)' : 'var(--text-muted)'};margin-top:1px;">
              ${esc(equipped ? equipped.name : emptyLabel)}
            </div>
          </div>
        </button>
        ${
          isModded && key !== 'magazine'
            ? `<button type="button" class="wb-slot-clear" data-action="builder-select-slot" data-slot="${key}" data-att-id="__null__" title="${esc(title)} entfernen" aria-label="${esc(title)} entfernen">${icon('x', 11)}</button>`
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
      const isSelected = (activeEquipped?.idLower ?? null) === (att?.idLower ?? null);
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
          class="gunsmith-tile ${isSelected ? 'is-selected' : ''} ${isMetaPick && !isSelected ? 'is-meta-pick' : ''}"
          data-action="builder-select-slot"
          data-slot="${resolvedActiveSlot}"
          data-att-id="${esc(att?.idLower ?? '__null__')}"
          data-hover-slot="${resolvedActiveSlot}"
          data-hover-att="${esc(att?.idLower ?? '__null__')}"
        >
          <div style="display:flex;align-items:flex-start;gap:11px;min-width:0;">
            ${renderThumb(att?.imageUrl ?? null, title, resolvedActiveSlot, 'thumb-md')}
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:5px;">
                <span class="font-display" style="font-size:13px;font-weight:700;line-height:1.25;color:var(--text-primary);">
                  ${esc(title)}
                </span>
                <div style="display:inline-flex;align-items:center;gap:4px;flex-shrink:0;">
                  ${
                    isMetaPick
                      ? `<span class="badge badge-amber" style="font-size:9px;padding:1px 5px;" title="Season-3 Community-Empfehlung für ${esc(weapon.name)}">${icon('star', 9)} Meta</span>`
                      : ''
                  }
                  ${
                    isSelected
                      ? `<span class="badge badge-emerald" style="font-size:9px;padding:1px 5px;">${icon('check', 10)} Aktiv</span>`
                      : ''
                  }
                </div>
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
      <!-- 1. Unified Weapon Header + Preset Bar -->
      <div class="card wb-header-card">
        <div class="wb-header-top">
          <div style="display:flex;align-items:flex-start;gap:14px;min-width:0;flex:1;">
            <button type="button" class="btn btn-secondary btn-sm wb-back-btn" data-action="go-arsenal" title="Zurück zur Waffenübersicht">
              ${icon('arrowLeft', 14)}
              <span>Arsenal</span>
            </button>

            ${renderThumb(weapon.imageUrl, weapon.name, 'weapon', 'thumb-weapon-lg')}

            <div style="min-width:0;flex:1;">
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

          <div class="weapon-banner-actions">
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              data-action="toggle-compare-weapon"
              data-weapon-id="${esc(weapon.idLower)}"
            >
              ${isCompared ? icon('check', 13) : icon('scale', 13)}
              <span>${isCompared ? 'Im Vergleich' : '+ Vergleichen'}</span>
            </button>

            ${
              !weapon.unableToEquipAttachments
                ? `
              <button type="button" class="btn btn-sm ${justSavedBuild ? 'btn-emerald' : 'btn-primary'}" data-action="save-current-build">
                ${icon(justSavedBuild ? 'check' : 'bookmark', 13)}
                <span>${justSavedBuild ? 'Gemerkt!' : 'Build merken'}</span>
              </button>
            `
                : ''
            }
          </div>
        </div>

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
          <div class="stack-sm" style="min-width:0;">
            <div class="wb-slot-tabs">${slotTabsHtml}</div>

            <div class="gunsmith-panel">
              <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="text-amber">${icon('wrench', 15)}</span>
                  <h2 class="sub-heading">${esc(activeSlotMeta.title)}</h2>
                  <span class="badge badge-neutral badge-mono">${weapon.compatibleSlots[resolvedActiveSlot].length}</span>
                </div>

                <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;flex:1;justify-content:flex-end;">
                  <div class="search-box" style="width:100%;max-width:210px;">
                    <span class="search-icon">${icon('search', 13)}</span>
                    <input
                      type="text"
                      id="builder-slot-search"
                      class="search-input"
                      style="padding:6px 10px 6px 30px;font-size:12px;"
                      placeholder="${esc(activeSlotMeta.title)} filtern…"
                      value="${esc(builderSlotSearch)}"
                      data-input="builder-slot-search"
                    />
                  </div>

                  <div class="segmented-mini" role="group" aria-label="Kachel-Anzeige">
                    <button type="button" class="segmented-mini-btn ${builderTileMode === 'diff' ? 'is-active' : ''}" data-action="builder-tile-mode" data-mode="diff">Diff</button>
                    <button type="button" class="segmented-mini-btn ${builderTileMode === 'raw' ? 'is-active' : ''}" data-action="builder-tile-mode" data-mode="raw">Roh</button>
                  </div>
                </div>
              </div>

              <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding-bottom:10px;border-bottom:1px solid var(--border-subtle);">
                <div class="pill-group">
                  ${
                    subFilters.length > 0
                      ? subFilters
                          .map(
                            (f) => `
                          <button type="button" class="pill-btn ${builderSlotSubFilter === f.id ? 'is-active' : ''}" style="padding:4px 9px;font-size:11px;" data-action="builder-slot-subfilter" data-subfilter="${f.id}">
                            ${esc(f.label)}
                          </button>
                        `
                          )
                          .join('')
                      : `<span class="muted" style="font-size:11px;">Alle kompatiblen Magazine</span>`
                  }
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

              ${
                sortedOptions.length > 0
                  ? `<div class="gunsmith-tiles-grid" data-hover-clear-slot="${resolvedActiveSlot}">${tilesHtml}</div>`
                  : `<div class="empty-box muted" style="padding:24px;font-size:12px;">Keine passenden Aufsätze für diesen Filter gefunden.</div>`
              }
            </div>
          </div>

          <!-- Right: Fixed-Height Sticky Stat & Risk Inspector -->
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
    </section>
  `;
}
