"""
Geomun-oreum lava-tube skylight (art test).

Builds the cave as an isosurface of a signed-distance field:
solid ground, a lava tube with a flat lava floor, a collapsed
skylight chimney that opens to the forest floor above, and the
rubble slope left by the collapse. Fractal noise roughens every
surface so it reads as basalt, not as a smooth CG tube.

Output: blender/cave_raw.npz (verts, faces, normals, colors),
in Blender coordinates (Z up, metres).
"""
import numpy as np
from skimage import measure

rng = np.random.default_rng(7)

# ---------- vectorised value noise ----------
PERM = rng.permutation(4096)
VALS = rng.random(4096).astype(np.float32) * 2 - 1


def _hash(ix, iy, iz):
    h = (ix * 73856093) ^ (iy * 19349663) ^ (iz * 83492791)
    return VALS[PERM[h & 4095] & 4095]


def vnoise(x, y, z):
    ix, iy, iz = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64), np.floor(z).astype(np.int64)
    fx, fy, fz = x - ix, y - iy, z - iz
    u, v, w = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy), fz * fz * (3 - 2 * fz)
    out = 0.0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                wt = (u if dx else 1 - u) * (v if dy else 1 - v) * (w if dz else 1 - w)
                out = out + wt * _hash(ix + dx, iy + dy, iz + dz)
    return out


def fbm(x, y, z, octaves=4, lac=2.03, gain=0.5):
    amp, f, s = 1.0, 1.0, 0.0
    for _ in range(octaves):
        s = s + amp * vnoise(x * f, y * f, z * f)
        amp *= gain
        f *= lac
    return s


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


# ---------- domain ----------
VOX = 0.16
xs = np.arange(-15, 15 + VOX, VOX, dtype=np.float32)
ys = np.arange(-26, 32 + VOX, VOX, dtype=np.float32)
zs = np.arange(-1.2, 14 + VOX, VOX, dtype=np.float32)
X, Y, Z = np.meshgrid(xs, ys, zs, indexing="ij")

# forest floor above the tube
ground_h = 10.4 + 0.7 * fbm(X * 0.08, Y * 0.08, 0.0 * X, 3) + 0.25 * fbm(X * 0.4, Y * 0.4, 3.0 + 0 * X, 2)
d_ground = Z - ground_h

# lava tube: wide ellipse, meanders a little along its length
cx = 1.2 * np.sin(Y * 0.07) + 0.6 * fbm(Y * 0.05, 1.0 + 0 * Y, 2.0 + 0 * Y, 2)
rw = 6.4 + 0.8 * fbm(Y * 0.09, 4.0 + 0 * Y, 0 * Y, 2)
rh = 5.0 + 0.5 * fbm(Y * 0.11, 7.0 + 0 * Y, 0 * Y, 2)
d_tube = (np.sqrt(((X - cx) / rw) ** 2 + ((Z - 2.0) / rh) ** 2) - 1.0) * 4.5
floor_h = 0.05 * fbm(X * 0.6, Y * 0.6, 0 * X, 2)
cave = np.maximum(d_tube, -(Z - floor_h))  # flat lava floor

# lava shelves (the ledges along the walls, typical of Manjanggul)
shelf = np.abs(Z - 2.6) - 0.18
shelf_ring = np.abs(np.sqrt(((X - cx) / (rw + 0.15)) ** 2 + ((Z - 2.0) / (rh + 0.15)) ** 2) - 0.97) * 4.5 - 0.35
cave = np.maximum(cave, -np.maximum(shelf, shelf_ring))

# collapse skylight chimney
d_chim = (np.sqrt((X / 6.2) ** 2 + ((Y - 10.5) / 7.6) ** 2 + ((Z - 10.8) / 7.2) ** 2) - 1.0) * 5.5
cave = smin(cave, d_chim, 1.6)

solid = np.maximum(d_ground, -cave)

# rubble slope from the collapse, rising toward the opening
slope_top = np.clip(0.5 * (Y + 0.5), 0, 6.6)
d_slope = Z - slope_top - 0.45 * fbm(X * 0.5, Y * 0.5, 0 * X, 3)
d_slope = np.maximum(d_slope, np.maximum(-(Y + 2.0), (np.abs(X) - 7.0)))
solid = smin(solid, d_slope, 1.2)

# boulders on the slope
for _ in range(38):
    by = rng.uniform(-0.5, 12.0)
    bx = rng.uniform(-5.0, 5.0)
    bz = np.clip(0.5 * (by + 0.5), 0, 6.6) + rng.uniform(-0.2, 0.3)
    br = rng.uniform(0.35, 1.25)
    d_b = np.sqrt((X - bx) ** 2 + ((Y - by) / 1.15) ** 2 + ((Z - bz) / 0.8) ** 2) - br
    solid = np.minimum(solid, d_b)

# basalt roughness
solid = solid + 0.55 * fbm(X * 0.42, Y * 0.42, Z * 0.42, 4) + 0.12 * fbm(X * 1.9, Y * 1.9, Z * 1.9, 2)

print("field", solid.shape)
verts, faces, normals, _ = measure.marching_cubes(solid, level=0.0, spacing=(VOX, VOX, VOX))
verts = verts + np.array([xs[0], ys[0], zs[0]], dtype=np.float32)
# marching_cubes normals point toward increasing field (into the rock); flip so they face the air
normals = -normals
# winding from marching_cubes already faces the air side (verified by render)
print("verts", len(verts), "faces", len(faces))

# ---------- vertex colours ----------
vx, vy, vz = verts[:, 0], verts[:, 1], verts[:, 2]
nz = normals[:, 2]
basalt = np.array([0.055, 0.052, 0.050])
basalt_warm = np.array([0.11, 0.085, 0.065])
moss = np.array([0.16, 0.30, 0.055])
moss_deep = np.array([0.07, 0.16, 0.035])
soil = np.array([0.20, 0.15, 0.09])

n1 = fbm(vx * 0.7, vy * 0.7, vz * 0.7, 3)
n2 = fbm(vx * 2.3, vy * 2.3, vz * 2.3, 2)
col = basalt[None, :] + (basalt_warm - basalt)[None, :] * np.clip(0.5 + 0.8 * n1, 0, 1)[:, None]

# light reaches roughly a cone below the skylight -> moss grows there
dist_light = np.sqrt((vx / 7.5) ** 2 + ((vy - 8.0) / 9.5) ** 2)
lightzone = np.clip(1.25 - dist_light, 0, 1) * np.clip((vz + 1.0) / 3.0, 0, 1)
up = np.clip((nz - 0.15) / 0.55, 0, 1)
moss_amt = np.clip(up * (0.35 + lightzone) + 0.25 * n2, 0, 1) * np.clip(lightzone * 1.6 + 0.08, 0, 1)
moss_col = moss_deep[None, :] + (moss - moss_deep)[None, :] * np.clip(0.5 + n1, 0, 1)[:, None]
col = col * (1 - moss_amt[:, None]) + moss_col * moss_amt[:, None]

# outside forest floor (above ground level)
outside = np.clip((vz - 9.2) / 1.0, 0, 1) * np.clip(nz * 1.5, 0, 1)
forest = soil[None, :] * (1 - 0.5 * up[:, None]) + moss[None, :] * 0.6 * up[:, None]
col = col * (1 - outside[:, None]) + forest * outside[:, None]

np.savez_compressed("blender/cave_raw.npz", verts=verts.astype(np.float32), faces=faces.astype(np.int32),
                    normals=normals.astype(np.float32), colors=np.clip(col, 0, 1).astype(np.float32))
print("saved")
