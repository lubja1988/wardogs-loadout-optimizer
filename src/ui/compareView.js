import { CATEGORY_ORDER } from '../data/loader.js';
import { getWeaponMetaGuide } from '../data/metaGuide.js';
import {
  ATTACHMENT_COMPARE_BASE_ADS,
  calculateAttachmentStats,
  formatMoa,
  formatPct,
  formatPrice,
  formatWeight,
} from '../engine/stats.js';
import { esc, icon, renderThumb } from './svg.js';

const SLOT_TABS = [
  { key: 'muzzle', label: 'Mündungen / Suppressor' },
  { key: 'underbarrel', label: 'Foregrips / Bipods' },
  { key: 'sight', label: 'Optiken' },
  { key: 'magazine', label: 'Magazine' },
];

function findBestIndices(values, lowerIsBetter) {
  const valid = values
    .map((v, idx) => ({ v, idx }))
    .filter((x) => x.v !== null && x.v !== undefined && !Number.isNaN(x.v));
  if (valid.length < 2) return new Set();
  const target = lowerIsBetter
    ? Math.min(...valid.map((x) => x.v))
    : Math.max(...valid.map((x) => x.v));
  if (valid.every((x) => Math.abs(x.v - target) < 1e-6)) return new Set();
  return new Set(valid.filter((x) => Math.abs(x.v - target) < 1e-6).map((x) => x.idx));
}

function renderCompareRow({ label, hint, values, formatted, lowerIsBetter = false, showBar = true }) {
  const best = findBestIndices(values, lowerIsBetter);
  const numeric = values.filter((v) => v !== null && v !== undefined && !Number.isNaN(v));
  const maxAbs = Math.max(...numeric.map((v) => Math.abs(v)), 0.001);

  return `
    <tr>
      <th scope="row">
        <div>${esc(label)}</div>
        ${hint ? `<div class="faint" style="font-size:10px;font-weight:400;margin-top:2px;">${esc(hint)}</div>` : ''}
      </th>
      ${values
        .map((val, idx) => {
          const isBest = best.has(idx);
          const pct = val !== null && val !== undefined ? Math.max(6, Math.min(100, (Math.abs(val) / maxAbs) * 100)) : 0;
          return `
            <td>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;" class="font-mono">
                <span class="${isBest ? 'text-emerald' : ''}" style="${isBest ? 'font-weight:700;' : ''}">${esc(formatted[idx])}</span>
                ${isBest ? `<span class="badge badge-emerald" style="font-size:10px;padding:1px 6px;">Bestwert</span>` : ''}
              </div>
              ${
                showBar && val !== null && val !== undefined
                  ? `<div class="stat-track" style="margin-top:6px;"><div class="stat-fill ${isBest ? 'fill-emerald' : 'fill-slate'}" style="width:${pct}%"></div></div>`
                  : ''
              }
            </td>
          `;
        })
        .join('')}
    </tr>
  `;
}

function countModSlots(w) {
  return (
    Number(w.compatibleSlots.sight.length > 0) +
    Number(w.compatibleSlots.muzzle.length > 0) +
    Number(w.compatibleSlots.underbarrel.length > 0) +
    Number(w.compatibleSlots.magazine.length > 1)
  );
}

export function renderCompareView(state) {
  const {
    dataset,
    compareSubTab,
    compareWeaponIds,
    compareAttSlot,
    compareAttIdsBySlot,
    savedBuilds,
    activeWeapon,
    effectiveStats,
    activePresetName,
    openDropdownId,
    dropdownSearch,
    dropdownCategory,
  } = state;

  const weapons = dataset.weapons;
  const attachments = dataset.attachments;

  const subTabsHtml = [
    { id: 'weapons', label: 'Waffen', ic: 'crosshair' },
    { id: 'attachments', label: 'Aufsätze', ic: 'wrench' },
    {
      id: 'builds',
      label: savedBuilds.length > 0 ? `Builds (${savedBuilds.length}/3)` : 'Builds',
      ic: 'layers',
    },
  ]
    .map(
      (t) => `
      <button type="button" class="nav-tab ${compareSubTab === t.id ? 'is-active' : ''}" data-action="compare-subtab" data-subtab="${t.id}">
        ${icon(t.ic, 14)}
        <span>${esc(t.label)}</span>
      </button>
    `
    )
    .join('');

  let bodyHtml = '';

  /* ---- WEAPONS ---- */
  if (compareSubTab === 'weapons') {
    const compared = compareWeaponIds
      .map((id) => weapons.find((w) => w.idLower === id))
      .filter(Boolean);

    const cardsHtml = compared
      .map((w, idx) => {
        const meta = getWeaponMetaGuide(w);
        const ddId = `cmp-wep-${idx}`;
        const isOpen = openDropdownId === ddId;
        const q = (isOpen ? dropdownSearch : '').trim().toLowerCase();
        const catFilter = isOpen ? dropdownCategory : 'Alle';
        const filtered = weapons.filter((opt) => {
          if (catFilter !== 'Alle' && opt.category !== catFilter) return false;
          if (!q) return true;
          return (
            opt.name.toLowerCase().includes(q) ||
            opt.category.toLowerCase().includes(q) ||
            opt.calibers.some((c) => c.toLowerCase().includes(q))
          );
        });

        return `
          <div class="card stack-sm">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <span class="label-caps text-amber">Waffe ${idx + 1} · ${esc(w.category)}</span>
              ${
                compared.length > 1
                  ? `<button type="button" class="btn btn-ghost btn-sm" style="padding:3px 6px;" data-action="compare-remove-weapon" data-index="${idx}" aria-label="Waffe entfernen">${icon('x', 13)}</button>`
                  : ''
              }
            </div>

            <div class="dropdown-wrap">
              <button type="button" class="dropdown-trigger" data-action="toggle-dropdown" data-dropdown="${ddId}">
                <span class="truncate" style="font-weight:600;">${esc(w.name)}</span>
                ${icon('chevronDown', 15)}
              </button>
              ${
                isOpen
                  ? `
                <div class="dropdown-menu">
                  <div style="padding:8px;border-bottom:1px solid var(--border-subtle);" class="stack-sm">
                    <div class="search-box">
                      <span class="search-icon">${icon('search', 14)}</span>
                      <input type="text" class="search-input" style="padding:6px 10px 6px 32px;font-size:12px;" placeholder="Waffe suchen…" value="${esc(dropdownSearch)}" data-input="dropdown-search" />
                    </div>
                    <div class="pill-group">
                      ${['Alle', ...CATEGORY_ORDER]
                        .map(
                          (c) => `
                        <button type="button" class="pill-btn ${catFilter === c ? 'is-active' : ''}" style="padding:3px 7px;font-size:10px;" data-action="dropdown-category" data-category="${c}">${c}</button>
                      `
                        )
                        .join('')}
                    </div>
                  </div>
                  <div class="dropdown-list">
                    ${
                      filtered.length > 0
                        ? filtered
                            .map(
                              (opt) => `
                          <button type="button" class="dropdown-option ${opt.idLower === w.idLower ? 'is-selected' : ''}" data-action="compare-set-weapon" data-index="${idx}" data-weapon-id="${esc(opt.idLower)}">
                            ${renderThumb(opt.imageUrl, opt.name, 'weapon', 'thumb-sm')}
                            <div style="min-width:0;flex:1;">
                              <div class="truncate" style="font-size:12px;font-weight:600;">${esc(opt.name)}</div>
                              <div class="truncate muted" style="font-size:10px;">${esc(opt.category)} · ${esc(opt.calibers[0] ?? '—')} · ${esc(formatPrice(opt.price, opt.unlockCost))}</div>
                            </div>
                          </button>
                        `
                            )
                            .join('')
                        : `<div class="muted" style="padding:14px;text-align:center;font-size:12px;">Keine Treffer</div>`
                    }
                  </div>
                </div>
              `
                  : ''
              }
            </div>

            <div style="display:flex;align-items:center;gap:12px;padding-top:4px;">
              ${renderThumb(w.imageUrl, w.name, 'weapon', 'thumb-weapon-md')}
              <div style="min-width:0;" class="stack-sm">
                <div class="font-mono" style="font-size:12px;">${esc(w.calibers.join(' / ') || '—')}</div>
                <div class="font-mono muted" style="font-size:11px;">${esc(formatPrice(w.price, w.unlockCost))}</div>
                ${meta ? `<span class="badge badge-amber" style="width:fit-content;font-size:10px;">${esc(meta.tierBadge)}</span>` : ''}
              </div>
            </div>

            <div style="display:flex;gap:8px;padding-top:4px;">
              <button type="button" class="btn btn-primary" style="flex:1;" data-action="open-in-builder" data-weapon-id="${esc(w.idLower)}">
                ${icon('sliders', 13)}
                <span>Modden</span>
              </button>
              <button type="button" class="btn btn-secondary" style="flex:1;" data-action="open-in-analysis" data-weapon-id="${esc(w.idLower)}">
                ${icon('activity', 13)}
                <span>Analyse</span>
              </button>
            </div>
          </div>
        `;
      })
      .join('');

    const addBtnHtml =
      compared.length < 3
        ? `
          <button type="button" class="empty-box" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:190px;color:var(--text-muted);" data-action="compare-add-weapon">
            ${icon('plus', 20)}
            <span style="font-size:12px;font-weight:600;">Weitere Waffe hinzufügen (${compared.length}/3)</span>
          </button>
        `
        : '';

    bodyHtml = `
      <div class="stack-md">
        <div class="grid-3">${cardsHtml}${addBtnHtml}</div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Kennzahl</th>
                ${compared
                  .map(
                    (w) => `
                  <th class="font-display" style="font-size:14px;color:var(--text-primary);">
                    <div style="display:flex;align-items:center;gap:8px;">
                      ${renderThumb(w.imageUrl, w.name, 'weapon', 'thumb-weapon-xs')}
                      <span>${esc(w.name)}</span>
                    </div>
                  </th>
                `
                  )
                  .join('')}
              </tr>
            </thead>
            <tbody>
              ${renderCompareRow({
                label: 'Schaden / Schuss',
                hint: 'Bei Shotguns einheitlich 12g Slug',
                values: compared.map((w) => w.damage),
                formatted: compared.map((w) => {
                  const buck = w.caliberDamages.find((c) => c.isPellet);
                  return buck ? `${w.damage} (${buck.damage}/Pellet)` : `${w.damage}`;
                }),
              })}
              ${renderCompareRow({
                label: 'Feuerrate (RPM)',
                values: compared.map((w) => w.rpm),
                formatted: compared.map((w) => `${w.rpmEstimated ? '~' : ''}${Math.round(w.rpm)} RPM`),
              })}
              ${renderCompareRow({
                label: 'Basis-DPS',
                values: compared.map((w) => w.dps),
                formatted: compared.map((w) => `${Math.round(w.dps)}`),
              })}
              ${renderCompareRow({
                label: 'Präzision (MOA)',
                hint: 'Kleiner = präziser (korrigiert)',
                lowerIsBetter: true,
                values: compared.map((w) => w.accuracyMoa),
                formatted: compared.map((w) => formatMoa(w.accuracyMoa)),
              })}
              ${renderCompareRow({
                label: 'Zufallsstreuung',
                hint: 'randomDeviation (kleiner = ruhiger)',
                lowerIsBetter: true,
                values: compared.map((w) => w.randomDeviation),
                formatted: compared.map((w) => (w.randomDeviation !== null ? `${w.randomDeviation}` : '—')),
              })}
              ${renderCompareRow({
                label: 'Basis-ADS-Zeit',
                hint: '~ = Klassen-Referenz (fehlt in API)',
                lowerIsBetter: true,
                values: compared.map((w) => w.effectiveAdsBase),
                formatted: compared.map((w) =>
                  w.adsTimeOutlier
                    ? `~${w.effectiveAdsBase.toFixed(2).replace('.', ',')}s (Roh: ${w.adsTimeRaw}s)`
                    : `${w.adsTimeEstimated ? '~' : ''}${w.effectiveAdsBase.toFixed(2).replace('.', ',')}s`
                ),
              })}
              ${renderCompareRow({
                label: 'Vert. Rückstoß (Basis)',
                lowerIsBetter: true,
                values: compared.map((w) => w.baseVerticalRecoil),
                formatted: compared.map(
                  (w) => `${w.recoilEstimated ? '~' : ''}${w.baseVerticalRecoil.toFixed(2).replace('.', ',')}`
                ),
              })}
              ${renderCompareRow({
                label: 'Horiz. Rückstoß (Basis)',
                lowerIsBetter: true,
                values: compared.map((w) => w.baseHorizontalRecoil),
                formatted: compared.map(
                  (w) => `${w.recoilEstimated ? '~' : ''}${w.baseHorizontalRecoil.toFixed(2).replace('.', ',')}`
                ),
              })}
              ${renderCompareRow({
                label: 'Eff. Reichweite',
                values: compared.map((w) => w.effectiveRange),
                formatted: compared.map(
                  (w) => `${w.effectiveRangeEstimated ? '~' : ''}${Math.round(w.effectiveRange)} m`
                ),
              })}
              ${renderCompareRow({
                label: 'Mündungsgeschw.',
                values: compared.map((w) => w.muzzleVelocity),
                formatted: compared.map((w) => `${Math.round(w.muzzleVelocity)} m/s`),
              })}
              ${renderCompareRow({
                label: 'Standard- / Max-Mag',
                values: compared.map((w) => w.maxMagCapacity),
                formatted: compared.map((w) => `${w.defaultMagCapacity} / ${w.maxMagCapacity} Schuss`),
              })}
              ${renderCompareRow({
                label: 'Gewicht',
                lowerIsBetter: true,
                values: compared.map((w) => w.weight),
                formatted: compared.map((w) => formatWeight(w.weight)),
              })}
              ${renderCompareRow({
                label: 'Preis',
                lowerIsBetter: true,
                showBar: false,
                values: compared.map((w) => w.price),
                formatted: compared.map((w) => formatPrice(w.price, w.unlockCost)),
              })}
              ${renderCompareRow({
                label: 'Mod-Slots',
                showBar: false,
                values: compared.map(countModSlots),
                formatted: compared.map((w) => `${countModSlots(w)} / 4 Slots`),
              })}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /* ---- ATTACHMENTS ---- */
  if (compareSubTab === 'attachments') {
    const slotList = attachments
      .filter((a) => a.slotKey === compareAttSlot && (compareAttSlot === 'magazine' || a.isEquippable))
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));

    let selectedIds = compareAttIdsBySlot[compareAttSlot];
    if (!selectedIds || selectedIds.length === 0) {
      const withMods = slotList.filter((a) => a.modifiers.length > 0);
      selectedIds = (withMods.length >= 2 ? withMods : slotList).slice(0, 2).map((a) => a.idLower);
    }

    const comparedAtts = selectedIds
      .map((id) => slotList.find((a) => a.idLower === id))
      .filter(Boolean);
    const statsList = comparedAtts.map((a) =>
      calculateAttachmentStats(a, ATTACHMENT_COMPARE_BASE_ADS)
    );

    const cardsHtml = comparedAtts
      .map((att, idx) => {
        const ddId = `cmp-att-${idx}`;
        const isOpen = openDropdownId === ddId;
        const q = (isOpen ? dropdownSearch : '').trim().toLowerCase();
        const filtered = slotList.filter((o) => !q || o.name.toLowerCase().includes(q));

        return `
          <div class="card stack-sm">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <span class="label-caps text-amber">Aufsatz ${idx + 1} · ${esc(att.type)}</span>
              ${
                comparedAtts.length > 1
                  ? `<button type="button" class="btn btn-ghost btn-sm" style="padding:3px 6px;" data-action="compare-remove-att" data-index="${idx}" aria-label="Entfernen">${icon('x', 13)}</button>`
                  : ''
              }
            </div>
            <div class="dropdown-wrap">
              <button type="button" class="dropdown-trigger" data-action="toggle-dropdown" data-dropdown="${ddId}">
                <span class="truncate" style="font-weight:600;">${esc(att.name)}</span>
                ${icon('chevronDown', 15)}
              </button>
              ${
                isOpen
                  ? `
                <div class="dropdown-menu">
                  <div style="padding:8px;border-bottom:1px solid var(--border-subtle);">
                    <div class="search-box">
                      <span class="search-icon">${icon('search', 14)}</span>
                      <input type="text" class="search-input" style="padding:6px 10px 6px 32px;font-size:12px;" placeholder="Aufsatz suchen…" value="${esc(dropdownSearch)}" data-input="dropdown-search" />
                    </div>
                  </div>
                  <div class="dropdown-list">
                    ${filtered
                      .map(
                        (opt) => `
                      <button type="button" class="dropdown-option ${opt.idLower === att.idLower ? 'is-selected' : ''}" data-action="compare-set-att" data-index="${idx}" data-att-id="${esc(opt.idLower)}">
                        ${renderThumb(opt.imageUrl, opt.name, compareAttSlot, 'thumb-sm')}
                        <div style="min-width:0;flex:1;">
                          <div class="truncate" style="font-size:12px;font-weight:600;">${esc(opt.name)}</div>
                          <div class="truncate muted" style="font-size:10px;">${esc(formatPrice(opt.price, opt.unlockCost))} · ${esc(formatWeight(opt.weight))}</div>
                        </div>
                      </button>
                    `
                      )
                      .join('')}
                  </div>
                </div>
              `
                  : ''
              }
            </div>

            <div style="display:flex;align-items:center;gap:12px;padding-top:4px;">
              ${renderThumb(att.imageUrl, att.name, compareAttSlot, 'thumb-slot')}
              <div class="stack-sm" style="gap:3px;font-size:12px;">
                <div class="font-mono">${esc(formatPrice(att.price, att.unlockCost))} · ${esc(formatWeight(att.weight))}</div>
                ${att.unlock ? `<div class="text-amber" style="font-size:11px;">${esc(att.unlock.role)} Lvl ${att.unlock.level}</div>` : ''}
                ${att.zoom !== null ? `<div class="font-mono muted" style="font-size:11px;">Zoom: ${esc(att.zoomRangeLabel ?? `${att.zoom}x`)}</div>` : ''}
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    const addAttBtn =
      comparedAtts.length < 3 && slotList.length > comparedAtts.length
        ? `
          <button type="button" class="empty-box" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:150px;color:var(--text-muted);" data-action="compare-add-att">
            ${icon('plus', 20)}
            <span style="font-size:12px;font-weight:600;">Aufsatz hinzufügen (${comparedAtts.length}/3)</span>
          </button>
        `
        : '';

    bodyHtml = `
      <div class="stack-md">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">
          <div class="pill-group">
            ${SLOT_TABS.map(
              (s) => `
              <button type="button" class="pill-btn ${compareAttSlot === s.key ? 'is-active' : ''}" data-action="compare-att-slot" data-slot="${s.key}">
                ${esc(s.label)}
              </button>
            `
            ).join('')}
          </div>
          <span class="muted" style="font-size:11px;">ADS-Prozent bezogen auf AR-Referenz (${ATTACHMENT_COMPARE_BASE_ADS.toFixed(2).replace('.', ',')}s)</span>
        </div>

        <div class="grid-3">${cardsHtml}${addAttBtn}</div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Modifikator</th>
                ${comparedAtts
                  .map(
                    (a) => `
                  <th class="font-display" style="font-size:14px;color:var(--text-primary);">
                    <div style="display:flex;align-items:center;gap:8px;">
                      ${renderThumb(a.imageUrl, a.name, compareAttSlot, 'thumb-xs')}
                      <span>${esc(a.name)}</span>
                    </div>
                  </th>
                `
                  )
                  .join('')}
              </tr>
            </thead>
            <tbody>
              ${renderCompareRow({
                label: 'Vert. Rückstoß',
                lowerIsBetter: true,
                values: statsList.map((s) => s.verticalRecoilPct),
                formatted: statsList.map((s) => formatPct(s.verticalRecoilPct)),
              })}
              ${renderCompareRow({
                label: 'Horiz. Rückstoß',
                lowerIsBetter: true,
                values: statsList.map((s) => s.horizontalRecoilPct),
                formatted: statsList.map((s) => formatPct(s.horizontalRecoilPct)),
              })}
              ${renderCompareRow({
                label: 'Spread / Streuung',
                lowerIsBetter: true,
                values: statsList.map((s) => s.spreadPct),
                formatted: statsList.map((s) => formatPct(s.spreadPct)),
              })}
              ${renderCompareRow({
                label: 'ADS-Zeit',
                hint: 'Additiv in Sek. ausgewiesen',
                lowerIsBetter: true,
                values: statsList.map((s) => s.adsTimePct),
                formatted: statsList.map((s) =>
                  Math.abs(s.adsTimeAddSec) > 0.001
                    ? `${formatPct(s.adsTimePct)} (+${s.adsTimeAddSec.toFixed(2).replace('.', ',')}s)`
                    : formatPct(s.adsTimePct)
                ),
              })}
              ${renderCompareRow({
                label: 'Equip-Tempo',
                values: statsList.map((s) => s.equipSpeedPct),
                formatted: statsList.map((s) => formatPct(s.equipSpeedPct)),
              })}
              ${renderCompareRow({
                label: 'Waffen-Sway',
                lowerIsBetter: true,
                values: statsList.map((s) => s.swayPct),
                formatted: statsList.map((s) => formatPct(s.swayPct)),
              })}
              ${renderCompareRow({
                label: 'Gewicht',
                lowerIsBetter: true,
                values: comparedAtts.map((a) => a.weight),
                formatted: comparedAtts.map((a) => formatWeight(a.weight)),
              })}
              ${renderCompareRow({
                label: 'Preis',
                lowerIsBetter: true,
                showBar: false,
                values: comparedAtts.map((a) => a.price),
                formatted: comparedAtts.map((a) => formatPrice(a.price, a.unlockCost)),
              })}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /* ---- SAVED BUILDS ---- */
  if (compareSubTab === 'builds') {
    const pinBanner =
      activeWeapon && effectiveStats
        ? `
          <div class="card" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;">
            <div style="display:flex;align-items:center;gap:10px;font-size:12px;" class="muted">
              ${renderThumb(activeWeapon.imageUrl, activeWeapon.name, 'weapon', 'thumb-weapon-xs')}
              <div>
                Aktuelles Builder-Setup: <strong style="color:var(--text-primary);">${esc(activeWeapon.name)}</strong>
                ${activePresetName ? `<span class="badge badge-amber" style="margin-left:6px;font-size:10px;">${esc(activePresetName)}</span>` : ''}
                <span class="font-mono" style="margin-left:8px;">($${effectiveStats.totalPrice.toLocaleString('de-DE')})</span>
              </div>
            </div>
            <button type="button" class="btn btn-primary btn-sm" data-action="save-current-build">
              ${icon('plus', 13)}
              <span>Aktuelles Build anpinnen</span>
            </button>
          </div>
        `
        : '';

    const buildsBody =
      savedBuilds.length === 0
        ? `
          <div class="empty-box stack-sm">
            <div class="sub-heading">Noch keine Builds zum Vergleichen gespeichert</div>
            <p class="muted" style="margin:0;font-size:12px;">
              Speichere bis zu 3 Loadouts im Loadout Builder (oder oben per Klick), um sie hier direkt nebeneinander zu vergleichen.
            </p>
          </div>
        `
        : `
          <div class="grid-3">
            ${savedBuilds
              .map(
                (b) => `
              <div class="card stack-md" style="justify-content:space-between;">
                <div class="stack-sm">
                  <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                    <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                      ${renderThumb(b.weapon.imageUrl, b.weapon.name, 'weapon', 'thumb-weapon-sm')}
                      <div style="min-width:0;">
                        <div class="label-caps text-amber truncate">${esc(b.label)}${b.presetName ? ` · ${esc(b.presetName)}` : ''}</div>
                        <div class="font-display truncate" style="font-size:18px;font-weight:700;margin-top:2px;">${esc(b.weapon.name)}</div>
                      </div>
                    </div>
                    <button type="button" class="btn btn-ghost btn-sm" style="padding:4px 6px;" data-action="remove-saved-build" data-pinned-at="${esc(b.pinnedAt)}" aria-label="Build entfernen">${icon('trash', 14)}</button>
                  </div>

                  <div class="card-inset grid-2 font-mono" style="gap:10px;font-size:12px;">
                    <div><div class="faint" style="font-family:var(--font-sans);font-size:10px;">Vert. Recoil</div><strong>${esc(formatPct(b.stats.verticalRecoilPct))}</strong></div>
                    <div><div class="faint" style="font-family:var(--font-sans);font-size:10px;">Horiz. Recoil</div><strong>${esc(formatPct(b.stats.horizontalRecoilPct))}</strong></div>
                    <div><div class="faint" style="font-family:var(--font-sans);font-size:10px;">ADS-Zeit</div><strong>${b.stats.finalAdsTime.toFixed(2).replace('.', ',')}s (${esc(formatPct(b.stats.adsTimePct))})</strong></div>
                    <div><div class="faint" style="font-family:var(--font-sans);font-size:10px;">Spread</div><strong>${esc(formatPct(b.stats.spreadPct))}</strong></div>
                    <div><div class="faint" style="font-family:var(--font-sans);font-size:10px;">Gesamtpreis</div><strong class="text-amber">$${b.stats.totalPrice.toLocaleString('de-DE')}</strong></div>
                    <div><div class="faint" style="font-family:var(--font-sans);font-size:10px;">Gewicht</div><strong>${esc(formatWeight(b.stats.totalWeight))}</strong></div>
                  </div>

                  <div class="stack-sm" style="gap:6px;font-size:12px;">
                    ${[
                      { key: 'sight', label: 'Optik', att: b.loadout.sight, empty: 'Kimme & Korn' },
                      { key: 'muzzle', label: 'Mündung', att: b.loadout.muzzle, empty: 'Standard' },
                      { key: 'underbarrel', label: 'Unterlauf', att: b.loadout.underbarrel, empty: 'Keiner' },
                      { key: 'magazine', label: 'Magazin', att: b.loadout.magazine, empty: 'Standard' },
                    ]
                      .map(
                        (row) => `
                      <div style="display:flex;align-items:center;gap:8px;">
                        ${renderThumb(row.att?.imageUrl ?? null, row.att?.name ?? row.empty, row.key, 'thumb-xs')}
                        <div class="truncate" style="min-width:0;">
                          <span class="faint">${row.label}:</span>
                          <span style="margin-left:4px;font-weight:${row.att ? '600' : '400'};">${esc(row.att?.name ?? row.empty)}</span>
                        </div>
                      </div>
                    `
                      )
                      .join('')}
                  </div>
                </div>

                <button type="button" class="btn btn-amber-soft" style="width:100%;" data-action="adopt-saved-build" data-pinned-at="${esc(b.pinnedAt)}">
                  Im Loadout Builder öffnen
                </button>
              </div>
            `
              )
              .join('')}
          </div>
        `;

    bodyHtml = `<div class="stack-md">${pinBanner}${buildsBody}</div>`;
  }

  return `
    <section class="stack-lg">
      <div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:16px;padding-bottom:18px;border-bottom:1px solid var(--border-subtle);">
        <div>
          <h1 class="section-heading">Vergleich (bis zu 3 nebeneinander)</h1>
          <p class="muted" style="margin:6px 0 0;font-size:13px;">
            Vergleiche einzelne Waffen, Aufsätze oder deine gespeicherten Builds direkt auf Basis der Live-Spieldaten.
          </p>
        </div>
        <div class="nav-tabs" role="tablist" aria-label="Vergleichs-Modus">${subTabsHtml}</div>
      </div>
      ${bodyHtml}
    </section>
  `;
}
