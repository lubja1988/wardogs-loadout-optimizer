import { getWeaponMetaGuide } from '../data/metaGuide.js?v=15';
import { formatMoa, formatPct, formatPrice, formatWeight } from '../engine/stats.js?v=15';
import { esc, icon, renderThumb } from './svg.js?v=15';

function bestIndex(values, lowerIsBetter) {
  let bestVal = null;
  let bestIdx = -1;
  let tie = false;
  values.forEach((v, idx) => {
    if (v === null || v === undefined || Number.isNaN(v)) return;
    if (bestVal === null) {
      bestVal = v;
      bestIdx = idx;
      return;
    }
    if (Math.abs(v - bestVal) < 1e-4) {
      tie = true;
    } else if (lowerIsBetter ? v < bestVal : v > bestVal) {
      bestVal = v;
      bestIdx = idx;
      tie = false;
    }
  });
  return tie ? -1 : bestIdx;
}

function renderWeaponsComparison(weapons) {
  if (weapons.length < 2) {
    return `
      <div class="empty-box stack-md">
        <div class="sub-heading">Wähle 2–3 Waffen im Arsenal zum Vergleichen</div>
        <p class="muted" style="margin:0;font-size:12px;">
          Hake im Arsenal einfach bei den gewünschten Waffen auf „+ Vergleichen“.
        </p>
        <div>
          <button type="button" class="btn btn-primary btn-sm" data-action="go-arsenal">${icon('arrowLeft', 13)} <span>Zum Arsenal</span></button>
        </div>
      </div>
    `;
  }

  const rows = [
    {
      label: 'Basispreis',
      values: weapons.map((w) => w.price ?? w.unlockCost ?? 0),
      format: (w) => {
        const p = w.price ?? w.unlockCost ?? 0;
        return p === 0 ? 'Gratis ($0)' : formatPrice(w.price, w.unlockCost);
      },
      lowerIsBetter: true,
    },
    {
      label: 'Schlagkraft (DPS)',
      values: weapons.map((w) => w.dps),
      format: (w) => `${Math.round(w.dps)} DPS`,
      lowerIsBetter: false,
    },
    {
      label: 'Schaden / Schuss',
      values: weapons.map((w) => w.damage),
      format: (w) => `${w.damage} DMG`,
      lowerIsBetter: false,
    },
    {
      label: 'Feuerrate (RPM)',
      values: weapons.map((w) => w.rpm),
      format: (w) => `${w.rpmEstimated ? '~' : ''}${Math.round(w.rpm)} RPM`,
      lowerIsBetter: false,
    },
    {
      label: 'Vert. Rückstoß',
      values: weapons.map((w) => w.baseVerticalRecoil),
      format: (w) => w.baseVerticalRecoil.toFixed(2).replace('.', ','),
      lowerIsBetter: true,
    },
    {
      label: 'Horiz. Rückstoß',
      values: weapons.map((w) => w.baseHorizontalRecoil),
      format: (w) => w.baseHorizontalRecoil.toFixed(2).replace('.', ','),
      lowerIsBetter: true,
    },
    {
      label: 'Präzision (MOA)',
      values: weapons.map((w) => w.accuracyMoa),
      format: (w) => formatMoa(w.accuracyMoa),
      lowerIsBetter: true,
    },
    {
      label: 'ADS-Tempo',
      values: weapons.map((w) => w.effectiveAdsBase),
      format: (w) => `${w.adsTimeEstimated ? '~' : ''}${w.effectiveAdsBase.toFixed(2).replace('.', ',')}s`,
      lowerIsBetter: true,
    },
    {
      label: 'Gewicht',
      values: weapons.map((w) => w.weight),
      format: (w) => formatWeight(w.weight),
      lowerIsBetter: true,
    },
    {
      label: 'Standard-Magazin',
      values: weapons.map((w) => w.defaultMagCapacity),
      format: (w) => `${w.defaultMagCapacity} Schuss`,
      lowerIsBetter: false,
    },
  ];

  const colStyle = `grid-template-columns: 150px repeat(${weapons.length}, minmax(0, 1fr));`;

  return `
    <div class="compare-sheet">
      <div class="compare-sheet-head" style="${colStyle}">
        <div class="label-caps faint" style="align-self:end;padding-bottom:6px;">Waffe</div>
        ${weapons
          .map((w) => {
            const meta = getWeaponMetaGuide(w);
            return `
              <div class="compare-col-card">
                <button type="button" class="compare-col-remove" data-action="toggle-compare-weapon" data-weapon-id="${esc(w.idLower)}" title="Entfernen">${icon('x', 12)}</button>
                ${renderThumb(w.imageUrl, w.name, 'weapon', 'thumb-weapon-md')}
                <div style="min-width:0;">
                  <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                    <span class="text-amber" style="font-size:10px;font-weight:700;">${esc(w.category)}</span>
                    ${meta?.tierBadge ? `<span class="badge badge-amber" style="font-size:9px;padding:0 5px;">${icon('star', 9)} ${esc(meta.tierBadge.split(' ')[0])}</span>` : ''}
                  </div>
                  <div class="font-display truncate" style="font-size:15px;font-weight:700;margin-top:2px;">${esc(w.name)}</div>
                </div>
                <button type="button" class="btn btn-primary btn-sm" style="width:100%;" data-action="open-workbench" data-weapon-id="${esc(w.idLower)}">
                  <span>In Werkbank</span>
                  ${icon('arrowRight', 12)}
                </button>
              </div>
            `;
          })
          .join('')}
      </div>

      <div class="compare-sheet-rows">
        ${rows
          .map((row) => {
            const winner = bestIndex(row.values, row.lowerIsBetter);
            return `
              <div class="compare-sheet-row" style="${colStyle}">
                <div class="compare-row-label">${esc(row.label)}</div>
                ${weapons
                  .map((w, idx) => {
                    const isBest = idx === winner;
                    return `
                      <div class="compare-row-cell font-mono ${isBest ? 'is-best' : ''}">
                        <span>${esc(row.format(w))}</span>
                        ${isBest ? `<span class="badge badge-emerald" style="font-size:9px;padding:0 5px;">Best</span>` : ''}
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            `;
          })
          .join('')}
      </div>
    </div>
  `;
}

function renderBuildsComparison(savedBuilds) {
  if (savedBuilds.length === 0) {
    return `
      <div class="empty-box stack-md">
        <div class="sub-heading">Noch keine Builds gemerkt</div>
        <p class="muted" style="margin:0;font-size:12px;">
          Klicke in der Werkbank auf „Build merken“, um bis zu 3 komplette Setups hier nebeneinander zu vergleichen.
        </p>
        <div>
          <button type="button" class="btn btn-primary btn-sm" data-action="go-arsenal">${icon('arrowLeft', 13)} <span>Zum Arsenal</span></button>
        </div>
      </div>
    `;
  }

  const rows = [
    {
      label: 'Risiko pro Tod',
      values: savedBuilds.map((b) => b.stats.totalPrice),
      format: (b) => `$${b.stats.totalPrice.toLocaleString('de-DE')}`,
      lowerIsBetter: true,
    },
    {
      label: 'Vert. Rückstoß',
      values: savedBuilds.map((b) => b.stats.verticalRecoilPct),
      format: (b) => formatPct(b.stats.verticalRecoilPct),
      lowerIsBetter: true,
    },
    {
      label: 'Horiz. Rückstoß',
      values: savedBuilds.map((b) => b.stats.horizontalRecoilPct),
      format: (b) => formatPct(b.stats.horizontalRecoilPct),
      lowerIsBetter: true,
    },
    {
      label: 'ADS-Tempo',
      values: savedBuilds.map((b) => b.stats.finalAdsTime),
      format: (b) =>
        `${b.stats.finalAdsTime.toFixed(2).replace('.', ',')}s (${formatPct(b.stats.adsTimePct)})`,
      lowerIsBetter: true,
    },
    {
      label: 'Präzision (Spread)',
      values: savedBuilds.map((b) => b.stats.spreadPct),
      format: (b) => formatPct(b.stats.spreadPct),
      lowerIsBetter: true,
    },
    {
      label: 'Gewicht',
      values: savedBuilds.map((b) => b.stats.totalWeight),
      format: (b) => formatWeight(b.stats.totalWeight),
      lowerIsBetter: true,
    },
    {
      label: 'Magazin',
      values: savedBuilds.map((b) => b.stats.magazineCapacity),
      format: (b) => `${b.stats.magazineCapacity} Schuss`,
      lowerIsBetter: false,
    },
  ];

  const colStyle = `grid-template-columns: 150px repeat(${savedBuilds.length}, minmax(0, 1fr));`;
  const slots = [
    { key: 'sight', label: 'Optik' },
    { key: 'muzzle', label: 'Mündung' },
    { key: 'underbarrel', label: 'Unterlauf' },
    { key: 'magazine', label: 'Magazin' },
  ];

  return `
    <div class="compare-sheet">
      <div class="compare-sheet-head" style="${colStyle}">
        <div class="label-caps faint" style="align-self:end;padding-bottom:6px;">Gemerkter Build</div>
        ${savedBuilds
          .map(
            (b) => `
          <div class="compare-col-card">
            <button type="button" class="compare-col-remove" data-action="remove-saved-build" data-pinned-at="${esc(b.pinnedAt)}" title="Entfernen">${icon('x', 12)}</button>
            ${renderThumb(b.weapon.imageUrl, b.weapon.name, 'weapon', 'thumb-weapon-md')}
            <div style="min-width:0;">
              <div class="font-display truncate" style="font-size:15px;font-weight:700;">${esc(b.weapon.name)}</div>
              <div class="muted truncate" style="font-size:11px;">${esc(b.presetName || b.label)}</div>
            </div>
            <div class="compare-build-mods">
              ${slots
                .map((s) => {
                  const att = b.loadout[s.key];
                  return `
                    <div class="compare-build-mod-row">
                      ${renderThumb(att?.imageUrl ?? null, att?.name ?? s.label, s.key, 'thumb-chip')}
                      <span class="truncate" style="font-size:11px;color:${att ? 'var(--text-secondary)' : 'var(--text-faint)'};">${esc(att?.name ?? 'Standard')}</span>
                    </div>
                  `;
                })
                .join('')}
            </div>
            <button type="button" class="btn btn-primary btn-sm" style="width:100%;" data-action="adopt-saved-build" data-pinned-at="${esc(b.pinnedAt)}">
              <span>In Werkbank laden</span>
              ${icon('arrowRight', 12)}
            </button>
          </div>
        `
          )
          .join('')}
      </div>

      <div class="compare-sheet-rows">
        ${rows
          .map((row) => {
            const winner = savedBuilds.length >= 2 ? bestIndex(row.values, row.lowerIsBetter) : -1;
            return `
              <div class="compare-sheet-row" style="${colStyle}">
                <div class="compare-row-label">${esc(row.label)}</div>
                ${savedBuilds
                  .map((b, idx) => {
                    const isBest = idx === winner;
                    return `
                      <div class="compare-row-cell font-mono ${isBest ? 'is-best' : ''}">
                        <span>${esc(row.format(b))}</span>
                        ${isBest ? `<span class="badge badge-emerald" style="font-size:9px;padding:0 5px;">Best</span>` : ''}
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            `;
          })
          .join('')}
      </div>
    </div>
  `;
}

export function renderCompareOverlayView(state) {
  const {
    dataset,
    compareMode = 'weapons',
    compareWeaponIds = [],
    savedBuilds = [],
    previousScreen = 'arsenal',
  } = state;

  if (!dataset) return '';

  const weapons = compareWeaponIds
    .map((id) => dataset.weapons.find((w) => w.idLower === id))
    .filter(Boolean);

  const resolvedMode =
    compareMode === 'builds' && savedBuilds.length > 0
      ? 'builds'
      : weapons.length >= 2
        ? 'weapons'
        : savedBuilds.length > 0
          ? 'builds'
          : 'weapons';

  return `
    <section class="builder-wrap stack-md">
      <div class="compare-top-bar">
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            data-action="${previousScreen === 'workbench' ? 'go-workbench-back' : 'go-arsenal'}"
          >
            ${icon('arrowLeft', 14)}
            <span>${previousScreen === 'workbench' ? 'Zurück zur Werkbank' : 'Zurück zum Arsenal'}</span>
          </button>
          <h1 class="section-heading" style="font-size:20px;">
            ${resolvedMode === 'builds' ? 'Gemerkte Builds im Vergleich' : 'Waffen im Direktvergleich'}
          </h1>
        </div>

        <div class="pill-group">
          <button
            type="button"
            class="pill-btn ${resolvedMode === 'weapons' ? 'is-active' : ''}"
            data-action="compare-switch-mode"
            data-mode="weapons"
          >
            Waffen (${weapons.length})
          </button>
          <button
            type="button"
            class="pill-btn ${resolvedMode === 'builds' ? 'is-active' : ''}"
            data-action="compare-switch-mode"
            data-mode="builds"
          >
            Gemerkte Builds (${savedBuilds.length})
          </button>
        </div>
      </div>

      ${resolvedMode === 'builds' ? renderBuildsComparison(savedBuilds) : renderWeaponsComparison(weapons)}
    </section>
  `;
}
