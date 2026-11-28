import {
  getWeaponMetaGuide,
  resolveCommunityMetaLoadout,
  SEASON_3_MECHANICS,
  SLOT_META_GUIDE_ROWS,
} from '../data/metaGuide.js';
import { diagnoseWeapon } from '../engine/diagnosis.js';
import {
  calculateLoadoutStats,
  formatMoa,
  formatPct,
  formatPrice,
  formatWeight,
} from '../engine/stats.js';
import { esc, icon, renderThumb } from './svg.js';

const SLOT_TABS = [
  { key: 'underbarrel', label: 'Unterlauf (Griffe / Bipods)' },
  { key: 'muzzle', label: 'Mündung (Brakes / Suppressor)' },
  { key: 'sight', label: 'Optik' },
  { key: 'magazine', label: 'Magazin' },
];

const SLOT_LABELS = {
  sight: 'Optik',
  muzzle: 'Mündung',
  underbarrel: 'Unterlauf',
  magazine: 'Magazin',
};

function tierBadgeClass(tone) {
  switch (tone) {
    case 's':
      return 'badge-amber';
    case 'a':
      return 'badge-emerald';
    case 'contested':
      return 'badge-orange';
    case 'b':
      return 'badge-sky';
    default:
      return 'badge-neutral';
  }
}

function fitBadgeClass(verdict) {
  switch (verdict) {
    case 'ideal':
      return 'badge-emerald';
    case 'balanced':
      return 'badge-sky';
    case 'risky':
      return 'badge-rose';
    default:
      return 'badge-neutral';
  }
}

export function renderAnalysisView(state) {
  const {
    dataset,
    activeWeapon: weapon,
    analysisSlot,
    analysisFilter,
    analysisRulesExpanded,
  } = state;

  if (!weapon || !dataset) return '';

  const diagnosis = diagnoseWeapon(weapon, dataset.weapons);
  const meta = getWeaponMetaGuide(weapon);
  const communityLoadout = meta ? resolveCommunityMetaLoadout(weapon, meta) : null;
  const communityStats = communityLoadout ? calculateLoadoutStats(weapon, communityLoadout) : null;
  const hasCommunityParts = Boolean(
    communityLoadout &&
      (communityLoadout.sight ||
        communityLoadout.muzzle ||
        communityLoadout.underbarrel ||
        communityLoadout.magazine)
  );

  const allSlotItems = diagnosis.slotEvaluations[analysisSlot] ?? [];
  const filteredSlotItems =
    analysisFilter === 'recommended'
      ? allSlotItems.filter((e) => e.verdict === 'ideal' || e.verdict === 'balanced')
      : analysisFilter === 'favorites'
        ? allSlotItems.filter((e) => e.isCommunityFavorite)
        : allSlotItems;

  const hasAnyEstimatedData =
    weapon.adsTimeEstimated ||
    weapon.rpmEstimated ||
    weapon.recoilEstimated ||
    weapon.accuracyEstimated;

  return `
    <section class="stack-lg">
      <!-- Top Weapon Header -->
      <div class="card">
        <div class="weapon-banner">
          <button type="button" class="weapon-banner-trigger" data-action="open-weapon-picker">
            ${renderThumb(weapon.imageUrl, weapon.name, 'weapon', 'thumb-weapon-lg')}
            <div style="min-width:0;" class="stack-sm">
              <div class="weapon-meta-line">
                <span class="text-amber" style="font-weight:700;">${esc(weapon.category)}</span>
                <span>·</span>
                <span class="font-mono">${esc(weapon.calibers.join(' / ') || '—')}</span>
                <span>·</span>
                <span class="font-mono">${weapon.damage} DMG</span>
                <span>·</span>
                <span class="font-mono">${weapon.rpmEstimated ? '~' : ''}${Math.round(weapon.rpm)} RPM</span>
                <span>·</span>
                <span class="font-mono">${esc(formatMoa(weapon.accuracyMoa))}</span>
                <span>·</span>
                <span class="font-mono">${esc(formatWeight(weapon.weight))}</span>
              </div>
              <div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;">
                <h1 class="weapon-banner-name">${esc(weapon.name)}</h1>
                ${meta ? `<span class="badge ${tierBadgeClass(meta.tierTone)}">${esc(meta.tierBadge)}</span>` : ''}
              </div>
              <div class="muted" style="font-size:12px;">
                Deterministische Schwächen-Diagnose aus Live-Daten + Season-3 Praxis- &amp; Aufsatz-Entscheider (ohne KI).
              </div>
            </div>
          </button>

          <div class="weapon-banner-actions">
            <button type="button" class="btn btn-secondary" data-action="open-weapon-picker">
              ${icon('sliders', 14)}
              <span>Waffe wechseln</span>
            </button>
            <button type="button" class="btn btn-primary" data-action="open-in-builder" data-weapon-id="${esc(weapon.idLower)}">
              <span>Im Builder öffnen</span>
              ${icon('arrowRight', 14)}
            </button>
          </div>
        </div>
      </div>

      <!-- BAUSTEIN 1 & 2: Two-column Diagnosis + Season-3 Community Check -->
      <div class="grid-analysis-top">
        <!-- BAUSTEIN 1: Deterministic Weapon Diagnosis -->
        <div class="card stack-md" style="justify-content:space-between;">
          <div class="stack-md">
            <div style="display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:10px;">
              <div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="text-amber">${icon('activity', 16)}</span>
                  <h2 class="sub-heading">1. Waffen-Diagnose &amp; Klassen-Benchmark</h2>
                </div>
                <p class="muted" style="margin:4px 0 0;font-size:12px;">
                  Vergleich von <strong style="color:var(--text-primary);">${esc(weapon.name)}</strong> gegen alle ${diagnosis.classCount} Waffen der Klasse <strong style="color:var(--text-primary);">${esc(weapon.category)}</strong> (Live-Spieldaten).
                </p>
              </div>
              <span class="badge badge-neutral badge-mono">100 % deterministisch</span>
            </div>

            <div class="card-inset stack-sm">
              <div class="font-display" style="font-size:14px;font-weight:700;">${esc(diagnosis.summaryHeadline)}</div>
              <p class="muted" style="margin:0;font-size:12px;line-height:1.55;">${esc(diagnosis.summaryText)}</p>
              <div style="display:flex;flex-wrap:wrap;gap:6px;padding-top:2px;">
                ${diagnosis.weaknesses
                  .map(
                    (w) =>
                      `<span class="badge badge-rose">${icon('trendDown', 12)} <span>Schwäche: ${esc(w.label)}</span></span>`
                  )
                  .join('')}
                ${diagnosis.strengths
                  .map(
                    (s) =>
                      `<span class="badge badge-emerald">${icon('trendUp', 12)} <span>Stärke: ${esc(s.label)}</span></span>`
                  )
                  .join('')}
              </div>
            </div>

            <div class="stack-sm" style="gap:12px;">
              ${diagnosis.axes
                .map((axis) => {
                  const fillClass =
                    axis.status === 'strength'
                      ? 'fill-emerald'
                      : axis.status === 'weakness'
                        ? 'fill-rose'
                        : 'fill-amber';
                  const badgeClass =
                    axis.status === 'strength'
                      ? 'badge-emerald'
                      : axis.status === 'weakness'
                        ? 'badge-rose'
                        : 'badge-neutral';
                  const vsRounded = Math.round(axis.vsClassPct);
                  const vsClass =
                    vsRounded >= 8 ? 'text-emerald' : vsRounded <= -8 ? 'text-rose' : 'muted';
                  return `
                    <div class="stat-row">
                      <div class="stat-row-head">
                        <div style="display:flex;align-items:center;gap:8px;">
                          <span style="font-weight:600;">${esc(axis.label)}</span>
                          <span class="badge ${badgeClass}" style="font-size:10px;padding:1px 6px;">
                            ${axis.status === 'strength' ? 'Stärke' : axis.status === 'weakness' ? 'Schwäche' : 'Schnitt'}
                          </span>
                        </div>
                        <div style="display:flex;align-items:center;gap:8px;font-size:11px;" class="font-mono">
                          <strong>${esc(axis.weaponValueLabel)}</strong>
                          <span class="faint">(${esc(axis.classAvgLabel)})</span>
                          <span class="${vsClass}">${vsRounded > 0 ? `+${vsRounded}%` : `${vsRounded}%`}</span>
                        </div>
                      </div>
                      <div class="stat-track">
                        <div class="stat-fill ${fillClass}" style="width:${Math.max(8, axis.classScore)}%"></div>
                      </div>
                      ${axis.note ? `<div class="faint" style="font-size:10px;">${esc(axis.note)}</div>` : ''}
                    </div>
                  `;
                })
                .join('')}
            </div>

            ${
              hasAnyEstimatedData
                ? `
              <div class="callout" style="font-size:11px;">
                <span style="color:var(--sky);flex-shrink:0;margin-top:1px;">${icon('info', 14)}</span>
                <span>Werte mit <code class="font-mono">~</code> fehlen aktuell in der Live-API (<code class="font-mono">weapons.json</code>) und nutzen transparente Klassen-Referenzen. Sobald die API gepatcht wird, werden sie automatisch ersetzt.</span>
              </div>
            `
                : ''
            }
          </div>

          ${
            !weapon.unableToEquipAttachments
              ? `
            <div class="card is-accent-emerald stack-sm" style="padding:15px;">
              <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="text-emerald">${icon('target', 16)}</span>
                  <h3 class="sub-heading" style="color:var(--emerald-soft);font-size:14px;">Berechneter „Schwächen-Ausgleich“-Build</h3>
                </div>
                <span class="font-mono text-emerald" style="font-size:11px;">
                  Vert ${esc(formatPct(diagnosis.counterBuild.stats.verticalRecoilPct))} · Horiz ${esc(formatPct(diagnosis.counterBuild.stats.horizontalRecoilPct))} · ADS ${esc(formatPct(diagnosis.counterBuild.stats.adsTimePct))}
                </span>
              </div>

              <div class="grid-2" style="gap:8px;">
                ${['sight', 'muzzle', 'underbarrel', 'magazine']
                  .map((slot) => {
                    const att = diagnosis.counterBuild.optimalLoadout[slot];
                    return `
                      <div class="card-inset" style="padding:10px 11px;display:flex;align-items:flex-start;gap:10px;">
                        ${renderThumb(att?.imageUrl ?? null, att ? att.name : 'Werkstandard', slot, 'thumb-sm')}
                        <div style="min-width:0;flex:1;">
                          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                            <span class="label-caps text-amber">${SLOT_LABELS[slot]}</span>
                            <span class="font-mono muted" style="font-size:10px;">${esc(att ? formatPrice(att.price, att.unlockCost) : '$0')}</span>
                          </div>
                          <div class="truncate" style="font-size:12px;font-weight:700;margin-top:2px;">${esc(att ? att.name : 'Werkstandard')}</div>
                          <div class="muted" style="font-size:11px;line-height:1.35;margin-top:3px;">${esc(diagnosis.slotReasons[slot])}</div>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>

              <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding-top:4px;">
                <span class="font-mono muted" style="font-size:11px;">
                  Mod-Kosten: $${diagnosis.counterBuild.stats.attachmentsPrice.toLocaleString('de-DE')} · Gesamtgewicht: ${esc(formatWeight(diagnosis.counterBuild.stats.totalWeight))}
                </span>
                <button type="button" class="btn btn-emerald" data-action="apply-counter-build" data-weapon-id="${esc(weapon.idLower)}">
                  ${icon('sparkles', 14)}
                  <span>Ausgleichs-Build im Builder laden</span>
                </button>
              </div>
            </div>
          `
              : ''
          }
        </div>

        <!-- BAUSTEIN 2: Season-3 Community & Praxis Check -->
        <div class="card stack-md" style="justify-content:space-between;">
          ${
            meta
              ? `
            <div class="stack-md">
              <div style="display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:10px;">
                <div>
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span class="text-amber">${icon('book', 16)}</span>
                    <h2 class="sub-heading">2. Season-3 Community- &amp; Praxis-Check</h2>
                  </div>
                  <p class="muted" style="margin:4px 0 0;font-size:12px;">
                    Auswertung von r/WarDogs, Community-Tests &amp; Creator-Guides (Season 3).
                  </p>
                </div>
                <span class="badge ${tierBadgeClass(meta.tierTone)}">${esc(meta.tierBadge)}</span>
              </div>

              <div class="callout callout-amber" style="flex-direction:column;gap:4px;">
                <div class="label-caps text-amber">${esc(meta.roleLabel)}</div>
                <div style="color:var(--text-primary);">${esc(meta.verdict)}</div>
              </div>

              <div class="stack-sm">
                <div class="label-caps">Praxis-Erkenntnisse &amp; Spielweise</div>
                <ul class="list-clean">
                  ${meta.highlights
                    .map(
                      (h) =>
                        `<li><span class="text-emerald" style="flex-shrink:0;margin-top:2px;">${icon('checkCircle', 14)}</span><span>${esc(h)}</span></li>`
                    )
                    .join('')}
                </ul>
              </div>

              ${
                meta.caution
                  ? `
                <div class="callout callout-rose">
                  <span class="text-rose" style="flex-shrink:0;margin-top:2px;">${icon('alert', 15)}</span>
                  <span>${esc(meta.caution)}</span>
                </div>
              `
                  : ''
              }

              <div class="card-inset" style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;">
                <div>
                  <div class="label-caps">Empfohlene Munition</div>
                  <div class="muted" style="font-size:12px;margin-top:4px;line-height:1.45;">${esc(meta.ammo.note)}</div>
                </div>
                <span class="badge badge-amber badge-mono" style="font-size:12px;padding:4px 10px;flex-shrink:0;">${esc(meta.ammo.primary)}</span>
              </div>
            </div>

            <div class="card-inset stack-sm" style="border-color:var(--border-amber);">
              <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
                <h3 class="sub-heading" style="color:var(--amber-soft);font-size:14px;">Community-Meta-Empfehlung (Reddit / Guides)</h3>
                ${
                  communityStats && hasCommunityParts
                    ? `<span class="font-mono muted" style="font-size:11px;">Vert ${esc(formatPct(communityStats.verticalRecoilPct))} · Horiz ${esc(formatPct(communityStats.horizontalRecoilPct))} · ADS ${esc(formatPct(communityStats.adsTimePct))}</span>`
                    : ''
                }
              </div>

              <div class="grid-2" style="gap:8px;">
                ${['sight', 'muzzle', 'underbarrel', 'magazine']
                  .map((slot) => {
                    const matchedAtt = communityLoadout?.[slot] ?? null;
                    return `
                  <div style="border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-surface);padding:9px 10px;display:flex;align-items:center;gap:10px;">
                    ${renderThumb(matchedAtt?.imageUrl ?? null, matchedAtt?.name ?? meta.recommendedSummary[slot], slot, 'thumb-sm')}
                    <div style="min-width:0;flex:1;">
                      <div class="label-caps">${SLOT_LABELS[slot]}</div>
                      <div style="font-size:12px;font-weight:600;margin-top:2px;color:var(--text-primary);line-height:1.3;">${esc(meta.recommendedSummary[slot])}</div>
                    </div>
                  </div>
                `;
                  })
                  .join('')}
              </div>

              ${
                !weapon.unableToEquipAttachments && hasCommunityParts
                  ? `
                <div style="display:flex;justify-content:flex-end;padding-top:4px;">
                  <button type="button" class="btn btn-primary" data-action="apply-community-build" data-weapon-id="${esc(weapon.idLower)}">
                    <span>Community-Build im Builder öffnen</span>
                    ${icon('arrowRight', 14)}
                  </button>
                </div>
              `
                  : ''
              }
            </div>
          `
              : `
            <div class="stack-md">
              <div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="text-amber">${icon('book', 16)}</span>
                  <h2 class="sub-heading">2. Praxis-Einordnung (${esc(weapon.category)})</h2>
                </div>
                <p class="muted" style="margin:6px 0 0;font-size:12px;line-height:1.55;">
                  Der hinterlegte Season-3-PDF-Guide deckt Sturmgewehre (AR), SMGs und DMRs im Detail ab. Für <strong style="color:var(--text-primary);">${esc(weapon.name)}</strong> (${esc(weapon.category)}) arbeitet die komplette deterministische Schwächen-Diagnose &amp; Aufsatz-Fit-Matrix auf Basis der Live-Spieldaten.
                </p>
              </div>

              <div class="grid-2" style="gap:10px;">
                <div class="card-inset"><div class="label-caps">Feuermodi</div><div class="font-mono" style="font-size:12px;margin-top:4px;">${esc(weapon.fireModes.join(' / '))}</div></div>
                <div class="card-inset"><div class="label-caps">Eff. Reichweite</div><div class="font-mono" style="font-size:12px;margin-top:4px;">${Math.round(weapon.effectiveRange)} m (${Math.round(weapon.muzzleVelocity)} m/s)</div></div>
                <div class="card-inset"><div class="label-caps">Zufallsstreuung</div><div class="font-mono" style="font-size:12px;margin-top:4px;">${weapon.randomDeviation !== null ? weapon.randomDeviation : '—'}</div></div>
                <div class="card-inset"><div class="label-caps">Schadensabfall</div><div class="font-mono" style="font-size:12px;margin-top:4px;">${weapon.damageFalloff.length >= 2 ? `100 % bis ${weapon.damageFalloff[1].distance} m` : 'Keine Kurve'}</div></div>
              </div>
            </div>

            <div class="card-inset stack-sm">
              <div class="label-caps text-amber">Taktischer Klassen-Hinweis</div>
              <p class="muted" style="margin:0;font-size:12px;line-height:1.55;">
                ${
                  weapon.category === 'LMG'
                    ? 'LMGs profitieren extrem von Bipods (im Liegen fast kein Rückstoß) und 1.5x–2.5x Optiken ohne Screen Shake.'
                    : weapon.category === 'Sniper'
                      ? 'Scharfschützengewehre setzen auf maximale Präzision (MOA), geringen Sway und 6x–10x Optiken; ADS-Malus ist zweitrangig.'
                      : weapon.category === 'Shotgun'
                        ? 'Schrotflinten dominieren unter 25 m – achte auf 12g Slug (105 DMG) vs. 7mm Buckshot (25 DMG pro Schrotkugel).'
                        : 'Sekundärwaffen profitieren vor allem von geringem Gewicht, schneller ADS-Zeit und verlässlicher 1.2x- oder offener Visierung.'
                }
              </p>
            </div>
          `
          }
        </div>
      </div>

      <!-- BAUSTEIN 3: Attachment Trade-off & Weapon-Fit Decider -->
      <div class="card stack-md">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">
          <div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="text-amber">${icon('wrench', 16)}</span>
              <h2 class="sub-heading">3. Aufsatz-Entscheider: Vor- &amp; Nachteile speziell für ${esc(weapon.name)}</h2>
            </div>
            <p class="muted" style="margin:4px 0 0;font-size:12px;">
              Sortiert nach dem deterministischen <strong style="color:var(--text-primary);">Waffen-Fit</strong>: Aufsätze, die erkannte Schwächen von ${esc(weapon.name)} gezielt dämpfen, stehen oben – Konflikte mit bestehenden Schwächen werden klar markiert.
            </p>
          </div>

          <div class="pill-group">
            ${[
              { id: 'all', label: 'Alle' },
              { id: 'recommended', label: 'Nur Ideal & Kompromiss' },
              ...(meta ? [{ id: 'favorites', label: 'Community-Favoriten' }] : []),
            ]
              .map(
                (f) => `
              <button type="button" class="pill-btn ${analysisFilter === f.id ? 'is-active' : ''}" data-action="analysis-filter" data-filter="${f.id}">
                ${esc(f.label)}
              </button>
            `
              )
              .join('')}
          </div>
        </div>

        <div class="pill-group" style="padding-bottom:12px;border-bottom:1px solid var(--border-subtle);">
          ${SLOT_TABS.map((t) => {
            const count = diagnosis.slotEvaluations[t.key].length;
            return `
              <button type="button" class="pill-btn ${analysisSlot === t.key ? 'is-active' : ''}" data-action="analysis-slot" data-slot="${t.key}">
                <span>${esc(t.label)}</span>
                <span class="pill-count">${count}</span>
              </button>
            `;
          }).join('')}
        </div>

        ${
          filteredSlotItems.length === 0
            ? `
          <div class="empty-box muted" style="font-size:12px;">
            ${
              allSlotItems.length === 0
                ? `${esc(weapon.name)} besitzt für diesen Slot keine kompatiblen Aufsätze.`
                : 'Keine Aufsätze unter dem gewählten Filter – schalte oben auf „Alle“.'
            }
          </div>
        `
            : `
          <div class="stack-sm">
            ${filteredSlotItems
              .map((ev) => {
                const att = ev.attachment;
                const isDefMag = ev.slotKey === 'magazine' && weapon.defaultMagazineId === att.idLower;
                return `
                  <article class="fit-card ${ev.verdict === 'ideal' ? 'is-ideal' : ev.verdict === 'risky' ? 'is-risky' : ''}">
                    <div class="fit-card-grid">
                      <!-- Identity & Reason -->
                      <div style="display:flex;align-items:flex-start;gap:12px;min-width:0;">
                        ${renderThumb(att.imageUrl, att.name, ev.slotKey, 'thumb-sm')}
                        <div style="min-width:0;flex:1;" class="stack-sm">
                          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
                            <h3 class="font-display" style="margin:0;font-size:14px;font-weight:700;">${esc(att.name)}</h3>
                            <span class="badge ${fitBadgeClass(ev.verdict)}" style="font-size:10px;">${esc(ev.verdictLabel)}</span>
                            ${ev.isCommunityFavorite ? `<span class="badge badge-amber" style="font-size:10px;">Meta-Tipp</span>` : ''}
                          </div>
                          <div class="weapon-meta-line font-mono" style="font-size:11px;">
                            <span>${esc(isDefMag ? 'Inklusive ($0)' : formatPrice(att.price, att.unlockCost))}</span>
                            <span>·</span>
                            <span>${esc(formatWeight(att.weight))}</span>
                            ${att.zoom !== null ? `<span>·</span><span>${esc(att.zoomRangeLabel ?? `${att.zoom}x`)}</span>` : ''}
                            ${att.unlock ? `<span>·</span><span class="text-amber">${esc(att.unlock.role)} Lvl ${att.unlock.level}</span>` : ''}
                          </div>
                          <div style="font-size:12px;color:var(--text-secondary);line-height:1.4;">${esc(ev.reason)}</div>
                        </div>
                      </div>

                      <!-- Pros -->
                      <div class="stack-sm" style="gap:5px;">
                        <div class="label-caps text-emerald">Vorteile (Pro)</div>
                        ${
                          ev.pros.length > 0
                            ? `<div style="display:flex;flex-wrap:wrap;gap:5px;">${ev.pros.map((p) => `<span class="badge badge-emerald badge-mono" style="font-size:11px;">${esc(p)}</span>`).join('')}</div>`
                            : `<span class="faint" style="font-size:12px;">—</span>`
                        }
                      </div>

                      <!-- Cons -->
                      <div class="stack-sm" style="gap:5px;">
                        <div class="label-caps text-rose">Nachteile (Contra)</div>
                        ${
                          ev.cons.length > 0
                            ? `<div style="display:flex;flex-wrap:wrap;gap:5px;">${ev.cons.map((c) => `<span class="badge badge-rose badge-mono" style="font-size:11px;">${esc(c)}</span>`).join('')}</div>`
                            : `<span class="faint" style="font-size:12px;">Keine direkten Stat-Mali</span>`
                        }
                      </div>

                      <!-- Action -->
                      <div style="display:flex;justify-content:flex-end;">
                        <button type="button" class="btn btn-secondary btn-sm" data-action="equip-single-in-builder" data-weapon-id="${esc(weapon.idLower)}" data-slot="${ev.slotKey}" data-att-id="${esc(att.idLower)}">
                          Im Builder ausrüsten
                        </button>
                      </div>
                    </div>

                    ${
                      ev.praxisHints.length > 0
                        ? `
                      <div class="fit-hints">
                        ${ev.praxisHints
                          .map(
                            (h) => `
                          <span class="hint-chip ${h.tone === 'warning' ? 'is-warning' : h.tone === 'meta' ? 'is-meta' : ''}">
                            ${icon(h.tone === 'warning' ? 'alert' : 'info', 13)}
                            <span>${esc(h.text)}</span>
                          </span>
                        `
                          )
                          .join('')}
                      </div>
                    `
                        : ''
                    }
                  </article>
                `;
              })
              .join('')}
          </div>
        `
        }
      </div>

      <!-- BAUSTEIN 4: Collapsible Season-3 Meta Rules & Slot Guide -->
      <div class="card" style="padding:0;overflow:hidden;">
        <button type="button" class="collapsible-head" data-action="toggle-meta-rules" aria-expanded="${analysisRulesExpanded}">
          <div style="display:flex;align-items:center;gap:12px;">
            <span class="text-amber">${icon('book', 18)}</span>
            <div>
              <h2 class="sub-heading">4. WARDOGS Meta-Regeln &amp; Slot-Spickzettel (Season 3)</h2>
              <div class="muted" style="font-size:12px;margin-top:2px;">
                Die 4 wichtigsten Attachment-Mechaniken (Shift-Stabilisierung, Screen Shake, Tracer-Falle, FMJ/AP/HP) &amp; komplette Slot-Übersicht.
              </div>
            </div>
          </div>
          <span class="muted">${icon(analysisRulesExpanded ? 'chevronUp' : 'chevronDown', 18)}</span>
        </button>

        ${
          analysisRulesExpanded
            ? `
          <div style="padding:20px;border-top:1px solid var(--border-subtle);" class="stack-lg">
            <div class="grid-2">
              ${SEASON_3_MECHANICS.map(
                (m) => `
                <div class="card-inset stack-sm">
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span class="badge badge-amber badge-mono">${m.number}</span>
                    <h3 class="sub-heading" style="font-size:14px;">${esc(m.title)}</h3>
                  </div>
                  <p class="muted" style="margin:0;font-size:12px;line-height:1.55;">${esc(m.summary)}</p>
                  <div style="border-radius:7px;background:var(--bg-surface);padding:7px 10px;font-size:11px;font-weight:600;color:var(--emerald-soft);">
                    Merksatz: ${esc(m.keyTakeaway)}
                  </div>
                </div>
              `
              ).join('')}
            </div>

            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Slot &amp; Rolle</th>
                    <th>Meta-Favoriten</th>
                    <th>Effekt &amp; Einsatzgebiet</th>
                    <th>Wichtiger Trade-off</th>
                  </tr>
                </thead>
                <tbody>
                  ${SLOT_META_GUIDE_ROWS.map((row) => {
                    const favNames = row.favorites.split(',').map((s) => s.trim()).filter(Boolean);
                    const slotHint = row.slot.toLowerCase().includes('optik')
                      ? 'sight'
                      : row.slot.toLowerCase().includes('griff')
                        ? 'underbarrel'
                        : 'muzzle';
                    const favChips = favNames
                      .map((label) => {
                        const clean = label
                          .toLowerCase()
                          .replace(/[–—]/g, '-')
                          .replace(/\([^)]*\)/g, '')
                          .trim();
                        const tokens = clean.split(/\s+/).filter((t) => t.length >= 2);
                        const match =
                          dataset.attachments.find((a) => {
                            const an = a.name.toLowerCase().replace(/[–—]/g, '-');
                            return (
                              a.slotKey === slotHint &&
                              (an.includes(clean) ||
                                (tokens.length >= 2 && tokens.every((t) => an.includes(t))))
                            );
                          }) ??
                          dataset.attachments.find((a) => {
                            const an = a.name.toLowerCase().replace(/[–—]/g, '-');
                            return a.slotKey === slotHint && tokens.length > 0 && an.includes(tokens[0]);
                          }) ??
                          null;
                        return `
                          <span class="inline-item-chip">
                            ${renderThumb(match?.imageUrl ?? null, label, slotHint, 'thumb-chip')}
                            <span>${esc(label)}</span>
                          </span>
                        `;
                      })
                      .join('');
                    return `
                    <tr>
                      <td style="font-weight:700;white-space:nowrap;" class="text-amber">${esc(row.slot)}</td>
                      <td><div style="display:flex;flex-wrap:wrap;gap:5px;">${favChips}</div></td>
                      <td class="muted" style="line-height:1.45;">${esc(row.effectAndUse)}</td>
                      <td style="color:var(--rose-soft);line-height:1.45;">${esc(row.tradeOff)}</td>
                    </tr>
                  `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `
            : ''
        }
      </div>
    </section>
  `;
}
