import { CATEGORY_ORDER } from '../data/loader.js';
import { getWeaponMetaGuide } from '../data/metaGuide.js';
import { formatMoa, formatPrice, formatWeight } from '../engine/stats.js';
import { esc, icon, renderThumb } from './svg.js';

function renderPickerMetric({
  label,
  value,
  baseValue,
  isComparing,
  lowerIsBetter = false,
  format,
  formatDelta,
  maxScale,
}) {
  const delta = value - baseValue;
  const showDelta = isComparing && Math.abs(delta) > 0.005;
  const isBetter = lowerIsBetter ? delta < 0 : delta > 0;
  const pct = Math.max(4, Math.min(100, (value / Math.max(0.01, maxScale)) * 100));

  return `
    <div class="stat-row">
      <div class="stat-row-head">
        <span class="muted">${esc(label)}</span>
        <div style="display:flex;align-items:center;gap:6px;" class="font-mono">
          <strong>${esc(format(value))}</strong>
          ${
            showDelta
              ? `<span class="badge badge-mono ${isBetter ? 'badge-emerald' : 'badge-rose'}" style="font-size:10px;padding:1px 5px;">${esc(formatDelta(delta))}</span>`
              : ''
          }
        </div>
      </div>
      <div class="stat-track">
        <div class="stat-fill ${showDelta ? (isBetter ? 'fill-emerald' : 'fill-rose') : 'fill-amber'}" style="width:${pct}%"></div>
      </div>
    </div>
  `;
}

export function renderWeaponPickerPreview(weapons, currentWeapon, previewWeapon) {
  const isComparing = previewWeapon.idLower !== currentWeapon.idLower;
  const maxScales = {
    dps: Math.max(...weapons.map((w) => w.dps), 1),
    damage: Math.max(...weapons.map((w) => w.damage), 1),
    rpm: Math.max(...weapons.map((w) => w.rpm), 1),
    moa: Math.max(...weapons.map((w) => w.accuracyMoa), 4.5),
    ads: Math.max(...weapons.map((w) => w.effectiveAdsBase), 1.2),
    vert: Math.max(...weapons.map((w) => w.baseVerticalRecoil), 2),
    weight: Math.max(...weapons.map((w) => w.weight), 8),
  };

  return `
    <div class="stack-md">
      <div style="display:flex;align-items:center;gap:12px;">
        ${renderThumb(previewWeapon.imageUrl, previewWeapon.name, 'weapon', 'thumb-weapon-md')}
        <div style="min-width:0;">
          <div class="text-amber" style="font-size:11px;font-weight:700;">
            ${esc(previewWeapon.category)} · ${esc(previewWeapon.calibers.join(' / ') || '—')}
          </div>
          <div class="font-display" style="font-size:18px;font-weight:700;">${esc(previewWeapon.name)}</div>
          <div class="font-mono muted" style="font-size:11px;">
            ${esc(formatPrice(previewWeapon.price, previewWeapon.unlockCost))} · ${esc(formatWeight(previewWeapon.weight))}
          </div>
        </div>
      </div>

      ${
        isComparing
          ? `<div class="callout callout-amber" style="padding:7px 10px;font-size:11px;">Live-Vergleich gegen aktuell gewählte Waffe: <strong>${esc(currentWeapon.name)}</strong></div>`
          : ''
      }

      <div class="stack-sm" style="gap:11px;">
        ${renderPickerMetric({
          label: 'DPS (Basis)',
          value: previewWeapon.dps,
          baseValue: currentWeapon.dps,
          isComparing,
          format: (v) => `${Math.round(v)}`,
          formatDelta: (d) => `${d > 0 ? '+' : ''}${Math.round(d)}`,
          maxScale: maxScales.dps,
        })}
        ${renderPickerMetric({
          label: 'Schaden / Schuss',
          value: previewWeapon.damage,
          baseValue: currentWeapon.damage,
          isComparing,
          format: (v) => `${Math.round(v)}`,
          formatDelta: (d) => `${d > 0 ? '+' : ''}${Math.round(d)}`,
          maxScale: maxScales.damage,
        })}
        ${renderPickerMetric({
          label: previewWeapon.rpmEstimated ? 'Feuerrate (~geschätzt)' : 'Feuerrate',
          value: previewWeapon.rpm,
          baseValue: currentWeapon.rpm,
          isComparing,
          format: (v) => `${previewWeapon.rpmEstimated ? '~' : ''}${Math.round(v)} RPM`,
          formatDelta: (d) => `${d > 0 ? '+' : ''}${Math.round(d)}`,
          maxScale: maxScales.rpm,
        })}
        ${renderPickerMetric({
          label: 'Präzision (MOA · kleiner = besser)',
          value: previewWeapon.accuracyMoa,
          baseValue: currentWeapon.accuracyMoa,
          isComparing,
          lowerIsBetter: true,
          format: formatMoa,
          formatDelta: (d) => `${d > 0 ? '+' : ''}${d.toFixed(2).replace('.', ',')}`,
          maxScale: maxScales.moa,
        })}
        ${renderPickerMetric({
          label: previewWeapon.adsTimeEstimated ? 'Basis-ADS (~geschätzt)' : 'Basis-ADS',
          value: previewWeapon.effectiveAdsBase,
          baseValue: currentWeapon.effectiveAdsBase,
          isComparing,
          lowerIsBetter: true,
          format: (v) => `${previewWeapon.adsTimeEstimated ? '~' : ''}${v.toFixed(2).replace('.', ',')}s`,
          formatDelta: (d) => `${d > 0 ? '+' : ''}${d.toFixed(2).replace('.', ',')}s`,
          maxScale: maxScales.ads,
        })}
        ${renderPickerMetric({
          label: 'Vert. Rückstoß (Basis)',
          value: previewWeapon.baseVerticalRecoil,
          baseValue: currentWeapon.baseVerticalRecoil,
          isComparing,
          lowerIsBetter: true,
          format: (v) => v.toFixed(2).replace('.', ','),
          formatDelta: (d) => `${d > 0 ? '+' : ''}${d.toFixed(2).replace('.', ',')}`,
          maxScale: maxScales.vert,
        })}
        ${renderPickerMetric({
          label: 'Gewicht',
          value: previewWeapon.weight,
          baseValue: currentWeapon.weight,
          isComparing,
          lowerIsBetter: true,
          format: formatWeight,
          formatDelta: (d) => `${d > 0 ? '+' : ''}${d.toFixed(2).replace('.', ',')} kg`,
          maxScale: maxScales.weight,
        })}
      </div>

      ${
        previewWeapon.unableToEquipAttachments
          ? `<div class="callout" style="font-size:11px;">Diese Waffe besitzt laut Spieldaten keine modifizierbaren Aufsatz-Slots.</div>`
          : ''
      }
    </div>
  `;
}

export function renderWeaponPickerModal(state) {
  const {
    weaponPickerOpen,
    dataset,
    activeWeapon,
    pickerQuery,
    pickerCategory,
    pickerHoverId,
  } = state;

  if (!weaponPickerOpen || !dataset || !activeWeapon) return '';

  const weapons = dataset.weapons;
  const q = pickerQuery.trim().toLowerCase();
  const filtered = weapons.filter((w) => {
    if (pickerCategory !== 'Alle' && w.category !== pickerCategory) return false;
    if (!q) return true;
    return (
      w.name.toLowerCase().includes(q) ||
      w.category.toLowerCase().includes(q) ||
      w.calibers.some((c) => c.toLowerCase().includes(q))
    );
  });

  const previewWeapon =
    (pickerHoverId ? weapons.find((w) => w.idLower === pickerHoverId) : null) ?? activeWeapon;

  return `
    <div class="modal-backdrop" data-action="close-modals" role="dialog" aria-modal="true" aria-labelledby="weapon-picker-title">
      <div class="modal-panel" data-stop-propagation="true">
        <div class="modal-head">
          <div>
            <h2 id="weapon-picker-title" class="sub-heading" style="font-size:18px;">Waffe auswählen</h2>
            <p class="muted" style="margin:3px 0 0;font-size:12px;">
              Fahre mit der Maus über eine Waffe für den Live-Vergleich gegen ${esc(activeWeapon.name)}.
            </p>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" data-action="close-modals" aria-label="Schließen">
            ${icon('x', 18)}
          </button>
        </div>

        <div style="padding:12px 20px;border-bottom:1px solid var(--border-subtle);" class="stack-sm">
          <div class="search-box">
            <span class="search-icon">${icon('search', 15)}</span>
            <input type="text" id="weapon-picker-search" class="search-input" placeholder="Suche nach Waffenname, Kaliber oder Klasse…" value="${esc(pickerQuery)}" data-input="picker-query" />
          </div>
          <div class="pill-group">
            ${['Alle', ...CATEGORY_ORDER]
              .map(
                (cat) => `
              <button type="button" class="pill-btn ${pickerCategory === cat ? 'is-active' : ''}" data-action="picker-category" data-category="${cat}">
                ${cat}
              </button>
            `
              )
              .join('')}
          </div>
        </div>

        <div class="picker-body">
          <div class="picker-list">
            ${
              filtered.length > 0
                ? filtered
                    .map((w) => {
                      const isSel = w.idLower === activeWeapon.idLower;
                      const meta = getWeaponMetaGuide(w);
                      return `
                        <button type="button"
                          class="dropdown-option ${isSel ? 'is-selected' : ''}"
                          style="border:1px solid ${isSel ? 'var(--border-amber)' : 'var(--border-subtle)'};background:${isSel ? 'var(--amber-bg)' : 'var(--bg-inset)'};padding:9px 10px;"
                          data-action="picker-select-weapon"
                          data-weapon-id="${esc(w.idLower)}"
                          data-picker-hover="${esc(w.idLower)}"
                        >
                          ${renderThumb(w.imageUrl, w.name, 'weapon', 'thumb-weapon-sm')}
                          <div style="min-width:0;flex:1;">
                            <div style="display:flex;align-items:center;gap:6px;">
                              <span class="font-display truncate" style="font-size:13px;font-weight:700;">${esc(w.name)}</span>
                              ${isSel ? `<span class="text-amber">${icon('check', 13)}</span>` : ''}
                            </div>
                            <div class="weapon-meta-line" style="font-size:10px;margin-top:2px;">
                              <span class="text-amber" style="font-weight:700;">${esc(w.category)}</span>
                              <span>·</span>
                              <span class="font-mono">${esc(w.calibers[0] ?? '—')}</span>
                              <span>·</span>
                              <span class="font-mono">${esc(formatPrice(w.price, w.unlockCost))}</span>
                            </div>
                            ${meta ? `<span class="badge badge-neutral" style="font-size:10px;padding:1px 6px;margin-top:4px;color:var(--amber-soft);">${esc(meta.tierBadge)}</span>` : ''}
                          </div>
                        </button>
                      `;
                    })
                    .join('')
                : `<div class="muted" style="grid-column:1/-1;text-align:center;padding:30px;font-size:12px;">Keine passenden Waffen gefunden.</div>`
            }
          </div>

          <div id="weapon-picker-preview" class="picker-preview">
            ${renderWeaponPickerPreview(weapons, activeWeapon, previewWeapon)}
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderLocalDataModal(state) {
  const { localModalOpen, localIcons, localIconsMatched, localModalError } = state;
  if (!localModalOpen) return '';

  return `
    <div class="modal-backdrop" data-action="close-modals" role="dialog" aria-modal="true" aria-labelledby="local-data-modal-title">
      <div class="modal-panel is-narrow" data-stop-propagation="true">
        <div class="modal-head">
          <div>
            <h2 id="local-data-modal-title" class="sub-heading" style="font-size:17px;">Spieldaten &amp; lokale Icons verwalten</h2>
            <p class="muted" style="margin:4px 0 0;font-size:12px;line-height:1.5;">
              Standardmäßig werden immer die neuesten Live-Daten von <span class="font-mono" style="color:var(--text-secondary);">warpuppies.github.io/wardogs-data/v1</span> ohne Cache geladen.
            </p>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" data-action="close-modals" aria-label="Schließen">
            ${icon('x', 18)}
          </button>
        </div>

        <div style="padding:18px 20px;" class="stack-md">
          <div class="card-inset stack-sm">
            <div class="label-caps">Spieldaten-Quelle</div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;">
              <button type="button" class="btn btn-primary" data-action="refresh-live-and-close">
                ${icon('refresh', 14)}
                <span>Live-API neu laden</span>
              </button>
              <button type="button" class="btn btn-secondary" data-action="trigger-local-json">
                ${icon('upload', 14)}
                <span>Lokale JSON/CSV laden</span>
              </button>
            </div>
            ${localModalError ? `<div class="text-rose" style="font-size:12px;">${esc(localModalError)}</div>` : ''}
          </div>

          <div class="card-inset stack-sm">
            <div class="label-caps">Lokaler Icons-Ordner (optional)</div>
            ${
              localIcons && localIcons.fileCount > 0
                ? `
              <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;font-size:12px;" class="text-emerald">
                <span>„${esc(localIcons.folderName)}“: ${localIcons.fileCount} Bilder (${localIconsMatched} verknüpft)</span>
                <button type="button" class="btn btn-ghost btn-sm text-rose" data-action="clear-local-icons">
                  ${icon('trash', 13)}
                  <span>Entfernen</span>
                </button>
              </div>
            `
                : `
              <button type="button" class="btn btn-secondary" style="width:fit-content;" data-action="trigger-local-icons">
                ${icon('folder', 14)}
                <span>Lokalen icons/-Ordner wählen</span>
              </button>
            `
            }
          </div>
        </div>
      </div>
    </div>
  `;
}
