const byPath = new Map();
const byName = new Map();
let packPromise = null;

function stripExtension(pathStr) {
  return pathStr.replace(/\.(png|webp|jpe?g|svg)$/i, '');
}

function normalizePath(raw) {
  return stripExtension(raw.trim().replace(/\\/g, '/').replace(/^\/+/, '').toLowerCase());
}

function registerPackEntry(key, dataUri) {
  const norm = normalizePath(key);
  byPath.set(norm, dataUri);
  const uiIdx = norm.indexOf('ui/');
  if (uiIdx !== -1) {
    byPath.set(norm.slice(uiIdx), dataUri);
  }
  const slashIdx = norm.lastIndexOf('/');
  const baseName = slashIdx === -1 ? norm : norm.slice(slashIdx + 1);
  byName.set(baseName, dataUri);
}

export function loadIconsPack() {
  if (!packPromise) {
    if (typeof fetch !== 'function') {
      packPromise = Promise.resolve();
      return packPromise;
    }
    packPromise = fetch('./icons-pack.json?v=12')
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json();
        for (const [k, v] of Object.entries(data)) {
          if (typeof v === 'string' && v.startsWith('data:image/')) {
            registerPackEntry(k, v);
          }
        }
      })
      .catch(() => {});
  }
  return packPromise;
}

export function resolveBundledIcon(iconPath) {
  if (!iconPath || !iconPath.trim()) return null;
  const norm = normalizePath(iconPath);
  const direct = byPath.get(norm);
  if (direct) return direct;
  const uiIdx = norm.indexOf('ui/');
  if (uiIdx !== -1) {
    const sub = byPath.get(norm.slice(uiIdx));
    if (sub) return sub;
  }
  const slashIdx = norm.lastIndexOf('/');
  const baseName = slashIdx === -1 ? norm : norm.slice(slashIdx + 1);
  if (byName.has(baseName)) return byName.get(baseName);

  // Alias rescue: e.g. t_ui_muzl_037 -> t_ui_vendor_muzl_037, *_mzl_04_* -> t_ui_vendor_muzl_004
  const muzzleNum = baseName.match(/mu?zl[_-]?(\d+)/i);
  if (muzzleNum) {
    const padded = muzzleNum[1].padStart(3, '0');
    const hit =
      byName.get(`t_ui_vendor_muzl_${padded}`) ??
      byName.get(`t_ui_weapons_muzl_${padded}`) ??
      byName.get(`t_ui_vendor_mzl_${padded}`);
    if (hit) return hit;
  }

  const sightNum = baseName.match(/sght[_-]?(\d+)/i);
  if (sightNum) {
    const padded = sightNum[1].padStart(3, '0');
    const hit =
      byName.get(`t_ui_vendor_sght_${padded}`) ?? byName.get(`t_ui_weapons_sght_${padded}`);
    if (hit) return hit;
  }

  return null;
}

export function indexLocalIconFiles(files) {
  const localByPath = new Map();
  const localByName = new Map();
  const objectUrls = [];
  const fileArr = Array.from(files);

  let folderName = 'Lokaler Ordner';
  if (fileArr.length > 0 && fileArr[0].webkitRelativePath?.includes('/')) {
    folderName = fileArr[0].webkitRelativePath.split('/')[0];
  }

  for (const file of fileArr) {
    if (!/\.(png|webp|jpe?g|svg)$/i.test(file.name)) continue;
    const url = URL.createObjectURL(file);
    objectUrls.push(url);
    const relPath = normalizePath(file.webkitRelativePath || file.name);
    localByPath.set(relPath, url);
    const uiIdx = relPath.indexOf('ui/');
    if (uiIdx !== -1) localByPath.set(relPath.slice(uiIdx), url);
    localByName.set(normalizePath(file.name), url);
  }

  return {
    folderName,
    fileCount: objectUrls.length,
    byPath: localByPath,
    byName: localByName,
    objectUrls,
  };
}

export function revokeLocalIcons(index) {
  if (!index) return;
  for (const url of index.objectUrls) {
    URL.revokeObjectURL(url);
  }
}

export function resolveLocalIcon(iconPath, localIndex) {
  if (!iconPath || !localIndex) return null;
  const norm = normalizePath(iconPath);
  const direct = localIndex.byPath.get(norm);
  if (direct) return direct;
  const uiIdx = norm.indexOf('ui/');
  if (uiIdx !== -1) {
    const sub = localIndex.byPath.get(norm.slice(uiIdx));
    if (sub) return sub;
  }
  const slashIdx = norm.lastIndexOf('/');
  const baseName = slashIdx === -1 ? norm : norm.slice(slashIdx + 1);
  return localIndex.byName.get(baseName) ?? null;
}

export function applyLocalIconsToDataset(dataset, localIndex) {
  if (!dataset || !localIndex) {
    return { dataset, matchedItems: 0 };
  }

  let matchedItems = 0;
  const attById = new Map();

  const nextAttachments = dataset.attachments.map((att) => {
    const localUrl = resolveLocalIcon(att.icon, localIndex);
    if (localUrl) matchedItems += 1;
    const nextUrl = localUrl ?? resolveBundledIcon(att.icon);
    const updated = nextUrl === att.imageUrl ? att : { ...att, imageUrl: nextUrl };
    attById.set(updated.idLower, updated);
    return updated;
  });

  const nextWeapons = dataset.weapons.map((wep) => {
    const localUrl = resolveLocalIcon(wep.icon, localIndex);
    if (localUrl) matchedItems += 1;
    const nextUrl = localUrl ?? resolveBundledIcon(wep.icon);
    return {
      ...wep,
      imageUrl: nextUrl,
      compatibleSlots: {
        sight: wep.compatibleSlots.sight.map((a) => attById.get(a.idLower) ?? a),
        muzzle: wep.compatibleSlots.muzzle.map((a) => attById.get(a.idLower) ?? a),
        underbarrel: wep.compatibleSlots.underbarrel.map((a) => attById.get(a.idLower) ?? a),
        magazine: wep.compatibleSlots.magazine.map((a) => attById.get(a.idLower) ?? a),
      },
    };
  });

  return {
    dataset: { ...dataset, weapons: nextWeapons, attachments: nextAttachments },
    matchedItems,
  };
}
