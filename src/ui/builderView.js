import {
  AUTO_BUILD_PRESETS,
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

export function renderStickyStatsInner({ weapon, effectiveStats, previewStats, hoveredOption, hasAnyEquippedMod }) {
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
            ? `<span class="badge badge-amber" style="max-width:260px;">${icon('eye', 13)} <span class="truncate">${esc(hoveredOption.attachment?.name ?? 'Basis / Kein Mod')}</span></span>`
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
    openDropdownId,
  } = state;

  if (!weapon || !optimization || !effectiveLoadout || !effectiveStats) return '';

  const presetIcon = (id) => {
    if (id === 'best_overall') return 'trophy';
    if (id === 'laser') return 'target';
    if (id === 'run_and_gun') return 'zap';
    return 'volumeX';
  };

  const slotCardsHtml = SLOT_CARDS.map(({ key, title, emptyLabel }) => {
    const active = effectiveLoadout[key];
    const ranked = optimization.rankedOptions[key] ?? [];
    const compatCount = weapon.compatibleSlots[key].length;
    const isDefaultMag = active !== null && key === 'magazine' && weapon.defaultMagazineId === active.idLower;
    const isEquipped = active !== null && !isDefaultMag;
    const badges = isEquipped ? getAttachmentBadges(active, weapon) : [];
    const ddId = `builder-slot-${key}`;
    const isOpen = openDropdownId === ddId;

    const sorted = [...ranked].sort((a, b) => {
      const aNull = a.attachment === null;
      const bNull = b.attachment === null;
      if (aNull !== bNull) return aNull ? -1 : 1;
      const aDef = key === 'magazine' && a.attachment?.idLower === weapon.defaultMagazineId;
      const bDef = key === 'magazine' && b.attachment?.idLower === weapon.defaultMagazineId;
      if (aDef !== bDef) return aDef ? -1 : 1;
      const aLvl = a.attachment?.unlock?.level ?? 0;
      const bLvl = b.attachment?.unlock?.level ?? 0;
      if (aLvl !== bLvl) return aLvl - bLvl;
      return (a.attachment?.name ?? '').localeCompare(b.attachment?.name ?? '', 'de');
    });

    const optPrice = (att) => {
      if (!att) return '$0';
      if (key === 'magazine' && weapon.defaultMagazineId === att.idLower) return 'Inkl.';
      return formatPrice(att.price, att.unlockCost);
    };

    return `
      <article class="card stack-md ${isEquipped ? 'is-accent-amber' : ''}" style="justify-content:space-between;">
        <div class="stack-sm">
          <div style="display:flex;align-items:flex-start;gap:14px;">
            ${renderThumb(active?.imageUrl ?? null, active ? active.name : emptyLabel, key, 'thumb-slot')}
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;">
                <span class="text-amber" style="font-weight:700;">${esc(title)}</span>
                <span class="muted truncate">${compatCount > 0 ? `${compatCount} Aufsätze` : 'Nicht verfügbar'}</span>
              </div>
              <h3 class="font-display" style="margin:4px 0 0;font-size:16px;font-weight:700;color:${isEquipped ? 'var(--text-primary)' : 'var(--text-muted)'};">
                ${esc(active ? active.name : emptyLabel)}
              </h3>
              <div class="weapon-meta-line" style="margin-top:4px;font-size:11px;">
                <span class="font-mono" style="color:var(--text-secondary);">
                  ${esc(active ? (isDefaultMag ? 'Inklusive ($0)' : formatPrice(active.price, active.unlockCost)) : '$0')}
                </span>
                <span>·</span>
                <span class="font-mono">${esc(active ? formatWeight(active.weight) : '0,00 kg')}</span>
                ${
                  active?.unlock
                    ? `<span>·</span><span class="text-amber">${esc(active.unlock.role)} Lvl ${active.unlock.level}</span>`
                    : ''
                }
              </div>
            </div>
          </div>

          ${
            badges.length > 0
              ? `
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${badges
                .map(
                  (b) =>
                    `<span class="badge badge-mono ${b.sentiment === 'positive' ? 'badge-emerald' : b.sentiment === 'negative' ? 'badge-rose' : 'badge-neutral'}" style="font-size:11px;">${esc(b.label)}</span>`
                )
                .join('')}
            </div>
          `
              : ''
          }
        </div>

        <div class="divider-top">
          <div class="muted" style="font-size:11px;margin-bottom:6px;">Aufsatz auswählen (nach Freischalt-Level)</div>
          <div class="dropdown-wrap">
            <button type="button" class="dropdown-trigger" ${compatCount === 0 ? 'disabled' : ''} data-action="toggle-dropdown" data-dropdown="${ddId}">
              <span class="truncate">${esc(active ? active.name : emptyLabel)}</span>
              ${icon('chevronDown', 15)}
            </button>
            ${
              isOpen
                ? `
              <div class="dropdown-menu" data-hover-clear-slot="${key}">
                <div class="dropdown-list">
                  ${sorted
                    .map((opt) => {
                      const att = opt.attachment;
                      const isSel = (active?.idLower ?? null) === (att?.idLower ?? null);
                      return `
                        <button type="button"
                          class="dropdown-option ${isSel ? 'is-selected' : ''}"
                          data-action="builder-select-slot"
                          data-slot="${key}"
                          data-att-id="${esc(att?.idLower ?? '__null__')}"
                          data-hover-slot="${key}"
                          data-hover-att="${esc(att?.idLower ?? '__null__')}"
                        >
                          ${renderThumb(att?.imageUrl ?? null, att?.name ?? emptyLabel, key, 'thumb-sm')}
                          <div style="min-width:0;flex:1;">
                            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                              <span class="truncate" style="font-size:12px;font-weight:600;">${esc(att ? att.name : emptyLabel)}</span>
                              <span class="font-mono muted" style="font-size:10px;flex-shrink:0;">${esc(optPrice(att))}</span>
                            </div>
                            ${att?.unlock ? `<div class="text-amber" style="font-size:10px;">${esc(att.unlock.role)} Lvl ${att.unlock.level}</div>` : ''}
                            <div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;">
                              ${opt.badges
                                .slice(0, 4)
                                .map(
                                  (b) =>
                                    `<span class="badge badge-mono ${b.sentiment === 'positive' ? 'badge-emerald' : b.sentiment === 'negative' ? 'badge-rose' : 'badge-neutral'}" style="font-size:10px;padding:1px 5px;">${esc(b.label)}</span>`
                                )
                                .join('')}
                            </div>
                          </div>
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
        </div>
      </article>
    `;
  }).join('');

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

        <!-- 4 Slot Cards -->
        <div class="grid-2">${slotCardsHtml}</div>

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
