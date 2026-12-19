# Bake the globe's data texture from NASA's SRTM/GTOPO30 world elevation (public domain).
# Output RGB: R = height (0 ocean .. 1 highest), G = land mask (soft edge), B = plaster crack lines.
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
Image.MAX_IMAGE_PIXELS = None
src, out_dir = sys.argv[1], sys.argv[2]
im = Image.open(src); im.draft('L', (10800, 5400)); im = im.convert('L')
a = np.asarray(im).astype(np.float32)
from scipy.ndimage import median_filter
land = median_filter((a >= 13).astype(np.uint8), size=5).astype(np.float32)
elev = np.clip((a - 12) / (218 - 12), 0, 1) * land

def crack_tile(n=1024, cells=420, seed=7):
    rng = np.random.default_rng(seed)
    pts = rng.random((cells, 2)) * n
    pts = np.concatenate([pts + np.array([dx, dy]) * n for dx in (-1, 0, 1) for dy in (-1, 0, 1)])
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32) + 0.5
    d, _ = cKDTree(pts).query(np.stack([xx.ravel(), yy.ravel()], 1), k=2)
    edge = (d[:, 1] - d[:, 0]).reshape(n, n)
    return np.clip(1 - edge / 2.2, 0, 1) ** 1.5  # 1 on the crack line

tile = crack_tile()
for W in (8192, 4096):
    H = W // 2
    m = np.asarray(Image.fromarray(land).resize((W, H), Image.BOX))
    e = np.asarray(Image.fromarray(elev).resize((W, H), Image.BOX))
    e = gaussian_filter(e, W / 4096)            # soften 8-bit terraces
    m_soft = gaussian_filter(m, W / 4096 * 1.2)  # plaster-like chamfered coast
    e = np.where(m > 0.02, e / np.maximum(m, 0.02), 0)
    h = m_soft * (0.32 + 0.68 * np.clip(e, 0, 1) ** 0.55)
    t = np.asarray(Image.fromarray((tile * 255).astype(np.uint8)).resize((W // 8, W // 8), Image.BILINEAR)).astype(np.float32) / 255
    c = np.tile(t, (H // t.shape[0] + 1, W // t.shape[1] + 1))[:H, :W] * m_soft
    h = np.clip(h - c * 0.035, 0, 1)
    rgb = np.stack([h, m_soft, c], -1)
    Image.fromarray((rgb * 255 + 0.5).astype(np.uint8)).save(f"{out_dir}/globe-{W}.webp", quality=88, method=6)
    Image.fromarray((rgb * 255).astype(np.uint8)).resize((1600, 800)).save(f"{out_dir}/check-{W}.png")
    print(W, 'done')
