"""Ріже скани на плитки. Повторний запуск добудовує лише те, чого немає; --force перебудовує вказане.

    .venv/bin/python tools/build_tiles.py [--force] [id ...]
"""
import json
import os
import shutil
import sys
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np
from PIL import Image

import catalog
from geo import Georef, load, merc

OUT = os.path.join(catalog.ROOT, "public", "tiles")
WORLD = 20037508.342789244
T = 256
# Найдетальніші плитки потрібні лише навколо селища; решта аркуша - на два рівні грубша.
DETAIL = (23.84, 47.89, 24.16, 48.09)


def to_wgs(crs, pts):
    if not crs:
        return pts
    from rasterio.warp import transform
    x, y = transform(crs, "EPSG:4326", [p[0] for p in pts], [p[1] for p in pts])
    return list(zip(x, y))


def part_georef(part, img):
    h, w = img.shape[:2]
    if "gcps" in part:
        g = Georef(part["gcps"], part.get("order", 1))
        return g, part.get("crop"), None
    if part.get("geotiff"):
        import rasterio
        with rasterio.open(part["path"]) as d:
            px = [(x, y) for x in (0, w / 2, w) for y in (0, h / 2, h)]
            ll = to_wgs(d.crs, [d.transform * p for p in px])
        return Georef([(*p, *q) for p, q in zip(px, ll)], 2), None, None
    x0, y0, x1, y1 = part["box"]
    ll = to_wgs(part.get("crs"), [(x0, y1), (x1, y1), (x0, y0), (x1, y0)])
    px = part.get("corners") or [(0, 0), (w, 0), (0, h), (w, h)]
    lon, lat = [p[0] for p in ll], [p[1] for p in ll]
    return Georef([(*p, *q) for p, q in zip(px, ll)], 1.5), None, (min(lon), min(lat), max(lon), max(lat))


def tile_range(b, z):
    n, s = 2 ** z, 2 * WORLD / 2 ** z
    (x0, x1), (y0, y1) = merc([b[0], b[2]], [b[1], b[3]])
    c = lambda v: int(min(max(v, 0), n - 1))
    return c((x0 + WORLD) // s), c((WORLD - y1) // s), c((x1 + WORLD) // s), c((WORLD - y0) // s)


def bounds_of(g, img, crop, box):
    if box:
        return box
    # межі у градусах шукаємо чисельно: які точки сітки навколо опорних точок потрапляють у скан
    c = crop or (0, 0, img.shape[1], img.shape[0])
    X, Y = np.meshgrid(np.linspace(23.4, 24.9, 1500), np.linspace(47.4, 48.6, 1500))
    px, py = g.to_pixel(*merc(X, Y))
    m = (px >= c[0]) & (px < c[2]) & (py >= c[1]) & (py < c[3])
    return float(X[m].min()), float(Y[m].min()), float(X[m].max()), float(Y[m].max())


def save(rgba, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im = Image.fromarray(rgba)
    (im if rgba[..., 3].min() < 255 else im.convert("RGB")).save(path, "WEBP", quality=80, method=3)


def over(dst, src):
    return np.where(src[..., 3:] > 0, src, dst)


def build_layer(layer):
    cv2.setNumThreads(1)
    out = os.path.join(OUT, layer["id"])
    tmp = out + ".tmp"
    shutil.rmtree(tmp, ignore_errors=True)
    parts = []
    for p in layer["parts"]:
        img = load(p["path"])
        g, crop, box = part_georef(p, img)
        alpha = None
        if p.get("alpha"):  # прозорі поля вже накладеної мапи
            alpha = np.repeat(np.asarray(Image.open(p["path"]).convert("RGBA"))[..., 3:], 3, 2)
        parts.append((img, g, crop, box, bool(p.get("geotiff")), alpha, bounds_of(g, img, crop, box)))
    B = [p[6] for p in parts]
    full = (min(b[0] for b in B), min(b[1] for b in B), max(b[2] for b in B), max(b[3] for b in B))
    count = 0

    def render(z, x, y):
        s = 2 * WORLD / 2 ** z
        x0, y1 = -WORLD + x * s, WORLD - y * s
        acc = np.zeros((T, T, 4), np.uint8)
        for img, g, crop, box, white, alpha, _ in parts:
            a = g.render(img, x0, y1 - s, x0 + s, y1, T, T, crop)
            if white:  # порожні кути повернутого GeoTIFF чисто білі
                a[(a[..., :3] >= 253).all(-1)] = 0
            if alpha is not None:
                a[g.render(alpha, x0, y1 - s, x0 + s, y1, T, T, crop)[..., 0] < 250] = 0
            if box:
                (bx0, bx1), (by0, by1) = merc([box[0], box[2]], [box[1], box[3]])
                xs = x0 + (np.arange(T) + .5) * s / T
                ys = y1 - (np.arange(T) + .5) * s / T
                a[~((ys >= by0) & (ys <= by1))] = 0
                a[:, ~((xs >= bx0) & (xs <= bx1))] = 0
            acc = over(acc, a)
        return acc

    def walk(z, x, y):
        """Плитка (z, x, y): з дітей, а де їх немає - напряму зі скану."""
        nonlocal count
        tx0, ty0, tx1, ty1 = tile_range(full, z)
        if not (tx0 <= x <= tx1 and ty0 <= y <= ty1):
            return None
        dx0, dy0, dx1, dy1 = tile_range(DETAIL, z)
        deep = z < layer["zoom"] - 2 or (z < layer["zoom"] and dx0 <= x <= dx1 and dy0 <= y <= dy1)
        if deep:
            big = np.zeros((2 * T, 2 * T, 4), np.uint8)
            for i in (0, 1):
                for j in (0, 1):
                    k = walk(z + 1, 2 * x + i, 2 * y + j)
                    if k is not None:
                        big[j * T:(j + 1) * T, i * T:(i + 1) * T] = k
            a = big[..., 3:].astype(np.float32) / 255
            q = lambda v: v.reshape(T, 2, T, 2, -1).mean((1, 3))
            alpha = q(a)
            rgb = q(big[..., :3] * a) / np.maximum(alpha, 1e-6)
            t = np.dstack([rgb, alpha * 255]).round().astype(np.uint8)
        else:
            # зменшення згладжуємо: рендер із запасом і усереднення
            k = 4 if z < layer["zoom"] else 1
            if k == 1:
                t = render(z, x, y)
            else:
                rows = [np.hstack([render(z + 2, 4 * x + i, 4 * y + j) for i in range(4)]) for j in range(4)]
                big = np.vstack(rows)
                a = big[..., 3:].astype(np.float32) / 255
                q = lambda v: v.reshape(T, 4, T, 4, -1).mean((1, 3))
                alpha = q(a)
                t = np.dstack([q(big[..., :3] * a) / np.maximum(alpha, 1e-6), alpha * 255]).round().astype(np.uint8)
        if not t[..., 3].any():
            return None
        save(t, os.path.join(tmp, str(z), str(x), f"{y}.webp"))
        count += 1
        return t

    z0 = 10
    tx0, ty0, tx1, ty1 = tile_range(full, z0)
    for x in range(tx0, tx1 + 1):
        for y in range(ty0, ty1 + 1):
            walk(z0, x, y)
    with open(os.path.join(tmp, "meta.json"), "w") as f:
        json.dump({"bounds": full, "zoom": layer["zoom"]}, f)
    shutil.rmtree(out, ignore_errors=True)
    os.rename(tmp, out)
    return f"шар {layer['id']}: {count} плиток"


def build_scan(sid, path):
    out = os.path.join(OUT, "scans", sid)
    tmp = out + ".tmp"
    shutil.rmtree(tmp, ignore_errors=True)
    im = Image.open(path).convert("RGB")
    w, h = im.size
    top = max(0, int(np.ceil(np.log2(max(w, h) / T))))
    count = 0
    for z in range(top, -1, -1):
        os.makedirs(os.path.join(tmp, str(z)), exist_ok=True)
        for x in range(0, im.width, T):
            for y in range(0, im.height, T):
                t = im.crop((x, y, min(x + T, im.width), min(y + T, im.height)))
                if t.size != (T, T):
                    pad = Image.new("RGBA", (T, T))
                    pad.paste(t, (0, 0))
                    t = pad
                t.save(os.path.join(tmp, str(z), f"{x // T}_{y // T}.webp"), "WEBP", quality=80, method=2)
                count += 1
        if z:
            im = im.resize((max(1, (im.width + 1) // 2), max(1, (im.height + 1) // 2)), Image.Resampling.BOX)
    with open(os.path.join(tmp, "meta.json"), "w") as f:
        json.dump({"w": w, "h": h, "zoom": top}, f)
    shutil.rmtree(out, ignore_errors=True)
    os.rename(tmp, out)
    return f"скан {sid}: {count} плиток"


def write_catalog():
    """public/data/maps.json - лише те, що справді побудовано."""
    def meta(*p):
        f = os.path.join(OUT, *p, "meta.json")
        return json.load(open(f)) if os.path.exists(f) else None

    scans = []
    for sid, pat, year, title, scale in catalog.SCANS:
        m = meta("scans", sid)
        if m:
            scans.append({"id": sid, "year": year, "title": title, "scale": scale,
                          "file": os.path.basename(catalog.orig(pat)), **m})
    have = {s["id"] for s in scans}
    layers = []
    for l in catalog.LAYERS:
        m = meta(l["id"])
        if m:
            d = {k: v for k, v in l.items() if k != "parts"}
            if d.get("scan") not in have:
                d.pop("scan", None)
            layers.append({**d, **m})
    os.makedirs(os.path.join(catalog.ROOT, "public", "data"), exist_ok=True)
    with open(os.path.join(catalog.ROOT, "public", "data", "maps.json"), "w", encoding="utf8") as f:
        json.dump({"layers": layers, "scans": scans}, f, ensure_ascii=False, indent=1)
    return len(layers), len(scans)


def main():
    args = sys.argv[1:]
    force = "--force" in args
    only = {a for a in args if not a.startswith("--")}
    jobs = []
    for l in catalog.LAYERS:
        missing = [p for p in l["parts"] if not os.path.exists(p["path"])]
        if missing:
            print(f"пропущено шар {l['id']}: немає скану")
        elif (not only or l["id"] in only) and (force or not os.path.exists(os.path.join(OUT, l["id"], "meta.json"))):
            jobs.append((build_layer, (l,)))
    for sid, pat, *_ in catalog.SCANS:
        p = catalog.orig(pat)
        if not p or p.endswith(".part"):
            print(f"пропущено скан {sid}: файлу немає")
        elif (not only or sid in only) and (force or not os.path.exists(os.path.join(OUT, "scans", sid, "meta.json"))):
            jobs.append((build_scan, (sid, p)))
    failed = 0
    with ProcessPoolExecutor(6) as ex:
        for f in [ex.submit(fn, *a) for fn, a in jobs]:
            try:
                print(f.result(), flush=True)
            except Exception as e:
                failed += 1
                print("ПОМИЛКА:", repr(e), flush=True)
    print("у каталозі: шарів %d, сканів %d" % write_catalog())
    return failed


if __name__ == "__main__":
    sys.exit(1 if main() else 0)
