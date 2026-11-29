import { SEASON_3_MECHANICS, SLOT_META_GUIDE_ROWS } from '../data/metaGuide.js?v=15';
import { esc, icon } from './svg.js?v=15';

export function renderCheatSheetModal(open) {
  if (!open) return '';
  return `
    <div class="modal-backdrop" data-action="close-cheatsheet-backdrop">
      <div class="modal-box" style="max-width:860px;max-height:88vh;" role="dialog" aria-modal="true" aria-label="Season-3 Meta-Spickzettel">
        <div class="picker-head">
          <div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="text-amber">${icon('book', 17)}</span>
              <h2 class="sub-heading" style="font-size:17px;">WARDOGS Season-3 Meta-Spickzettel</h2>
            </div>
            <p class="muted" style="margin:4px 0 0;font-size:12px;">
              Die 4 wichtigsten Spielmechaniken &amp; Community-Favoriten pro Slot (r/WarDogs &amp; Guides, Stand Nov 2026).
            </p>
          </div>
          <button type="button" class="btn btn-icon" data-action="close-cheatsheet" aria-label="Schließen">${icon('x', 16)}</button>
        </div>

        <div style="padding:18px 20px;overflow-y:auto;" class="stack-md">
          <div class="grid-2">
            ${SEASON_3_MECHANICS.map(
              (m) => `
              <div class="card-inset stack-sm">
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="badge badge-amber badge-mono" style="font-size:10px;padding:1px 6px;">#${esc(m.number)}</span>
                  <h3 class="sub-heading" style="font-size:13px;">${esc(m.title)}</h3>
                </div>
                <p class="muted" style="margin:0;font-size:12px;line-height:1.5;">${esc(m.summary)}</p>
                <div class="text-emerald" style="font-size:11px;font-weight:600;">→ ${esc(m.keyTakeaway)}</div>
              </div>
            `
            ).join('')}
          </div>

          <div class="stack-sm">
            <h3 class="sub-heading" style="font-size:14px;">Slot-Favoriten &amp; Trade-offs</h3>
            <div class="cheatsheet-table-wrap">
              <table class="cheatsheet-table">
                <thead>
                  <tr>
                    <th>Slot</th>
                    <th>Meta-Favoriten</th>
                    <th>Stärke</th>
                    <th>Trade-off</th>
                  </tr>
                </thead>
                <tbody>
                  ${SLOT_META_GUIDE_ROWS.map(
                    (r) => `
                    <tr>
                      <td style="font-weight:700;color:var(--text-primary);white-space:nowrap;">${esc(r.slot)}</td>
                      <td class="text-amber" style="font-weight:600;">${esc(r.favorites)}</td>
                      <td>${esc(r.effectAndUse)}</td>
                      <td class="muted">${esc(r.tradeOff)}</td>
                    </tr>
                  `
                  ).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderLocalDataModal({ open, error, localIconsCount, localIconsMatched }) {
  if (!open) return '';
  return `
    <div class="modal-backdrop" data-action="close-local-modal-backdrop">
      <div class="modal-box" style="max-width:520px;" role="dialog" aria-modal="true" aria-label="Lokale Spieldaten & Icons">
        <div class="picker-head">
          <div>
            <h2 class="sub-heading" style="font-size:16px;">Lokale Spieldaten &amp; Icons (Optional)</h2>
            <p class="muted" style="margin:4px 0 0;font-size:12px;">
              Standardmäßig lädt die App alle Werte live von warpuppies.github.io. Hier kannst du optional lokale Dateien überschreiben.
            </p>
          </div>
          <button type="button" class="btn btn-icon" data-action="close-local-modal" aria-label="Schließen">${icon('x', 16)}</button>
        </div>

        <div style="padding:18px 20px;" class="stack-md">
          ${
            error
              ? `<div style="padding:10px 12px;border-radius:8px;border:1px solid var(--border-rose);background:var(--rose-bg);color:var(--rose-soft);font-size:12px;">${esc(error)}</div>`
              : ''
          }

          <div class="card-inset stack-sm">
            <div style="font-size:13px;font-weight:700;">1. Lokale JSON / CSV Dateien</div>
            <p class="muted" style="margin:0;font-size:12px;line-height:1.45;">
              Wähle <code class="font-mono">items.json</code>, <code class="font-mono">weapons.json</code>, <code class="font-mono">attachments.json</code>, <code class="font-mono">ammo.json</code> und <code class="font-mono">weapon-compatibility.csv</code>.
            </p>
            <div>
              <button type="button" class="btn btn-primary btn-sm" data-action="trigger-json-upload">
                ${icon('upload', 13)}
                <span>JSON / CSV wählen</span>
              </button>
            </div>
          </div>

          <div class="card-inset stack-sm">
            <div style="font-size:13px;font-weight:700;">2. Eigener Icon-Ordner</div>
            <p class="muted" style="margin:0;font-size:12px;line-height:1.45;">
              Optionaler lokaler PNG-Ordner zum Überschreiben der eingebauten Item-Icons.
            </p>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary btn-sm" data-action="trigger-folder-upload">
                ${icon('folder', 13)}
                <span>Ordner wählen</span>
              </button>
              ${
                localIconsCount > 0
                  ? `<span class="badge badge-emerald" style="font-size:11px;">${localIconsMatched} Icons aktiv</span>`
                  : ''
              }
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}
