export const SWAY_ATTRIBUTES = new Set([
  'Character.AimSwaySpeedMultiplier',
  'Character.AimSwayHorizontalMovementMultiplier',
  'Character.AimSwayVerticalMovementMultiplier',
  'Character.AimSwayScaleMultiplier',
  'Character.WeaponSway.TranslationStabilizationMultiplier',
  'Character.WeaponSway.RotationStabilizationMultiplier',
  'Character.WeaponSway.StabilizationTimeMultiplier',
]);

export const ATTACHMENT_COMPARE_BASE_ADS = 0.72;

export const DEFAULT_WEIGHTS = {
  verticalRecoil: 25,
  horizontalRecoil: 25,
  spread: 25,
  adsTime: 25,
  equipSpeed: 0,
  sway: 0,
  valueFocus: 0,
};

export const DEFAULT_FILTERS = {
  sightZoom: 'any',
  forceSuppressor: false,
  maxModBudget: 20000,
  roleFilter: 'Alle',
  maxLevel: 100,
};

export const AUTO_BUILD_PRESETS = [
  {
    id: 'best_overall',
    label: 'Best Overall',
    shortDesc: 'Beste Gesamt-Performance über alle Slots',
    mode: 'max_net_gain',
    weights: {
      verticalRecoil: 25,
      horizontalRecoil: 25,
      spread: 25,
      adsTime: 25,
      equipSpeed: 0,
      sway: 0,
      valueFocus: 0,
    },
    filterPatch: { sightZoom: 'any', forceSuppressor: false },
  },
  {
    id: 'laser',
    label: 'Laser',
    shortDesc: 'Minimaler Rückstoß & maximale Kontrolle',
    mode: 'weighted',
    weights: {
      verticalRecoil: 55,
      horizontalRecoil: 25,
      spread: 15,
      adsTime: 5,
      equipSpeed: 0,
      sway: 0,
      valueFocus: 0,
    },
    filterPatch: { forceSuppressor: false },
  },
  {
    id: 'run_and_gun',
    label: 'Run & Gun',
    shortDesc: 'Schnelles ADS & wendiges Nahkampf-Handling',
    mode: 'weighted',
    weights: {
      verticalRecoil: 15,
      horizontalRecoil: 10,
      spread: 15,
      adsTime: 60,
      equipSpeed: 0,
      sway: 0,
      valueFocus: 0,
    },
    filterPatch: { sightZoom: 'short', forceSuppressor: false },
  },
  {
    id: 'stealth',
    label: 'Stealth',
    shortDesc: 'Schallgedämpft mit gutem ADS- & Recoil-Ausgleich',
    mode: 'weighted',
    weights: {
      verticalRecoil: 30,
      horizontalRecoil: 15,
      spread: 20,
      adsTime: 35,
      equipSpeed: 0,
      sway: 0,
      valueFocus: 0,
    },
    filterPatch: { forceSuppressor: true },
  },
];

export function collectAllModifiers(att) {
  const combined = [...(att.modifiers ?? [])];
  const seen = new Set(combined.map((m) => `${m.attribute}|${m.op}|${m.value}`));
  for (const cm of att.characterModifiers ?? []) {
    const key = `${cm.attribute}|${cm.op}|${cm.value}`;
    if (!seen.has(key)) {
      seen.add(key);
      combined.push(cm);
    }
  }
  return combined;
}

function applyOp(current, op, value) {
  if (op === 'override') return value;
  if (op === 'add') return current + value;
  return current * value;
}

export function getDefaultLoadout(weapon) {
  const defaultMag = weapon.defaultMagazineId
    ? weapon.compatibleSlots.magazine.find((m) => m.idLower === weapon.defaultMagazineId) ?? null
    : null;
  return { sight: null, muzzle: null, underbarrel: null, magazine: defaultMag };
}

export function calculateLoadoutStats(weapon, loadout) {
  let vertMult = 1;
  let horizMult = 1;
  let spreadMult = 1;
  let aimTimeMult = 1;
  let aimTimeAdd = 0;
  let equipSpeedMult = 1;
  const swayMap = new Map();

  let attachmentsPrice = 0;
  let attachmentsWeight = 0;
  let zoom = null;
  let magazineCapacity = weapon.defaultMagCapacity;
  let isSuppressed = false;

  const equipped = [loadout.sight, loadout.muzzle, loadout.underbarrel, loadout.magazine].filter(
    Boolean
  );

  for (const att of equipped) {
    if (att.slotKey !== 'magazine' || weapon.defaultMagazineId !== att.idLower) {
      attachmentsPrice += att.price ?? 0;
    }
    attachmentsWeight += att.weight ?? 0;
    if (att.slotKey === 'sight' && att.zoom !== null) zoom = att.zoom;
    if (att.slotKey === 'magazine' && att.magazineCapacity !== null) {
      magazineCapacity = att.magazineCapacity;
    }
    if (att.isSuppressor) isSuppressed = true;

    for (const mod of collectAllModifiers(att)) {
      const { attribute, op, value } = mod;
      if (typeof value !== 'number' || Number.isNaN(value)) continue;
      if (attribute === 'Weapon.VerticalRecoilMultiplier') {
        vertMult = applyOp(vertMult, op, value);
      } else if (attribute === 'Weapon.HorizontalRecoilMultiplier') {
        horizMult = applyOp(horizMult, op, value);
      } else if (attribute === 'Weapon.SpreadMultiplier') {
        spreadMult = applyOp(spreadMult, op, value);
      } else if (attribute === 'Weapon.AimTime') {
        if (op === 'add') aimTimeAdd += value;
        else if (op === 'override') aimTimeMult = value / Math.max(0.05, weapon.effectiveAdsBase);
        else aimTimeMult *= value;
      } else if (attribute === 'Weapon.EquipSpeedMultiplier') {
        equipSpeedMult = applyOp(equipSpeedMult, op, value);
      } else if (SWAY_ATTRIBUTES.has(attribute)) {
        const prev = swayMap.get(attribute) ?? 1;
        swayMap.set(attribute, applyOp(prev, op, value));
      }
    }
  }

  let swayMult = 1;
  if (swayMap.size > 0) {
    let sum = 0;
    for (const val of swayMap.values()) sum += val;
    swayMult = sum / swayMap.size;
  }

  const baseAds = Math.max(0.05, weapon.effectiveAdsBase);
  const finalAdsTime = Math.max(0.05, baseAds * aimTimeMult + aimTimeAdd);
  const adsTimePct = (finalAdsTime / baseAds - 1) * 100;

  const weaponPrice = weapon.price ?? 0;
  const weaponWeight = weapon.weight ?? 0;
  const verticalRecoilPct = (vertMult - 1) * 100;
  const horizontalRecoilPct = (horizMult - 1) * 100;
  const spreadPct = (spreadMult - 1) * 100;
  const equipSpeedPct = (equipSpeedMult - 1) * 100;
  const swayPct = (swayMult - 1) * 100;

  const netStatGainPct =
    -verticalRecoilPct - horizontalRecoilPct - spreadPct - adsTimePct + equipSpeedPct - swayPct;

  return {
    verticalRecoilMult: vertMult,
    verticalRecoilPct,
    horizontalRecoilMult: horizMult,
    horizontalRecoilPct,
    spreadMult,
    spreadPct,
    aimTimeMult,
    aimTimeAdd,
    adsTimePct,
    finalAdsTime,
    equipSpeedMult,
    equipSpeedPct,
    swayMult,
    swayPct,
    netStatGainPct,
    zoom,
    magazineCapacity,
    isSuppressed,
    weaponPrice,
    attachmentsPrice,
    totalPrice: weaponPrice + attachmentsPrice,
    weaponWeight,
    attachmentsWeight,
    totalWeight: weaponWeight + attachmentsWeight,
  };
}

export function calculateAttachmentStats(att, baseAdsRef = ATTACHMENT_COMPARE_BASE_ADS) {
  let vertMult = 1;
  let horizMult = 1;
  let spreadMult = 1;
  let aimTimeMult = 1;
  let aimTimeAdd = 0;
  let equipSpeedMult = 1;
  const swayMap = new Map();

  for (const mod of collectAllModifiers(att)) {
    const { attribute, op, value } = mod;
    if (typeof value !== 'number' || Number.isNaN(value)) continue;
    if (attribute === 'Weapon.VerticalRecoilMultiplier') {
      vertMult = applyOp(vertMult, op, value);
    } else if (attribute === 'Weapon.HorizontalRecoilMultiplier') {
      horizMult = applyOp(horizMult, op, value);
    } else if (attribute === 'Weapon.SpreadMultiplier') {
      spreadMult = applyOp(spreadMult, op, value);
    } else if (attribute === 'Weapon.AimTime') {
      if (op === 'add') aimTimeAdd += value;
      else if (op === 'override') aimTimeMult = value / Math.max(0.05, baseAdsRef);
      else aimTimeMult *= value;
    } else if (attribute === 'Weapon.EquipSpeedMultiplier') {
      equipSpeedMult = applyOp(equipSpeedMult, op, value);
    } else if (SWAY_ATTRIBUTES.has(attribute)) {
      const prev = swayMap.get(attribute) ?? 1;
      swayMap.set(attribute, applyOp(prev, op, value));
    }
  }

  let swayMult = 1;
  if (swayMap.size > 0) {
    let sum = 0;
    for (const val of swayMap.values()) sum += val;
    swayMult = sum / swayMap.size;
  }

  const refAds = Math.max(0.05, baseAdsRef);
  const adsTimePct = ((refAds * aimTimeMult + aimTimeAdd) / refAds - 1) * 100;

  return {
    verticalRecoilPct: (vertMult - 1) * 100,
    horizontalRecoilPct: (horizMult - 1) * 100,
    spreadPct: (spreadMult - 1) * 100,
    adsTimePct,
    adsTimeAddSec: aimTimeAdd,
    equipSpeedPct: (equipSpeedMult - 1) * 100,
    swayPct: (swayMult - 1) * 100,
  };
}

export function getAttachmentBadges(att, weapon) {
  if (!att) return [{ label: 'Werkstandard', sentiment: 'neutral' }];
  const badges = [];

  if (att.isSuppressor) badges.push({ label: 'Schallgedämpft', sentiment: 'positive' });
  if (att.slotKey === 'sight' && att.zoom !== null) {
    badges.push({
      label: att.zoomRangeLabel ? `${att.zoomRangeLabel} Zoom` : `${att.zoom}x Zoom`,
      sentiment: 'neutral',
    });
  }
  if (att.slotKey === 'magazine' && att.magazineCapacity !== null) {
    const diff = att.magazineCapacity - weapon.defaultMagCapacity;
    badges.push({
      label: `${att.magazineCapacity} Schuss`,
      sentiment: diff > 0 ? 'positive' : diff < 0 ? 'negative' : 'neutral',
    });
  }
  if (att.type === 'Bipod') {
    badges.push({ label: 'Zweibein (Liegend-Stabilität)', sentiment: 'positive' });
  }

  const isolated = calculateAttachmentStats(att, weapon.effectiveAdsBase);
  const pushPct = (val, label, lowerIsBetter) => {
    const rounded = Math.round(val);
    if (rounded === 0) return;
    const isGood = lowerIsBetter ? rounded < 0 : rounded > 0;
    badges.push({
      label: `${rounded > 0 ? '+' : ''}${rounded}% ${label}`,
      sentiment: isGood ? 'positive' : 'negative',
    });
  };

  pushPct(isolated.verticalRecoilPct, 'Vert. Recoil', true);
  pushPct(isolated.horizontalRecoilPct, 'Horiz. Recoil', true);
  pushPct(isolated.spreadPct, 'Spread', true);
  pushPct(isolated.adsTimePct, 'ADS', true);
  pushPct(isolated.equipSpeedPct, 'Equip Speed', false);
  pushPct(isolated.swayPct, 'Sway', true);

  if (badges.length === 0) {
    badges.push({ label: 'Keine Stat-Modifikatoren', sentiment: 'neutral' });
  }
  return badges;
}

function passesUnlockFilter(att, roleFilter, maxLevel) {
  if (!att.unlock) return true;
  if (roleFilter !== 'Alle' && att.unlock.role.toLowerCase() !== roleFilter.toLowerCase()) {
    return false;
  }
  return att.unlock.level <= maxLevel;
}

function passesZoomFilter(att, zoomFilter) {
  if (zoomFilter === 'any') return true;
  const z = att.zoom ?? 1.2;
  if (zoomFilter === 'short') return z <= 1.3;
  if (zoomFilter === 'mid') return z >= 1.4 && z <= 3.5;
  return z >= 4;
}

function evaluateSingleMod(att, weapon) {
  if (!att) return { vert: 1, horiz: 1, spread: 1, ads: 1, equip: 1, sway: 1, price: 0 };
  const iso = calculateAttachmentStats(att, weapon.effectiveAdsBase);
  const isDefaultMag = att.slotKey === 'magazine' && weapon.defaultMagazineId === att.idLower;
  return {
    vert: 1 + iso.verticalRecoilPct / 100,
    horiz: 1 + iso.horizontalRecoilPct / 100,
    spread: 1 + iso.spreadPct / 100,
    ads: Math.max(0.1, 1 + iso.adsTimePct / 100),
    equip: 1 + iso.equipSpeedPct / 100,
    sway: 1 + iso.swayPct / 100,
    price: isDefaultMag ? 0 : att.price ?? 0,
  };
}

function normalizeScore(val, min, max, lowerIsBetter) {
  if (Math.abs(max - min) < 1e-6) return 0.5;
  const ratio = (val - min) / (max - min);
  return lowerIsBetter ? 1 - ratio : ratio;
}

export function optimizeLoadout(weapon, weights, filters, mode = 'weighted') {
  const start = performance.now();
  const warnings = [];
  const emptyLoadout = getDefaultLoadout(weapon);

  if (weapon.unableToEquipAttachments) {
    return {
      optimalLoadout: emptyLoadout,
      stats: calculateLoadoutStats(weapon, emptyLoadout),
      rankedOptions: { sight: [], muzzle: [], underbarrel: [], magazine: [] },
      warnings: [
        `${weapon.name} besitzt laut Spieldaten keine modifizierbaren Attachment-Slots.`,
      ],
      computeMs: Math.max(0.1, performance.now() - start),
      combinationsEvaluated: 0,
    };
  }

  const wVert = weights.verticalRecoil / 100;
  const wHoriz = weights.horizontalRecoil / 100;
  const wSpread = weights.spread / 100;
  const wAds = weights.adsTime / 100;
  const wEquip = weights.equipSpeed / 100;
  const wSway = weights.sway / 100;
  const wValue = weights.valueFocus / 100;
  const weightSum = Math.max(0.001, wVert + wHoriz + wSpread + wAds + wEquip + wSway);

  const availSights = weapon.compatibleSlots.sight.filter((a) =>
    passesUnlockFilter(a, filters.roleFilter, filters.maxLevel)
  );
  let filteredSights = availSights.filter((a) => passesZoomFilter(a, filters.sightZoom));
  if (availSights.length > 0 && filteredSights.length === 0) {
    warnings.push(
      'Keine Optik mit dem gewählten Zoom-Filter verfügbar – zeige alle kompatiblen Optiken.'
    );
    filteredSights = availSights;
  }

  const availMuzzles = weapon.compatibleSlots.muzzle.filter((a) =>
    passesUnlockFilter(a, filters.roleFilter, filters.maxLevel)
  );
  let filteredMuzzles = availMuzzles;
  let enforcedSuppressor = false;
  if (filters.forceSuppressor) {
    const sup = availMuzzles.filter((a) => a.isSuppressor);
    if (sup.length > 0) {
      filteredMuzzles = sup;
      enforcedSuppressor = true;
    } else {
      warnings.push(
        `Für ${weapon.name} ist unter den aktuellen Filtern kein kompatibler Schalldämpfer verfügbar.`
      );
    }
  }

  const availUnder = weapon.compatibleSlots.underbarrel.filter((a) =>
    passesUnlockFilter(a, filters.roleFilter, filters.maxLevel)
  );
  const availMags = weapon.compatibleSlots.magazine.filter((a) =>
    passesUnlockFilter(a, filters.roleFilter, filters.maxLevel)
  );

  const allowedCandidates = {
    sight:
      filteredSights.length > 0
        ? filters.sightZoom === 'any'
          ? [...filteredSights, null]
          : [...filteredSights]
        : [null],
    muzzle:
      filteredMuzzles.length > 0
        ? enforcedSuppressor
          ? [...filteredMuzzles]
          : [...filteredMuzzles, null]
        : [null],
    underbarrel: availUnder.length > 0 ? [...availUnder, null] : [null],
    magazine: availMags.length > 0 ? [...availMags] : [null],
  };

  const evalCache = new Map();
  const getEval = (att) => {
    const key = att ? att.idLower : '__null__';
    let cached = evalCache.get(key);
    if (!cached) {
      cached = evaluateSingleMod(att, weapon);
      evalCache.set(key, cached);
    }
    return cached;
  };

  const rankedOptions = { sight: [], muzzle: [], underbarrel: [], magazine: [] };

  for (const slot of ['sight', 'muzzle', 'underbarrel', 'magazine']) {
    const allInSlot =
      slot === 'magazine'
        ? weapon.compatibleSlots.magazine.length > 0
          ? [...weapon.compatibleSlots.magazine]
          : [null]
        : weapon.compatibleSlots[slot].length > 0
          ? [...weapon.compatibleSlots[slot], null]
          : [null];

    const evals = allInSlot.map((a) => getEval(a));
    const minMax = (fn) => {
      const vals = evals.map(fn);
      return { min: Math.min(...vals), max: Math.max(...vals) };
    };

    const rVert = minMax((e) => e.vert);
    const rHoriz = minMax((e) => e.horiz);
    const rSpread = minMax((e) => e.spread);
    const rAds = minMax((e) => e.ads);
    const rEquip = minMax((e) => e.equip);
    const rSway = minMax((e) => e.sway);
    const rPrice = minMax((e) => e.price);

    const scored = allInSlot.map((att, idx) => {
      const ev = evals[idx];
      const baseScore =
        (wVert * normalizeScore(ev.vert, rVert.min, rVert.max, true) +
          wHoriz * normalizeScore(ev.horiz, rHoriz.min, rHoriz.max, true) +
          wSpread * normalizeScore(ev.spread, rSpread.min, rSpread.max, true) +
          wAds * normalizeScore(ev.ads, rAds.min, rAds.max, true) +
          wEquip * normalizeScore(ev.equip, rEquip.min, rEquip.max, false) +
          wSway * normalizeScore(ev.sway, rSway.min, rSway.max, true)) /
        weightSum;
      const pricePenalty = normalizeScore(ev.price, rPrice.min, rPrice.max, false);
      let finalScore = baseScore - wValue * 0.45 * pricePenalty;

      if (slot === 'sight' && att && filters.sightZoom !== 'any' && passesZoomFilter(att, filters.sightZoom)) {
        finalScore += 0.15;
      }
      if (slot === 'muzzle' && att && filters.forceSuppressor && att.isSuppressor) {
        finalScore += 0.25;
      }
      return { attachment: att, score: finalScore, badges: getAttachmentBadges(att, weapon) };
    });

    scored.sort((a, b) => b.score - a.score);
    rankedOptions[slot] = scored;
  }

  const pickTop = (slot, limit) => {
    const allowedSet = new Set(allowedCandidates[slot].map((a) => (a ? a.idLower : '__null__')));
    const ordered = rankedOptions[slot]
      .filter((r) => allowedSet.has(r.attachment ? r.attachment.idLower : '__null__'))
      .map((r) => r.attachment);
    if (ordered.length <= limit) return ordered;

    const top = ordered.slice(0, limit - 2);
    const seen = new Set(top.map((a) => (a ? a.idLower : '__null__')));
    const cheapest = [...ordered].sort((a, b) => getEval(a).price - getEval(b).price);
    for (const att of cheapest) {
      const key = att ? att.idLower : '__null__';
      if (!seen.has(key)) {
        top.push(att);
        seen.add(key);
        if (top.length >= limit) break;
      }
    }
    return top;
  };

  const candMuzzle = pickTop('muzzle', mode === 'max_net_gain' ? 16 : 12);
  const candUnder = pickTop('underbarrel', mode === 'max_net_gain' ? 16 : 12);
  const candSight = pickTop('sight', mode === 'max_net_gain' ? 12 : 8);
  const candMag = pickTop('magazine', 8);

  const combos = [];
  let minVert = Infinity,
    maxVert = -Infinity;
  let minHoriz = Infinity,
    maxHoriz = -Infinity;
  let minSpread = Infinity,
    maxSpread = -Infinity;
  let minAds = Infinity,
    maxAds = -Infinity;
  let minEquip = Infinity,
    maxEquip = -Infinity;
  let minSway = Infinity,
    maxSway = -Infinity;
  let minPrice = Infinity,
    maxPrice = -Infinity;

  const enumerate = (budgetLimit) => {
    combos.length = 0;
    minVert = Infinity;
    maxVert = -Infinity;
    minHoriz = Infinity;
    maxHoriz = -Infinity;
    minSpread = Infinity;
    maxSpread = -Infinity;
    minAds = Infinity;
    maxAds = -Infinity;
    minEquip = Infinity;
    maxEquip = -Infinity;
    minSway = Infinity;
    maxSway = -Infinity;
    minPrice = Infinity;
    maxPrice = -Infinity;

    for (const m of candMuzzle) {
      const em = getEval(m);
      if (em.price > budgetLimit) continue;
      for (const u of candUnder) {
        const eu = getEval(u);
        if (em.price + eu.price > budgetLimit) continue;
        for (const s of candSight) {
          const es = getEval(s);
          if (em.price + eu.price + es.price > budgetLimit) continue;
          for (const g of candMag) {
            const eg = getEval(g);
            const price = em.price + eu.price + es.price + eg.price;
            if (price > budgetLimit) continue;

            const vert = em.vert * eu.vert * es.vert * eg.vert;
            const horiz = em.horiz * eu.horiz * es.horiz * eg.horiz;
            const spread = em.spread * eu.spread * es.spread * eg.spread;
            const ads = em.ads * eu.ads * es.ads * eg.ads;
            const equip = em.equip * eu.equip * es.equip * eg.equip;
            const sway = em.sway * eu.sway * es.sway * eg.sway;

            if (vert < minVert) minVert = vert;
            if (vert > maxVert) maxVert = vert;
            if (horiz < minHoriz) minHoriz = horiz;
            if (horiz > maxHoriz) maxHoriz = horiz;
            if (spread < minSpread) minSpread = spread;
            if (spread > maxSpread) maxSpread = spread;
            if (ads < minAds) minAds = ads;
            if (ads > maxAds) maxAds = ads;
            if (equip < minEquip) minEquip = equip;
            if (equip > maxEquip) maxEquip = equip;
            if (sway < minSway) minSway = sway;
            if (sway > maxSway) maxSway = sway;
            if (price < minPrice) minPrice = price;
            if (price > maxPrice) maxPrice = price;

            combos.push({
              muzzle: m,
              underbarrel: u,
              sight: s,
              magazine: g,
              vert,
              horiz,
              spread,
              ads,
              equip,
              sway,
              price,
            });
          }
        }
      }
    }
  };

  enumerate(filters.maxModBudget);
  if (combos.length === 0) {
    warnings.push(
      `Kein Loadout innerhalb des Mod-Budgets von $${filters.maxModBudget.toLocaleString('de-DE')} möglich – zeige günstigste gültige Kombination.`
    );
    enumerate(Number.MAX_SAFE_INTEGER);
  }

  let best = null;
  let bestScore = -Infinity;

  for (const combo of combos) {
    let score;
    if (mode === 'max_net_gain') {
      score =
        (1 - combo.vert) * 100 +
        (1 - combo.horiz) * 100 +
        (1 - combo.spread) * 100 +
        (1 - combo.ads) * 100 +
        (combo.equip - 1) * 100 +
        (1 - combo.sway) * 100;
    } else {
      const nVert = normalizeScore(combo.vert, minVert, maxVert, true);
      const nHoriz = normalizeScore(combo.horiz, minHoriz, maxHoriz, true);
      const nSpread = normalizeScore(combo.spread, minSpread, maxSpread, true);
      const nAds = normalizeScore(combo.ads, minAds, maxAds, true);
      const nEquip = normalizeScore(combo.equip, minEquip, maxEquip, false);
      const nSway = normalizeScore(combo.sway, minSway, maxSway, true);
      const nPrice = normalizeScore(combo.price, minPrice, maxPrice, false);

      const weighted =
        (wVert * nVert +
          wHoriz * nHoriz +
          wSpread * nSpread +
          wAds * nAds +
          wEquip * nEquip +
          wSway * nSway) /
        weightSum;
      const sightBonus = combo.sight !== null && filters.maxModBudget > 0 ? 0.04 : 0;
      const adsBonus = wAds >= 0.5 && combo.ads <= 1 ? 0.03 * wAds : 0;
      score = weighted - wValue * 0.55 * nPrice + sightBonus + adsBonus;
    }

    if (score > bestScore) {
      bestScore = score;
      best = combo;
    }
  }

  const optimalLoadout = best
    ? {
        sight: best.sight,
        muzzle: best.muzzle,
        underbarrel: best.underbarrel,
        magazine: best.magazine,
      }
    : emptyLoadout;

  return {
    optimalLoadout,
    stats: calculateLoadoutStats(weapon, optimalLoadout),
    rankedOptions,
    warnings,
    computeMs: Math.max(0.1, performance.now() - start),
    combinationsEvaluated: combos.length,
  };
}

export function formatPrice(price, fallbackUnlockCost = null) {
  if (price !== null && price !== undefined) {
    return `$${Math.round(price).toLocaleString('de-DE')}`;
  }
  if (typeof fallbackUnlockCost === 'number' && fallbackUnlockCost > 0) {
    return `Unlock $${Math.round(fallbackUnlockCost).toLocaleString('de-DE')}`;
  }
  return 'Standard ($0)';
}

export function formatWeight(kg) {
  return `${Number(kg).toFixed(2).replace('.', ',')} kg`;
}

export function formatPct(pct) {
  const rounded = Math.round(pct * 10) / 10;
  if (Math.abs(rounded) < 0.05) return '0%';
  const formatted = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(1).replace('.', ',');
  return `${rounded > 0 ? '+' : ''}${formatted}%`;
}

export function formatMoa(moa) {
  return `${Number(moa).toFixed(2).replace('.', ',')} MOA`;
}
