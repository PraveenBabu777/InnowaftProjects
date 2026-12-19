"""Procedural faceted architectural facade, rendered from real 3D geometry.

Geometry: an irregular Voronoi tiling; every cell is folded into planar triangular
facets around an apex (raised or recessed); the cell corners (shared by neighbours)
have their own heights, so the surface is continuous with creases along every edge.
Rendering: per-facet planar normals, soft directional light from the top-left,
ray-marched cast shadows over the height field, ambient occlusion in the valleys,
an ivory plaster material with grain, and thin gold seams on a selection of the
panel boundaries."""
import sys, numpy as np
from scipy.spatial import Voronoi, cKDTree
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image, ImageDraw

W, H = int(sys.argv[1]) if len(sys.argv) > 1 else 2560, int(sys.argv[2]) if len(sys.argv) > 2 else 1600
OUT = sys.argv[3] if len(sys.argv) > 3 else "facade.png"
SEED = 11
rng = np.random.default_rng(SEED)
S = W / 2560.0                    # scale factor (everything is designed at 2560 wide)
CELL = 290 * S                    # average panel size (px)
AMP = 96 * S                      # relief amplitude (px of height)

# ---- sites: jittered grid (irregular but evenly spread), with a margin so edge cells are closed
M = CELL * 2
gx = np.arange(-M, W + M, CELL); gy = np.arange(-M, H + M, CELL * 0.92)
pts = []
for j, y in enumerate(gy):
    for x in gx:
        pts.append((x + (j % 2) * CELL * 0.5 + rng.uniform(-0.42, 0.42) * CELL,
                    y + rng.uniform(-0.42, 0.42) * CELL))
pts = np.array(pts)
vor = Voronoi(pts)
V = vor.vertices
vh = rng.normal(0, 0.26, len(V)) * AMP            # corner heights (shared → continuous creases)

cells = []
for pi, ri in enumerate(vor.point_region):
    reg = vor.regions[ri]
    if not reg or -1 in reg: continue
    poly = V[reg]
    c = poly.mean(0)
    if c[0] < -CELL or c[0] > W + CELL or c[1] < -CELL or c[1] > H + CELL: continue
    # apex: inside the polygon, pulled off-centre for asymmetric folds
    k = rng.integers(len(reg))
    apex = c + (poly[k] - c) * rng.uniform(0.0, 0.32)
    kind = rng.random()
    if kind < 0.45: ah = rng.uniform(0.55, 1.0) * AMP           # raised
    elif kind < 0.68: ah = -rng.uniform(0.3, 0.65) * AMP        # recessed
    else: ah = float(np.mean(vh[reg])) + rng.uniform(-0.04, 0.08) * AMP  # calm, nearly flat tilted panel
    cells.append(dict(site=pts[pi], poly=poly, idx=np.array(reg), apex=apex, ah=ah,
                      albedo=1 + rng.normal(0, 0.018)))

# ---- rasterise: nearest site → cell; angle around the apex → triangle; barycentric → height
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
P = np.stack([xx.ravel(), yy.ravel()], 1)
sites = np.array([c["site"] for c in cells])
_, owner = cKDTree(sites).query(P)
Hm = np.zeros(len(P), np.float32)
N = np.zeros((len(P), 3), np.float32)
ALB = np.ones(len(P), np.float32)
for ci, c in enumerate(cells):
    sel = np.nonzero(owner == ci)[0]
    if not len(sel): continue
    q = P[sel]; a = c["apex"]; poly = c["poly"]; hv = vh[c["idx"]]
    ang_v = np.arctan2(poly[:, 1] - a[1], poly[:, 0] - a[0])
    order = np.argsort(ang_v); poly = poly[order]; hv = hv[order]; ang_v = ang_v[order]
    ang_q = np.arctan2(q[:, 1] - a[1], q[:, 0] - a[0])
    t = np.searchsorted(ang_v, ang_q) % len(poly)          # triangle (apex, v[t-1], v[t])
    i0 = (t - 1) % len(poly); i1 = t
    A = np.array([a[0], a[1], c["ah"]])
    B = np.stack([poly[i0, 0], poly[i0, 1], hv[i0]], 1)
    C = np.stack([poly[i1, 0], poly[i1, 1], hv[i1]], 1)
    # plane through A,B,C: normal + height at q
    n = np.cross(B - A, C - A)
    n *= np.sign(n[:, 2:3] + 1e-9)
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    h = A[2] - (n[:, 0] * (q[:, 0] - A[0]) + n[:, 1] * (q[:, 1] - A[1])) / np.maximum(n[:, 2], 1e-3)
    Hm[sel] = h; N[sel] = n; ALB[sel] = c["albedo"]
Hm = Hm.reshape(H, W); N = N.reshape(H, W, 3); ALB = ALB.reshape(H, W)
print("geometry done", Hm.min(), Hm.max(), flush=True)

# ---- lighting
L = np.array([-0.52, -0.62, 0.59]); L /= np.linalg.norm(L)            # from the top-left
ndl = np.clip((N * L).sum(2), 0, 1)
wrap = np.clip(((N * L).sum(2) + 0.35) / 1.35, 0, 1)                    # soft wrap = plaster
# cast shadows: march towards the light over the height field
Ld = L[:2] / np.linalg.norm(L[:2]); tanE = L[2] / np.linalg.norm(L[:2])
lit = np.ones((H, W), np.float32)
steps = np.arange(2, int(200 * S), 2.5 * S)
for d in steps:
    hx = map_coordinates(Hm, [yy + Ld[1] * d, xx + Ld[0] * d], order=1, mode="nearest")
    lit = np.minimum(lit, np.clip(1 - (hx - (Hm + d * tanE)) / (6 * S), 0, 1))
lit = gaussian_filter(lit, 2.2 * S)                                     # soft penumbra
# ambient occlusion: how far below its surroundings a point sits
ao = 0.0
for r, w in ((10, 0.5), (32, 0.35), (80, 0.15)):
    ao = ao + w * np.clip((gaussian_filter(Hm, r * S) - Hm) / (AMP * 0.55), 0, 1)
ao = 1 - 0.55 * np.clip(ao, 0, 1)
shade = (0.50 + 0.36 * wrap + 0.22 * ndl * lit) * (0.80 + 0.20 * lit) * ao
# subtle sky fill from above
shade += 0.05 * np.clip(N[..., 1] * -1 + N[..., 2] * 0.5, 0, 1)
ivory = np.array([0.965, 0.952, 0.935])
grain = gaussian_filter(rng.normal(0, 1, (H, W)).astype(np.float32), 0.7) * 0.010
col = ivory[None, None, :] * (shade * ALB)[..., None] + grain[..., None]
print("shading done", flush=True)

# ---- gold seams on a selection of the panel boundaries (thin, in the crease)
SS = 2
seam = Image.new("L", (W * SS, H * SS), 0)
dr = ImageDraw.Draw(seam)
seen = set()
for (p, q), rv in zip(vor.ridge_points, vor.ridge_vertices):
    if -1 in rv: continue
    key = tuple(sorted(rv))
    if key in seen: continue
    seen.add(key)
    a, b = V[rv[0]], V[rv[1]]
    if (max(a[0], b[0]) < -10 or min(a[0], b[0]) > W + 10 or max(a[1], b[1]) < -10 or min(a[1], b[1]) > H + 10): continue
    if rng.random() > 0.7: continue                         # restraint: only some boundaries
    wdt = max(1, int(round(rng.uniform(3.0, 4.6) * S * SS)))
    dr.line([(a[0] * SS, a[1] * SS), (b[0] * SS, b[1] * SS)], fill=255, width=wdt)
    r = wdt / 2 + 0.6 * SS                                     # small solder dots at the joints
    for v in (a, b):
        dr.ellipse([v[0] * SS - r, v[1] * SS - r, v[0] * SS + r, v[1] * SS + r], fill=255)
seam = np.asarray(seam.resize((W, H), Image.LANCZOS), np.float32) / 255.0
# seams: grey, brighter where the seam faces the light, a little specular sheen
gold_lo = np.array([0.40, 0.40, 0.41]); gold_hi = np.array([0.66, 0.66, 0.67])  # grey seams (were gold)
gl = np.clip(0.35 + 0.65 * wrap * (0.6 + 0.4 * lit), 0, 1)[..., None]
Hv = L + np.array([0, 0, 1.0]); Hv /= np.linalg.norm(Hv)
spec = np.clip((N * Hv).sum(2), 0, 1) ** 24 * 0.22
gold = gold_lo + (gold_hi - gold_lo) * gl + spec[..., None]
# a faint dark groove either side of each seam (it sits in the crease)
groove = np.clip(gaussian_filter(seam, 1.6 * S) * 1.6 - seam, 0, 1)
col = col * (1 - 0.18 * groove[..., None])
col = col * (1 - seam[..., None]) + gold * seam[..., None]

img = np.clip(col, 0, 1) ** (1 / 1.0)
Image.fromarray((img * 255 + 0.5).astype(np.uint8)).save(OUT)
print("saved", OUT, W, H)
