"""Спільна геоприв'язка: контрольні точки (піксель <-> WGS84) -> перетворення -> вирізка у Web Mercator."""
import math
import cv2
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
R = 6378137.0


def merc(lon, lat):
    lon, lat = np.asarray(lon, float), np.asarray(lat, float)
    return R * np.radians(lon), R * np.log(np.tan(np.pi / 4 + np.radians(lat) / 2))


def _terms(x, y, order):
    if order == 1:
        return np.stack([np.ones_like(x), x, y], -1)
    if order == 1.5:  # білінійне - рівно під 4 кути рамки
        return np.stack([np.ones_like(x), x, y, x * y], -1)
    return np.stack([np.ones_like(x), x, y, x * y, x * x, y * y], -1)


class Georef:
    """gcps: [(px, py, lon, lat), ...] у WGS84."""

    def __init__(self, gcps, order=1):
        g = np.array(gcps, float)
        mx, my = merc(g[:, 2], g[:, 3])
        self.order = order
        self.c = (mx.mean(), my.mean())
        self.s = max(np.ptp(mx), np.ptp(my))
        A = _terms((mx - self.c[0]) / self.s, (my - self.c[1]) / self.s, order)
        self.k, *_ = np.linalg.lstsq(A, g[:, :2], rcond=None)
        self.residuals = np.hypot(*(A @ self.k - g[:, :2]).T)

    def to_pixel(self, mx, my):
        A = _terms((mx - self.c[0]) / self.s, (my - self.c[1]) / self.s, self.order)
        p = A @ self.k
        return p[..., 0], p[..., 1]

    def render(self, img, x0, y0, x1, y1, w, h, crop=None):
        """Повертає RGBA (h, w, 4) для прямокутника Web Mercator; crop - (x0,y0,x1,y1) корисного поля скану."""
        xs = x0 + (np.arange(w) + 0.5) * (x1 - x0) / w
        ys = y1 - (np.arange(h) + 0.5) * (y1 - y0) / h
        X, Y = np.meshgrid(xs, ys)
        px, py = self.to_pixel(X, Y)
        c = crop or (0, 0, img.shape[1], img.shape[0])
        mask = (px >= c[0]) & (px < c[2]) & (py >= c[1]) & (py < c[3])
        out = np.zeros((h, w, 4), np.uint8)
        if mask.any():
            # локальний фрагмент: cv2.remap обмежений 32767 px, а сканів вистачає і менших шматків
            ax, bx = int(max(px[mask].min() - 3, 0)), int(min(px[mask].max() + 4, img.shape[1]))
            ay, by = int(max(py[mask].min() - 3, 0)), int(min(py[mask].max() + 4, img.shape[0]))
            sub = img[ay:by, ax:bx]
            out[..., :3] = cv2.remap(sub, (px - ax - .5).astype(np.float32), (py - ay - .5).astype(np.float32),
                                     cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
            out[..., 3] = mask * 255
        return out


def load(path):
    return np.asarray(Image.open(path).convert("RGB"))
