import { CATEGORY_ORDER } from '../data/loader.js?v=10';
import { getWeaponMetaGuide } from '../data/metaGuide.js?v=10';
import { diagnoseWeapon } from '../engine/diagnosis.js?v=10';
import { formatPrice, formatWeight } from '../engine/stats.js?v=10';
import { esc, icon, renderThumb } from './svg.js?v=10';

const SORT_OPTIONS = [
  { id: 'meta', label: 'Empfohlen (Meta)' },
  { id: 'price', label: 'Preis' },
  { id: 'dps', label: 'Schlagkraft' },
  { id: 'control', label: 'Kontrolle' },
  { id: 'handling', label: 'Handling' },
];

function tierRank(meta, weapon) {
  if (meta) {
    const t = (meta.tierTone || '').toLowerCase();
    if (t === 's') return 500;
    if (t === 'a') return 400;
    if (t === 'b') return 300;
    return 250;
  }
  if ((weapon.price ?? weapon.unlockCost ?? 0) === 0) return 180;
  return 200;
}

function tierBadgeClass(meta, weapon) {
  if (meta) {
    const t = (meta.tierTone || '').toLowerCase();
    if (t === 's') return 'badge-amber';
    if (t === 'a') return 'badge-emerald';
    return 'badge-sky';
  }
  if ((weapon.price ?? weapon.unlockCost ?? 0) === 0) return 'badge-neutral';
  return '';
}

function shortTierLabel(meta) {
  if (!meta) return '';
  const t = (meta.tierTone || '').toLowerCase();
  if (t === 's') return 'S-Tier';
  if (t === 'a') return 'A-Tier';
  if (t === 'b') return 'B-Tier';
  if (t === 'c') return 'C-Tier';
  return meta.tierBadge || '';
}

function computeNormalizedScores(weapons) {
  const dpsValues = weapons.map((w) => w.dps).filter((v) => v > 0);
  const maxDps = Math.max(1, ...dpsValues);

  const recoilValues = weapons.map((w) => w.baseVerticalRecoil + w.baseHorizontalRecoil * 1.15);
  const minRec = Math.min(...recoilValues);
  const maxRec = Math.max(...recoilValues);

  const handlingValues = weapons.map((w) => w.effectiveAdsBase * 0.65 + (w.weight / 5) * 0.35);
  const minH = Math.min(...handlingValues);
  const maxH = Math.max(...handlingValues);

  const map = new Map();
  for (const w of weapons) {
    const dpsPct = Math.round(Math.max(8, Math.min(100, (w.dps / maxDps) * 100)));
    const recRaw = w.baseVerticalRecoil + w.baseHorizontalRecoil * 1.15;
    const controlPct =
      maxRec > minRec
        ? Math.round(Math.max(8, Math.min(100, (1 - (recRaw - minRec) / (maxRec - minRec)) * 100)))
        : 50;
    const hRaw = w.effectiveAdsBase * 0.65 + (w.weight / 5) * 0.35;
    const handlingPct =
      maxH > minH
        ? Math.round(Math.max(8, Math.min(100, (1 - (hRaw - minH) / (maxH - minH)) * 100)))
        : 50;

    map.set(w.idLower, { dpsPct, controlPct, handlingPct });
  }
  return map;
}

function buildShortCharacter(weapon, meta, allWeapons) {
  if (meta?.verdict) return meta.verdict;
  if (weapon.unableToEquipAttachments) {
    return 'Keine Aufsätze montierbar — reine Werkswaffe ohne Zusatzkosten.';
  }
  const diag = diagnoseWeapon(weapon, allWeapons);
  const s = diag.strengths[0];
  const wk = diag.weaknesses[0];
  if (s && wk) return `Stark bei ${s.label} · schwächer bei ${wk.label}.`;
  if (s) return `Überdurchschnittlich stark bei ${s.label}.`;
  if (wk) return `Braucht Aufsätze für ${wk.label}.`;
  return `Ausgewogener ${weapon.category}-Allrounder.`;
}

function renderMiniMeter(label, pct, rightText, fillClass) {
  return `
    <div class="arsenal-meter">
      <div class="arsenal-meter-head">
        <span>${esc(label)}</span>
        <span class="font-mono">${esc(rightText)}</span>
      </div>
      <div class="arsenal-meter-track">
        <div class="arsenal-meter-fill ${fillClass}" style="width:${pct}%;"></div>
      </div>
    </div>
  `;
}

export function renderArsenalView(state) {
  const {
    dataset,
    arsenalCategory = 'Alle',
    arsenalQuery = '',
    arsenalSort = 'meta',
    compareWeaponIds = [],
  } = state;

  if (!dataset) return '';
  const weapons = dataset.weapons;
  const scores = computeNormalizedScores(weapons);

  // Category counts
  const catCounts = new Map();
  for (const w of weapons) {
    catCounts.set(w.category, (catCounts.get(w.category) ?? 0) + 1);
  }
  const availableCategories = ['Alle', ...CATEGORY_ORDER.filter((c) => (catCounts.get(c) ?? 0) > 0)];

  const q = arsenalQuery.trim().toLowerCase();
  const filtered = weapons.filter((w) => {
    if (arsenalCategory !== 'Alle' && w.category !== arsenalCategory) return false;
    if (q) {
      const meta = getWeaponMetaGuide(w);
      const hay = `${w.name} ${w.category} ${w.calibers.join(' ')} ${meta?.verdict ?? ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const sa = scores.get(a.idLower);
    const sb = scores.get(b.idLower);
    if (arsenalSort === 'price') {
      const pa = a.price ?? a.unlockCost ?? 0;
      const pb = b.price ?? b.unlockCost ?? 0;
      if (pa !== pb) return pa - pb;
    } else if (arsenalSort === 'dps') {
      if (Math.abs(sb.dpsPct - sa.dpsPct) > 0.5) return b.dps - a.dps;
    } else if (arsenalSort === 'control') {
      if (sb.controlPct !== sa.controlPct) return sb.controlPct - sa.controlPct;
    } else if (arsenalSort === 'handling') {
      if (sb.handlingPct !== sa.handlingPct) return sb.handlingPct - sa.handlingPct;
    } else {
      const ma = getWeaponMetaGuide(a);
      const mb = getWeaponMetaGuide(b);
      const ra = tierRank(ma, a);
      const rb = tierRank(mb, b);
      if (ra !== rb) return rb - ra;
      const ca = CATEGORY_ORDER.indexOf(a.category);
      const cb = CATEGORY_ORDER.indexOf(b.category);
      if (ca !== cb) return ca - cb;
    }
    return a.name.localeCompare(b.name, 'de');
  });

  const comparedWeapons = compareWeaponIds
    .map((id) => weapons.find((w) => w.idLower === id))
    .filter(Boolean);

  const cardsHtml = sorted
    .map((w) => {
      const meta = getWeaponMetaGuide(w);
      const sc = scores.get(w.idLower);
      const isCompared = compareWeaponIds.includes(w.idLower);
      const compareFull = !isCompared && compareWeaponIds.length >= 3;
      const priceVal = w.price ?? w.unlockCost ?? 0;
      const badgeCls = tierBadgeClass(meta, w);
      const character = buildShortCharacter(w, meta, weapons);
      const modCount =
        w.compatibleSlots.sight.length +
        w.compatibleSlots.muzzle.length +
        w.compatibleSlots.underbarrel.length +
        w.compatibleSlots.magazine.length;

      return `
        <article class="arsenal-card ${isCompared ? 'is-compared' : ''}">
          <button
            type="button"
            class="arsenal-compare-toggle ${isCompared ? 'is-active' : ''}"
            data-action="toggle-compare-weapon"
            data-weapon-id="${esc(w.idLower)}"
            ${compareFull ? 'disabled title="Maximal 3 Waffen gleichzeitig vergleichbar"' : `title="${isCompared ? 'Aus Vergleich entfernen' : 'Zum Vergleich vormerken'}"`}
          >
            ${isCompared ? icon('check', 12) : icon('plus', 12)}
            <span>${isCompared ? 'Im Vergleich' : 'Vergleichen'}</span>
          </button>

          <button
            type="button"
            class="arsenal-card-main"
            data-action="open-workbench"
            data-weapon-id="${esc(w.idLower)}"
          >
            <div class="arsenal-card-top">
              ${renderThumb(w.imageUrl, w.name, 'weapon', 'thumb-weapon-md')}
              <div style="min-width:0;flex:1;">
                <div class="arsenal-card-meta">
                  <span class="text-amber" style="font-weight:700;">${esc(w.category)}</span>
                  <span class="faint">·</span>
                  <span class="font-mono muted">${esc(w.calibers[0] ?? '—')}</span>
                  ${
                    meta?.tierBadge
                      ? `<span class="badge ${badgeCls}" style="font-size:10px;padding:1px 6px;" title="${esc(meta.tierBadge)}">${icon('star', 10)} ${esc(shortTierLabel(meta))}</span>`
                      : priceVal === 0
                        ? `<span class="badge badge-neutral" style="font-size:10px;padding:1px 6px;">Gratis</span>`
                        : ''
                  }
                </div>

                <h2 class="arsenal-card-title truncate">${esc(w.name)}</h2>

                <div class="arsenal-card-price font-mono">
                  <span class="${priceVal === 0 ? 'text-emerald' : 'text-amber'}" style="font-weight:700;">
                    ${priceVal === 0 ? 'Gratis ($0)' : esc(formatPrice(w.price, w.unlockCost))}
                  </span>
                  <span class="faint">·</span>
                  <span class="muted">${esc(formatWeight(w.weight))}</span>
                  ${
                    w.unlock
                      ? `<span class="faint">·</span><span class="muted">${esc(w.unlock.role)} ${w.unlock.level}</span>`
                      : ''
                  }
                </div>
              </div>
            </div>

            <div class="arsenal-meters">
              ${renderMiniMeter(
                'Schlagkraft',
                sc.dpsPct,
                `${Math.round(w.dps)} DPS · ${w.damage} DMG`,
                'fill-amber'
              )}
              ${renderMiniMeter(
                'Kontrolle',
                sc.controlPct,
                `${w.rpmEstimated ? '~' : ''}${Math.round(w.rpm)} RPM`,
                sc.controlPct >= 60 ? 'fill-emerald' : 'fill-slate'
              )}
              ${renderMiniMeter(
                'Handling',
                sc.handlingPct,
                `${w.adsTimeEstimated ? '~' : ''}${w.effectiveAdsBase.toFixed(2).replace('.', ',')}s ADS`,
                sc.handlingPct >= 60 ? 'fill-emerald' : 'fill-slate'
              )}
            </div>

            <div class="arsenal-card-foot">
              <p class="arsenal-verdict">${esc(character)}</p>
              <span class="arsenal-open-cta">
                <span>${w.unableToEquipAttachments ? 'Details' : `Werkbank (${modCount})`}</span>
                ${icon('arrowRight', 13)}
              </span>
            </div>
          </button>
        </article>
      `;
    })
    .join('');

  return `
    <section class="arsenal-wrap stack-lg">
      <!-- Clean Hero Prompt -->
      <div class="arsenal-hero">
        <div>
          <h1 class="section-heading">Welche Waffe spielst du?</h1>
          <p class="muted" style="margin:5px 0 0;font-size:13px;">
            Klicke eine Waffe für die <strong>Werkbank</strong> (Aufsätze, Risiko pro Tod &amp; Season-3 Meta) — oder hake 2–3 Waffen zum Vergleichen an.
          </p>
        </div>

        <div class="search-box" style="width:100%;max-width:290px;">
          <span class="search-icon">${icon('search', 14)}</span>
          <input
            type="text"
            id="arsenal-search"
            class="search-input"
            placeholder="Waffe, Kaliber oder Meta suchen…"
            value="${esc(arsenalQuery)}"
            data-input="arsenal-query"
          />
        </div>
      </div>

      <!-- Category & Sort Bar -->
      <div class="arsenal-toolbar">
        <div class="pill-group">
          ${availableCategories
            .map((cat) => {
              const count = cat === 'Alle' ? weapons.length : catCounts.get(cat) ?? 0;
              return `
                <button
                  type="button"
                  class="pill-btn ${arsenalCategory === cat ? 'is-active' : ''}"
                  data-action="arsenal-category"
                  data-category="${esc(cat)}"
                >
                  ${esc(cat)} <span class="faint font-mono" style="font-size:10px;margin-left:3px;">${count}</span>
                </button>
              `;
            })
            .join('')}
        </div>

        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:5px;">
          <span class="faint" style="font-size:11px;">Sort:</span>
          ${SORT_OPTIONS.map(
            (s) => `
            <button
              type="button"
              class="pill-btn ${arsenalSort === s.id ? 'is-active' : ''}"
              style="padding:4px 9px;font-size:11px;"
              data-action="arsenal-sort"
              data-sort="${s.id}"
            >
              ${esc(s.label)}
            </button>
          `
          ).join('')}
        </div>
      </div>

      <!-- Arsenal Grid -->
      ${
        sorted.length > 0
          ? `<div class="arsenal-grid">${cardsHtml}</div>`
          : `
            <div class="empty-box stack-sm">
              <div class="sub-heading">Keine Waffe für diesen Filter gefunden</div>
              <button type="button" class="btn btn-secondary btn-sm" style="margin:6px auto 0;" data-action="arsenal-clear-filters">Filter zurücksetzen</button>
            </div>
          `
      }
    </section>

    <!-- Floating Bottom Compare Tray (Only appears when >= 1 weapon is checked) -->
    ${
      comparedWeapons.length > 0
        ? `
      <div class="compare-tray" role="region" aria-label="Waffen-Vergleich">
        <div class="compare-tray-items">
          ${comparedWeapons
            .map(
              (w) => `
            <span class="compare-tray-chip">
              ${renderThumb(w.imageUrl, w.name, 'weapon', 'thumb-chip')}
              <span class="truncate" style="max-width:120px;font-weight:600;">${esc(w.name)}</span>
              <button type="button" class="compare-tray-remove" data-action="toggle-compare-weapon" data-weapon-id="${esc(w.idLower)}" title="Entfernen" aria-label="${esc(w.name)} entfernen">${icon('x', 11)}</button>
            </span>
          `
            )
            .join('')}
          ${
            comparedWeapons.length < 2
              ? `<span class="muted" style="font-size:11px;">Noch 1 Waffe anhaken…</span>`
              : ''
          }
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
          <button type="button" class="btn btn-secondary btn-sm" data-action="clear-compare-weapons">Leeren</button>
          <button
            type="button"
            class="btn btn-primary btn-sm"
            ${comparedWeapons.length < 2 ? 'disabled' : ''}
            data-action="open-compare"
            data-compare-mode="weapons"
          >
            ${icon('scale', 13)}
            <span>${comparedWeapons.length} Waffen vergleichen</span>
          </button>
        </div>
      </div>
    `
        : ''
    }
  `;
}
