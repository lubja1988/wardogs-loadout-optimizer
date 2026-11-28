#!/usr/bin/env python3
"""Sync missing weapon & attachment icons from warpuppies/wardogs-data into icons-pack.json.

Usage:
  python3 scripts/sync-icons.py
  python3 scripts/sync-icons.py --zip /path/to/wardogs-data-<build>-full.zip
  python3 scripts/sync-icons.py --overwrite-existing
"""

from __future__ import annotations

import argparse
import base64
import csv
import hashlib
import io
import json
import re
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
ICONS_PACK_PATH = REPO_ROOT / "icons-pack.json"
UPSTREAM_REPO = "warpuppies/wardogs-data"

WEAPON_MAX_SIZE = (360, 160)
ATTACHMENT_MAX_SIZE = (160, 160)
WEBP_QUALITY = 84


def normalize_key(path_str: str) -> str:
    cleaned = path_str.strip().replace("\\", "/").lstrip("/")
    cleaned = re.sub(r"\.(png|webp|jpe?g|svg)$", "", cleaned, flags=re.IGNORECASE)
    return cleaned.lower()


def encode_icon_webp(png_bytes: bytes, is_weapon: bool) -> str:
    with Image.open(io.BytesIO(png_bytes)) as raw:
        im = raw.convert("RGBA")
        bbox = im.getbbox()
        if bbox:
            im = im.crop(bbox)
        max_w, max_h = WEAPON_MAX_SIZE if is_weapon else ATTACHMENT_MAX_SIZE
        im.thumbnail((max_w, max_h), Image.Resampling.LANCZOS)
        out = io.BytesIO()
        im.save(out, format="WEBP", quality=WEBP_QUALITY, method=6)
        b64 = base64.b64encode(out.getvalue()).decode("ascii")
        return f"data:image/webp;base64,{b64}"


def download_latest_full_zip(dest_dir: Path) -> Path:
    info_raw = subprocess.check_output(
        ["gh", "release", "view", "-R", UPSTREAM_REPO, "--json", "tagName,assets"],
        text=True,
    )
    info = json.loads(info_raw)
    tag = info["tagName"]
    zip_asset = next(
        (a["name"] for a in info["assets"] if a["name"].endswith("-full.zip")),
        None,
    )
    if not zip_asset:
        raise RuntimeError(f"No *-full.zip asset found in release {tag}")
    sha_asset = f"{zip_asset}.sha256"

    print(f"Downloading {tag} ({zip_asset}) from {UPSTREAM_REPO}...")
    subprocess.check_call(
        [
            "gh",
            "release",
            "download",
            tag,
            "-R",
            UPSTREAM_REPO,
            "-p",
            zip_asset,
            "-p",
            sha_asset,
            "-D",
            str(dest_dir),
            "--clobber",
        ]
    )

    zip_path = dest_dir / zip_asset
    sha_path = dest_dir / sha_asset
    if sha_path.exists():
        expected = sha_path.read_text(encoding="utf-8").strip().split()[0].lower()
        h = hashlib.sha256()
        with zip_path.open("rb") as fh:
            for chunk in iter(lambda: fh.read(1024 * 1024), b""):
                h.update(chunk)
        actual = h.hexdigest().lower()
        if actual != expected:
            raise RuntimeError(
                f"SHA-256 mismatch for {zip_asset}: expected {expected}, got {actual}"
            )
        print(f"SHA-256 verified: {actual[:16]}...")
    return zip_path


def find_zip_prefix(zf: zipfile.ZipFile) -> str:
    for name in zf.namelist():
        if name.endswith("data/items.json"):
            return name[: -len("data/items.json")]
    raise RuntimeError("Could not locate data/items.json inside archive")


def sync_from_zip(zip_path: Path, overwrite_existing: bool, dry_run: bool) -> int:
    pack: dict[str, str] = json.loads(ICONS_PACK_PATH.read_text(encoding="utf-8"))
    existing_keys = {normalize_key(k) for k in pack}
    existing_basenames = {k.rsplit("/", 1)[-1] for k in existing_keys}

    with zipfile.ZipFile(zip_path, "r") as zf:
        prefix = find_zip_prefix(zf)
        items_doc = json.loads(zf.read(f"{prefix}data/items.json"))
        weapons_doc = json.loads(zf.read(f"{prefix}data/weapons.json"))
        attachments_doc = json.loads(zf.read(f"{prefix}data/attachments.json"))
        compat_csv = zf.read(f"{prefix}data/csv/weapon-compatibility.csv").decode("utf-8")

        game_build = items_doc.get("gameBuild", "unknown")
        items_by_id = {it["id"].lower(): it for it in items_doc.get("items", [])}
        weapon_ids = {w["id"].lower() for w in weapons_doc.get("weapons", [])}

        compat_att_ids: set[str] = set()
        for row in csv.DictReader(io.StringIO(compat_csv)):
            slot_val = (row.get("slot") or "").strip().lower()
            if slot_val in ("chamber", "ammo", "barrel", "stock", "handguard", "pistolgrip"):
                continue
            att_id = (
                row.get("item_id")
                or row.get("attachmentId")
                or row.get("attachment_id")
                or ""
            ).strip().lower()
            if att_id:
                compat_att_ids.add(att_id)

        visible_att_types = {"sight", "muzzle", "grip", "bipod", "magazine"}
        visible_att_ids = {
            a["id"].lower()
            for a in attachments_doc.get("attachments", [])
            if a["id"].lower() in compat_att_ids
            or (a.get("type") or "").strip().lower() in visible_att_types
        }

        zip_icon_map: dict[str, str] = {}
        icon_marker = f"{prefix}assets/icons/"
        for entry in zf.namelist():
            if entry.startswith(icon_marker) and entry.lower().endswith(".png"):
                rel = entry[len(icon_marker) :]
                zip_icon_map[normalize_key(rel)] = entry

        targets: dict[str, bool] = {}  # norm_key -> is_weapon
        missing_in_zip: list[tuple[str, str]] = []

        for wep_id in sorted(weapon_ids):
            it = items_by_id.get(wep_id)
            icon_raw = (it or {}).get("icon") or ""
            if not icon_raw:
                continue
            key = normalize_key(icon_raw)
            if "placeholder" in key:
                continue
            if key in zip_icon_map:
                targets[key] = True
            else:
                missing_in_zip.append((wep_id, icon_raw))

        for att_id in sorted(visible_att_ids):
            it = items_by_id.get(att_id)
            icon_raw = (it or {}).get("icon") or ""
            if not icon_raw:
                continue
            key = normalize_key(icon_raw)
            if "placeholder" in key:
                continue
            if key in zip_icon_map:
                targets.setdefault(key, False)
            else:
                missing_in_zip.append((att_id, icon_raw))

        added_keys: list[str] = []
        updated = 0
        for key, is_weapon in sorted(targets.items()):
            base = key.rsplit("/", 1)[-1]
            already_covered = key in existing_keys or base in existing_basenames
            if already_covered and not overwrite_existing:
                continue
            png_bytes = zf.read(zip_icon_map[key])
            data_uri = encode_icon_webp(png_bytes, is_weapon=is_weapon)
            if key in pack:
                updated += 1
            else:
                added_keys.append(key)
            pack[key] = data_uri
            existing_keys.add(key)
            existing_basenames.add(base)

    sorted_pack = dict(sorted(pack.items(), key=lambda kv: kv[0]))
    added = len(added_keys)
    if not dry_run and (added > 0 or updated > 0):
        ICONS_PACK_PATH.write_text(
            json.dumps(sorted_pack, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )

    size_kb = ICONS_PACK_PATH.stat().st_size / 1024
    print(f"Game build: {game_build}")
    print(f"Icons added: {added}, updated: {updated}, total in pack: {len(sorted_pack)} ({size_kb:.1f} KB)")
    for key in added_keys:
        print(f"  + {key}")
    if missing_in_zip:
        print(f"Warning: {len(missing_in_zip)} referenced icons not found in zip:")
        for item_id, icon_raw in missing_in_zip[:20]:
            print(f"  - {item_id}: {icon_raw}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Sync WARDOGS icons from warpuppies release zip.")
    parser.add_argument("--zip", type=Path, default=None, help="Path to an existing *-full.zip archive")
    parser.add_argument("--overwrite-existing", action="store_true", help="Re-encode existing icons too")
    parser.add_argument("--dry-run", action="store_true", help="Report changes without writing icons-pack.json")
    args = parser.parse_args()

    if args.zip is not None:
        return sync_from_zip(args.zip, args.overwrite_existing, args.dry_run)

    with tempfile.TemporaryDirectory(prefix="wardogs-icons-") as tmp:
        zip_path = download_latest_full_zip(Path(tmp))
        return sync_from_zip(zip_path, args.overwrite_existing, args.dry_run)


if __name__ == "__main__":
    sys.exit(main())
