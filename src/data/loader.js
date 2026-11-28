import { loadIconsPack, resolveBundledIcon } from './icons.js?v=13';

export const API_BASE_URL = 'https://warpuppies.github.io/wardogs-data/v1';

export const API_ENDPOINTS = {
  items: `${API_BASE_URL}/items.json`,
  attachments: `${API_BASE_URL}/attachments.json`,
  weapons: `${API_BASE_URL}/weapons.json`,
  ammo: `${API_BASE_URL}/ammo.json`,
  compatibility: `${API_BASE_URL}/csv/weapon-compatibility.csv`,
};

export const CATEGORY_ORDER = ['AR', 'SMG', 'DMR', 'LMG', 'Sniper', 'Shotgun', 'Pistol'];

const CALIBER_MUZZLE_TOKENS = {
  '556mm': ['556'],
  '545mm': ['545'],
  '9mm': ['9mm'],
  '308win': ['308'],
  '762x54mm': ['762x54mm'],
  '762mm': ['762x39mm'],
  '650': ['650'],
  '45acp': ['45acp', '45'],
  '50cal': ['50cal'],
  '12g': ['12g'],
};

const NO_GENERIC_MUZZLE_WEAPONS = new Set([
  'a91',
  'kh2002',
  'wepn_033',
  'mp43',
  'judge',
  'mosin',
  'glock17',
  'wepn_027',
  'wepn_031',
  'wepn_032',
]);

const PLACEHOLDER_MUZZLE_IDS = new Set(['id.item.muzl_064']);

/**
 * Verified weapon compatibility for the 4 generic `Item.Attachment.Muzzle.Suppressor` items,
 * since `weapon-compatibility.csv` does not include Muzzle rows.
 * - MZL_04 (GOL Multi-Caliber, Recon): Sniper & DMR rifles
 * - MZL_05 (SG Multi-Caliber, Medic): SMGs & Pistols
 * - MZL_06 (12 Gauge, Support): M500 Shotgun
 * - MZL_07 (AR Multi-Caliber, Assault): M4, T-21, Galil, FAL, M249 SAW
 */
const MULTI_CALIBER_SUPPRESSOR_FITS = {
  'id.item.mzl_04': new Set(['sr_04', 'rfb', 'mk22', 'mosin', 'sks', 'sv98', 'svdm']),
  'id.item.mzl_05': new Set([
    'mp9',
    'glock17',
    'wepn_032',
    'wepn_026',
    'wepn_028',
    'wepn_031',
    'smg_03',
    'vector',
  ]),
  'id.item.mzl_06': new Set(['m500']),
  'id.item.mzl_07': new Set(['wepn_030', 'wepn_029', 'm249', 'm4', 'tar21']),
};

function getVendorPrice(item) {
  if (!item || !Array.isArray(item.vendor) || item.vendor.length === 0) return null;
  const idLower = (item.id ?? '').toLowerCase();
  const exact = item.vendor.find((v) => v.tag?.toLowerCase() === idLower);
  if (exact && typeof exact.price === 'number') return exact.price;
  const first = item.vendor[0];
  return typeof first?.price === 'number' ? first.price : null;
}

function resolveIconField(icon) {
  if (!icon || !icon.trim()) return { icon: null, imageUrl: null };
  const clean = icon.trim().replace(/^\/+/, '');
  return { icon: clean, imageUrl: resolveBundledIcon(clean) };
}

function extractZoom(att, name) {
  if (att.type !== 'Sight') return { zoom: null, rangeLabel: null };
  const rangeMatch = name.match(/(\d+(?:\.\d+)?)\s*x?\s*[-–]\s*(\d+(?:\.\d+)?)\s*x/i);
  const rangeLabel = rangeMatch ? `${rangeMatch[1]}x–${rangeMatch[2]}x` : null;

  const zoomMod = (att.modifiers ?? []).find((m) => m.attribute === 'Weapon.AdsZoomMultiplier');
  if (zoomMod && typeof zoomMod.value === 'number' && zoomMod.value > 0) {
    return { zoom: zoomMod.value, rangeLabel };
  }

  const singleMatch = name.match(/(\d+(?:\.\d+)?)\s*x/i);
  if (singleMatch) {
    const val = parseFloat(singleMatch[1]);
    if (!Number.isNaN(val) && val > 0) return { zoom: val, rangeLabel };
  }
  return { zoom: 1.2, rangeLabel };
}

function detectSuppressor(att, name, description) {
  if (att.type !== 'Muzzle') return false;
  if ((att.contexts ?? []).some((c) => c.toLowerCase().includes('suppressor'))) return true;
  const hay = `${name} ${att.name ?? ''} ${description}`.toLowerCase();
  return (
    hay.includes('suppressor') ||
    hay.includes('silencer') ||
    hay.includes('reduced sound profile') ||
    hay.includes('reduces sound profile') ||
    hay.includes('srd762') ||
    hay.includes('pbs-4') ||
    hay.includes('tgp-a') ||
    hay.includes('sl7i')
  );
}

function parseCompatibilityCsv(csvText) {
  const result = new Map();
  if (!csvText || !csvText.trim()) return result;

  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return result;

  const splitRow = (line) => {
    const cols = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cols.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    cols.push(cur.trim());
    return cols;
  };

  const headers = splitRow(lines[0]).map((h) => h.toLowerCase());
  const wIdx = headers.findIndex((h) => h === 'weapon_id' || h === 'weaponid');
  const sIdx = headers.findIndex((h) => h === 'slot' || h === 'slot_name');
  const iIdx = headers.findIndex((h) => h === 'item_id' || h === 'attachment_id' || h === 'itemid');
  const dIdx = headers.findIndex((h) => h === 'is_default' || h === 'default');
  if (wIdx === -1 || sIdx === -1 || iIdx === -1) return result;

  for (let r = 1; r < lines.length; r++) {
    const cols = splitRow(lines[r]);
    if (cols.length <= Math.max(wIdx, sIdx, iIdx)) continue;
    const weaponIdLower = cols[wIdx].toLowerCase();
    const slot = cols[sIdx];
    const itemIdLower = cols[iIdx].toLowerCase();
    const isDefault = dIdx !== -1 && cols[dIdx].toLowerCase() === 'true';

    if (!result.has(weaponIdLower)) result.set(weaponIdLower, new Map());
    const slotMap = result.get(weaponIdLower);
    if (!slotMap.has(slot)) slotMap.set(slot, []);
    slotMap.get(slot).push({ itemIdLower, isDefault });
  }
  return result;
}

function mapAttachmentTypeToSlot(type) {
  switch (type) {
    case 'Sight':
      return 'sight';
    case 'Muzzle':
      return 'muzzle';
    case 'Grip':
    case 'Bipod':
      return 'underbarrel';
    case 'Magazine':
      return 'magazine';
    default:
      return null;
  }
}

function detectWeaponCategory(item) {
  if (!item || item.developer) return null;
  for (const tag of item.tags ?? []) {
    if (tag.startsWith('Item.Archetype.')) {
      const cat = tag.slice(15);
      if (CATEGORY_ORDER.includes(cat)) return cat;
    }
  }
  const sub = (item.subtitle ?? '').toLowerCase();
  if (sub.includes('assault rifle')) return 'AR';
  if (sub.includes('submachine') || sub.includes('smg')) return 'SMG';
  if (sub.includes('marksman') || sub.includes('dmr')) return 'DMR';
  if (sub.includes('machine gun') || sub.includes('lmg')) return 'LMG';
  if (sub.includes('sniper')) return 'Sniper';
  if (sub.includes('shotgun')) return 'Shotgun';
  if (sub.includes('pistol') || sub.includes('revolver') || sub.includes('handgun')) return 'Pistol';
  return null;
}

function resolveCaliberDamages(calibers, projectiles, category) {
  const details = [];
  for (const cal of calibers) {
    const key = `item.caliber.${cal.toLowerCase()}`;
    const exact = projectiles.find(
      (p) => p.id?.toLowerCase() === key && typeof p.damage === 'number'
    );
    const matched =
      exact ??
      projectiles.find(
        (p) => p.id?.toLowerCase().startsWith(`${key}.`) && typeof p.damage === 'number'
      );

    if (matched && typeof matched.damage === 'number' && matched.id) {
      const isPellet =
        cal.toLowerCase().includes('buck') ||
        (matched.damageType ?? '').toLowerCase().includes('buck');
      const label = isPellet
        ? `${cal} (${matched.damage} / Pellet)`
        : matched.id.toLowerCase().includes('slug')
          ? `12g Slug (${matched.damage})`
          : `${cal} (${matched.damage})`;
      details.push({
        caliber: cal,
        projectileId: matched.id,
        damage: matched.damage,
        isPellet,
        label,
      });
    }
  }

  if (details.length === 0) return { primaryDamage: 30, details };
  if (category === 'Shotgun') {
    const slug = details.find((d) => !d.isPellet);
    if (slug) return { primaryDamage: slug.damage, details };
  }
  return { primaryDamage: details[0].damage, details };
}

function computeBaseRecoil(raw) {
  const pattern = raw.recoil?.pattern;
  const viewKick = raw.recoil?.viewKickMultiplier ?? 1;

  if (Array.isArray(pattern) && pattern.length > 0) {
    const avgY = pattern.reduce((acc, pt) => acc + Math.abs(pt.y ?? 0), 0) / pattern.length;
    const avgX = pattern.reduce((acc, pt) => acc + Math.abs(pt.x ?? 0), 0) / pattern.length;
    const afterYaw = raw.recoil?.afterPatternYaw
      ? (Math.abs(raw.recoil.afterPatternYaw[0]) + Math.abs(raw.recoil.afterPatternYaw[1])) / 2
      : 0;
    return {
      vertical: Math.max(0.05, avgY * viewKick),
      horizontal: Math.max(0.02, avgX * 0.7 + afterYaw * 0.3),
      estimated: false,
    };
  }

  const hasAfter = Boolean(raw.recoil?.afterPatternPitch || raw.recoil?.afterPatternYaw);
  const fallbackVert = raw.recoil?.afterPatternPitch
    ? (Math.abs(raw.recoil.afterPatternPitch[0]) + Math.abs(raw.recoil.afterPatternPitch[1])) / 2
    : 0.8;
  const fallbackHoriz = raw.recoil?.afterPatternYaw
    ? (Math.abs(raw.recoil.afterPatternYaw[0]) + Math.abs(raw.recoil.afterPatternYaw[1])) / 2
    : 0.25;

  return {
    vertical: fallbackVert * viewKick,
    horizontal: fallbackHoriz,
    estimated: !hasAfter,
  };
}

export function getCategoryFallbackAds(category) {
  switch (category) {
    case 'Pistol':
      return 0.28;
    case 'SMG':
      return 0.45;
    case 'Shotgun':
      return 0.55;
    case 'AR':
      return 0.72;
    case 'DMR':
      return 0.82;
    case 'LMG':
      return 0.95;
    case 'Sniper':
      return 1.05;
    default:
      return 0.72;
  }
}

function getCategoryFallbackRpm(category) {
  switch (category) {
    case 'Sniper':
      return 45;
    case 'Shotgun':
      return 80;
    case 'Pistol':
      return 400;
    default:
      return 600;
  }
}

function deriveDynamicCaliberTokens(calibers) {
  const tokens = new Set();
  for (const rawCal of calibers) {
    const c = rawCal.toLowerCase();
    const mapped = CALIBER_MUZZLE_TOKENS[c];
    if (mapped) mapped.forEach((t) => tokens.add(t));
    tokens.add(c);
    tokens.add(c.replace(/(mm|win)$/i, ''));
  }
  return tokens;
}

export function parseDataset(raw, source) {
  const gameBuild =
    raw.itemsJson.gameBuild ||
    raw.weaponsJson.gameBuild ||
    raw.attachmentsJson.gameBuild ||
    raw.ammoJson.gameBuild ||
    'Unbekannt';

  const rawItems = raw.itemsJson.items ?? [];
  const rawAttachments = raw.attachmentsJson.attachments ?? [];
  const rawWeapons = raw.weaponsJson.weapons ?? [];
  const rawProjectiles = raw.ammoJson.projectiles ?? [];

  const itemsById = new Map();
  for (const item of rawItems) {
    if (item?.id) itemsById.set(item.id.toLowerCase(), item);
  }

  const attachments = [];
  const attById = new Map();

  for (const att of rawAttachments) {
    if (!att?.id) continue;
    const idLower = att.id.toLowerCase();
    const item = itemsById.get(idLower);
    if (item?.developer) continue;

    const name = (item?.name?.trim() || att.name?.trim() || att.id).replace(/\u00a0/g, ' ');
    const contexts = att.contexts ?? [];
    const isEquippable = contexts.includes('Item.Context.Equippable');
    const description = item?.description ?? '';
    // Fix upstream items.json typo: Angled Tactical Foregrip (FGRP_017) mistakenly points to RVG Vertical (FGRP_006)
    const rawIconPath =
      idLower === 'id.item.fgrp_017' && item?.icon?.toLowerCase().includes('fgrp_006')
        ? 'UI/Shared/Icons/Vendor/Grips/T_UI_Vendor_FGRP_017.png'
        : item?.icon;
    const { icon, imageUrl } = resolveIconField(rawIconPath);
    const { zoom, rangeLabel } = extractZoom(att, name);

    const parsed = {
      id: att.id,
      idLower,
      name,
      type: att.type ?? 'Other',
      slotKey: mapAttachmentTypeToSlot(att.type),
      contexts,
      modifiers: att.modifiers ?? [],
      characterModifiers: att.characterModifiers ?? [],
      magazineCapacity: att.magazine?.capacity ?? null,
      magazineCalibers: (att.magazine?.calibers ?? []).map((c) => c.toLowerCase()),
      price: getVendorPrice(item),
      unlockCost: typeof item?.unlock?.cost === 'number' ? item.unlock.cost : null,
      weight: item?.weight ?? 0,
      unlock: item?.unlock ?? null,
      description,
      icon,
      imageUrl,
      isEquippable,
      isSuppressor: detectSuppressor(att, name, description),
      zoom,
      zoomRangeLabel: rangeLabel,
      gridSize: Array.isArray(item?.grid) && item.grid.length === 2 ? item.grid : null,
    };

    attachments.push(parsed);
    attById.set(idLower, parsed);
  }

  // Share resolved icon across attachments with identical names (e.g. QD-5 Suppressor MUZL_065 -> MUZL_058)
  const iconByAttName = new Map();
  for (const att of attachments) {
    if (att.imageUrl) {
      const key = `${att.type}:${att.name.toLowerCase()}`;
      if (!iconByAttName.has(key)) iconByAttName.set(key, { icon: att.icon, imageUrl: att.imageUrl });
    }
  }
  for (const att of attachments) {
    if (!att.imageUrl) {
      const shared = iconByAttName.get(`${att.type}:${att.name.toLowerCase()}`);
      if (shared) {
        att.icon = att.icon ?? shared.icon;
        att.imageUrl = shared.imageUrl;
      }
    }
  }

  const compatMap = parseCompatibilityCsv(raw.compatibilityCsv);
  const equippableMuzzles = attachments.filter(
    (a) => a.type === 'Muzzle' && a.isEquippable && !PLACEHOLDER_MUZZLE_IDS.has(a.idLower)
  );

  const weapons = [];

  for (const w of rawWeapons) {
    if (!w?.id) continue;
    const idLower = w.id.toLowerCase();
    const item = itemsById.get(idLower);
    const category = detectWeaponCategory(item);
    if (!category) continue;

    const name = (item?.name?.trim() || w.name?.trim() || w.id).replace(/\u00a0/g, ' ');
    const description = item?.description ?? '';
    const unableDesc = description.toLowerCase().includes('unable to equip attachments');
    const slots = w.slots ?? [];
    const csvSlots = compatMap.get(idLower);

    const slotVisible = new Map();
    for (const s of slots) {
      slotVisible.set(s.slot.toLowerCase(), !s.hidden);
    }

    const resolveSlot = (slotName, allowedTypes, requireEquippable) => {
      if (unableDesc || slotVisible.get(slotName.toLowerCase()) === false) return [];
      const seen = new Set();
      const list = [];

      for (const entry of csvSlots?.get(slotName) ?? []) {
        const att = attById.get(entry.itemIdLower);
        if (
          att &&
          allowedTypes.includes(att.type) &&
          (!requireEquippable || att.isEquippable) &&
          !seen.has(att.idLower)
        ) {
          seen.add(att.idLower);
          list.push(att);
        }
      }

      if (list.length === 0) {
        const slotDef = slots.find(
          (s) => s.slot.toLowerCase() === slotName.toLowerCase() && !s.hidden
        );
        if (slotDef) {
          const allowedIds = new Set((slotDef.items ?? []).map((x) => x.toLowerCase()));
          const blockedIds = new Set((slotDef.blockedItems ?? []).map((x) => x.toLowerCase()));
          const allowedCtx = new Set((slotDef.contexts ?? []).map((x) => x.toLowerCase()));
          const blockedCtx = new Set((slotDef.blockedContexts ?? []).map((x) => x.toLowerCase()));

          for (const att of attachments) {
            if (!allowedTypes.includes(att.type)) continue;
            if (requireEquippable && !att.isEquippable) continue;
            if (blockedIds.has(att.idLower)) continue;
            const ctxLower = att.contexts.map((c) => c.toLowerCase());
            if (ctxLower.some((c) => blockedCtx.has(c))) continue;
            const matchesId = allowedIds.has(att.idLower);
            const matchesCtx = allowedCtx.size > 0 && ctxLower.some((c) => allowedCtx.has(c));
            if ((matchesId || matchesCtx) && !seen.has(att.idLower)) {
              seen.add(att.idLower);
              list.push(att);
            }
          }
        }
      }
      return list;
    };

    const sights = resolveSlot('Sight', ['Sight'], true);
    const underbarrels = resolveSlot('Underbarrel', ['Grip', 'Bipod'], true);

    const weaponCalibers = w.calibers ?? [];
    const weaponCalibersLower = new Set(weaponCalibers.map((c) => c.toLowerCase()));

    const rawMags = [];
    const seenMag = new Set();
    let csvDefaultMagId = null;
    for (const entry of csvSlots?.get('Magazine') ?? []) {
      if (entry.isDefault) csvDefaultMagId = entry.itemIdLower;
      const att = attById.get(entry.itemIdLower);
      if (att && att.type === 'Magazine' && !seenMag.has(att.idLower)) {
        seenMag.add(att.idLower);
        rawMags.push(att);
      }
    }
    if (rawMags.length === 0) {
      const magSlot = slots.find((s) => s.slot.toLowerCase() === 'magazine');
      for (const id of magSlot?.items ?? []) {
        const att = attById.get(id.toLowerCase());
        if (att && !seenMag.has(att.idLower)) {
          seenMag.add(att.idLower);
          rawMags.push(att);
        }
      }
    }

    const slotDefaultMagId =
      slots.find((s) => s.slot.toLowerCase() === 'magazine')?.default?.toLowerCase() ??
      csvDefaultMagId;

    // 1) Cross-caliber legacy magazine filter (removes 545mm AR Extended Mag from 556mm M4/T-21)
    const caliberFilteredMags = rawMags.filter((mag) => {
      if (mag.magazineCalibers.length === 0 || weaponCalibersLower.size === 0) return true;
      return mag.magazineCalibers.some((mc) => weaponCalibersLower.has(mc));
    });

    // 2) Deduplicate unpriced 0-mod legacy duplicate magazines when a modern same-capacity mag exists
    const cleanMags = caliberFilteredMags.filter((mag) => {
      if (mag.idLower === slotDefaultMagId) return true;
      const isLegacyShell =
        mag.modifiers.length === 0 &&
        mag.characterModifiers.length === 0 &&
        mag.unlock === null &&
        (mag.price === null || mag.price <= 10);
      if (!isLegacyShell || mag.magazineCapacity === null) return true;

      const hasModernSameCap = caliberFilteredMags.some(
        (other) =>
          other.idLower !== mag.idLower &&
          other.magazineCapacity === mag.magazineCapacity &&
          (other.idLower === slotDefaultMagId ||
            other.unlock !== null ||
            other.modifiers.length > 0 ||
            (other.price !== null && other.price > 10))
      );
      return !hasModernSameCap;
    });

    const compatibleMags = unableDesc ? [] : cleanMags;

    // Muzzles: direct slot first, else dynamic caliber + weapon-ID matching
    let muzzles = resolveSlot('Muzzle', ['Muzzle'], true);
    if (muzzles.length === 0 && !unableDesc) {
      const shortId = w.id.replace(/^id\.item\./i, '').toLowerCase();
      const calTokens = deriveDynamicCaliberTokens(weaponCalibers);
      const allowGeneric =
        !NO_GENERIC_MUZZLE_WEAPONS.has(shortId) &&
        (sights.length > 0 || underbarrels.length > 0);

      const matched = [];
      for (const m of equippableMuzzles) {
        const muzzleTags = m.contexts
          .map((c) => c.toLowerCase())
          .filter((c) => c.startsWith('item.attachment.muzzle.'))
          .map((c) => c.slice(23));

        const explicitSupFits = MULTI_CALIBER_SUPPRESSOR_FITS[m.idLower];
        if (explicitSupFits) {
          if (explicitSupFits.has(shortId)) matched.push(m);
          continue;
        }

        if (muzzleTags.includes(shortId)) {
          matched.push(m);
        } else if (allowGeneric) {
          if (muzzleTags.some((t) => calTokens.has(t))) {
            matched.push(m);
          } else if (muzzleTags.length === 1 && muzzleTags[0] === 'suppressor') {
            // Fallback for any future generic multi-caliber suppressor added to the API
            const nm = m.name.toLowerCase();
            if (nm.includes('12 gauge')) {
              if (category === 'Shotgun') matched.push(m);
            } else if (nm.includes('ar multi-caliber')) {
              if (category === 'AR') matched.push(m);
            } else if (nm.includes('gol ')) {
              if (category === 'Sniper' || category === 'DMR') matched.push(m);
            } else if (nm.includes('sg ')) {
              if (category === 'SMG' || category === 'Pistol') matched.push(m);
            }
          }
        }
      }
      muzzles = matched;
    }

    const activeSlotCount =
      Number(sights.length > 0) +
      Number(muzzles.length > 0) +
      Number(underbarrels.length > 0) +
      Number(compatibleMags.length > 1);
    const unableToEquipAttachments = unableDesc || activeSlotCount === 0;

    const defaultMag =
      (slotDefaultMagId ? cleanMags.find((m) => m.idLower === slotDefaultMagId) : null) ||
      cleanMags.find((m) => m.contexts.some((c) => c.toLowerCase().includes('magazine.standard'))) ||
      cleanMags
        .slice()
        .sort((a, b) => (a.magazineCapacity ?? 30) - (b.magazineCapacity ?? 30))[0] ||
      null;

    const defaultMagCapacity =
      defaultMag?.magazineCapacity ??
      (category === 'Shotgun' ? 6 : category === 'Pistol' ? 15 : category === 'Sniper' ? 5 : 30);
    const maxMagCapacity = Math.max(
      defaultMagCapacity,
      ...cleanMags.map((m) => m.magazineCapacity ?? 0)
    );

    const { primaryDamage, details: caliberDamages } = resolveCaliberDamages(
      weaponCalibers,
      rawProjectiles,
      category
    );

    const rpmEstimated = typeof w.rpm !== 'number';
    const rpm = typeof w.rpm === 'number' ? w.rpm : getCategoryFallbackRpm(category);
    const dps = (primaryDamage * rpm) / 60;

    const { vertical, horizontal, estimated: recoilEstimated } = computeBaseRecoil(w);

    const adsTimeRaw = typeof w.adsTime === 'number' ? w.adsTime : null;
    const adsTimeOutlier = adsTimeRaw !== null && (adsTimeRaw > 2.5 || adsTimeRaw <= 0.01);
    const adsTime = adsTimeOutlier ? null : adsTimeRaw;
    const adsTimeEstimated = adsTime === null;
    const effectiveAdsBase = adsTime ?? getCategoryFallbackAds(category);

    const accuracyEstimated = typeof w.accuracy !== 'number';
    const accuracyMoa = typeof w.accuracy === 'number' ? w.accuracy : 1.0;

    const effectiveRangeEstimated = typeof w.effectiveRange !== 'number';
    const effectiveRange = typeof w.effectiveRange === 'number' ? w.effectiveRange : 300;

    const { icon, imageUrl } = resolveIconField(item?.icon);

    weapons.push({
      id: w.id,
      idLower,
      name,
      subtitle: item?.subtitle || category,
      description,
      category,
      fireModes: w.fireModes ?? ['SemiAutomatic'],
      rpm,
      rpmEstimated,
      calibers: weaponCalibers,
      caliberDamages,
      damage: primaryDamage,
      dps,
      muzzleVelocity: w.muzzleVelocity ?? 600,
      effectiveRange,
      effectiveRangeEstimated,
      damageFalloff: Array.isArray(w.damageFalloff) ? w.damageFalloff : [],
      accuracyMoa,
      accuracyEstimated,
      randomDeviation: typeof w.randomDeviation === 'number' ? w.randomDeviation : null,
      adsTime,
      adsTimeRaw,
      adsTimeEstimated,
      adsTimeOutlier,
      effectiveAdsBase,
      baseVerticalRecoil: vertical,
      baseHorizontalRecoil: horizontal,
      recoilEstimated,
      patternResetTime:
        typeof w.recoil?.patternResetTime === 'number' ? w.recoil.patternResetTime : null,
      shotgunChokeFactor:
        typeof w.shotgun?.chokeFactor === 'number' ? w.shotgun.chokeFactor : null,
      defaultMagCapacity,
      maxMagCapacity,
      price: getVendorPrice(item),
      unlockCost: typeof item?.unlock?.cost === 'number' ? item.unlock.cost : null,
      weight: item?.weight ?? 3,
      unlock: item?.unlock ?? null,
      icon,
      imageUrl,
      unableToEquipAttachments,
      compatibleSlots: {
        sight: sights,
        muzzle: muzzles,
        underbarrel: underbarrels,
        magazine: compatibleMags,
      },
      defaultMagazineId: defaultMag?.idLower ?? null,
    });
  }

  const orderMap = new Map(CATEGORY_ORDER.map((cat, idx) => [cat, idx]));
  weapons.sort((a, b) => {
    const diff = (orderMap.get(a.category) ?? 99) - (orderMap.get(b.category) ?? 99);
    return diff === 0 ? a.name.localeCompare(b.name, 'de') : diff;
  });

  return {
    gameBuild,
    source,
    loadedAt: new Date().toISOString(),
    weapons,
    attachments,
  };
}

export async function fetchLiveDataset() {
  const fetchOpts = { cache: 'no-store' };
  const [itemsRes, attRes, wepRes, ammoRes, compatRes] = await Promise.all([
    fetch(API_ENDPOINTS.items, fetchOpts),
    fetch(API_ENDPOINTS.attachments, fetchOpts),
    fetch(API_ENDPOINTS.weapons, fetchOpts),
    fetch(API_ENDPOINTS.ammo, fetchOpts),
    fetch(API_ENDPOINTS.compatibility, fetchOpts),
    loadIconsPack(),
  ]);

  if (!itemsRes.ok || !attRes.ok || !wepRes.ok || !ammoRes.ok || !compatRes.ok) {
    throw new Error(
      `API-Abruf fehlgeschlagen (HTTP ${itemsRes.status}/${attRes.status}/${wepRes.status}/${ammoRes.status}/${compatRes.status}).`
    );
  }

  const [itemsJson, attachmentsJson, weaponsJson, ammoJson, compatibilityCsv] = await Promise.all([
    itemsRes.json(),
    attRes.json(),
    wepRes.json(),
    ammoRes.json(),
    compatRes.text(),
  ]);

  return parseDataset(
    { itemsJson, attachmentsJson, weaponsJson, ammoJson, compatibilityCsv },
    'live'
  );
}

export async function loadLocalDatasetFiles(files) {
  await loadIconsPack();
  const parsed = {};

  for (const file of Array.from(files)) {
    const lower = file.name.toLowerCase();
    const text = await file.text();
    if (lower.endsWith('.csv') || lower.includes('compatibility')) {
      parsed.compatibilityCsv = text;
    } else if (lower.endsWith('.json')) {
      const obj = JSON.parse(text);
      if (Array.isArray(obj.items)) parsed.itemsJson = obj;
      else if (Array.isArray(obj.attachments)) parsed.attachmentsJson = obj;
      else if (Array.isArray(obj.weapons)) parsed.weaponsJson = obj;
      else if (Array.isArray(obj.projectiles)) parsed.ammoJson = obj;
    }
  }

  if (!parsed.itemsJson || !parsed.attachmentsJson || !parsed.weaponsJson) {
    throw new Error(
      'Bitte mindestens items.json, attachments.json und weapons.json auswählen (ammo.json & weapon-compatibility.csv optional empfohlen).'
    );
  }

  return parseDataset(
    {
      itemsJson: parsed.itemsJson,
      attachmentsJson: parsed.attachmentsJson,
      weaponsJson: parsed.weaponsJson,
      ammoJson: parsed.ammoJson ?? { projectiles: [] },
      compatibilityCsv: parsed.compatibilityCsv ?? '',
    },
    'local'
  );
}
