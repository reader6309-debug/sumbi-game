# 실제 제주 해안선(통계청 2013 행정경계, southkorea/southkorea-maps)을 게임 타일 좌표로 바꾼다.
# 1칸 = 40m. 결과: src/pixel/data/coast.js (본섬 + 부속섬 다각형, 투영 상수)
import json, math, sys
SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/geo/provfull.json'
M_PER_TILE = 40.0
LON0, LAT0, LON1, LAT1 = 126.135, 33.575, 126.985, 33.100   # west, north, east, south (margin of sea included)
KX = 111320.0 * math.cos(math.radians(33.37)) / M_PER_TILE    # tiles per degree of longitude
KY = 110950.0 / M_PER_TILE                                    # tiles per degree of latitude
def proj(lon, lat): return ((lon - LON0) * KX, (LAT0 - lat) * KY)
W, H = math.ceil((LON1 - LON0) * KX), math.ceil((LAT0 - LAT1) * KY)
d = json.load(open(SRC))
ft = [f for f in d['features'] if f['properties']['code'] == '39'][0]
def dp(pts, eps):
    if len(pts) < 3: return pts
    (x0, y0), (x1, y1) = pts[0], pts[-1]
    dx, dy = x1 - x0, y1 - y0; L = math.hypot(dx, dy) or 1e-9
    i, dm = 0, -1
    for k in range(1, len(pts) - 1):
        x, y = pts[k]; dd = abs(dy * x - dx * y + x1 * y0 - y1 * x0) / L
        if dd > dm: i, dm = k, dd
    if dm > eps: return dp(pts[:i + 1], eps)[:-1] + dp(pts[i:], eps)
    return [pts[0], pts[-1]]
out = []
for p in ft['geometry']['coordinates']:
    ring = p[0]
    lons = [q[0] for q in ring]; lats = [q[1] for q in ring]
    if min(lats) < LAT1 or max(lats) > LAT0 or min(lons) < LON0 or max(lons) > LON1: continue
    pts = [proj(lo, la) for lo, la in ring]
    a = sum(pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1] for i in range(len(pts) - 1)) / 2
    if abs(a) < 8: continue   # smaller than ~8 tiles: rocks, skip
    far = max(range(len(pts)), key=lambda k: (pts[k][0] - pts[0][0]) ** 2 + (pts[k][1] - pts[0][1]) ** 2)
    s = dp(pts[:far + 1], 0.35)[:-1] + dp(pts[far:], 0.35)
    out.append([round(v, 1) for xy in s for v in xy])
out.sort(key=len, reverse=True)
js = '// 생성됨: tools/coast.py — 실제 제주 해안선 (통계청 2013 행정경계 데이터, southkorea/southkorea-maps). 1칸 = 40m.\n'
js += f'export const PROJ = {{ lon0: {LON0}, lat0: {LAT0}, kx: {KX:.4f}, ky: {KY:.4f}, mPerTile: {M_PER_TILE} }};\n'
js += f'export const WORLD_W = {W}, WORLD_H = {H};\n'
js += 'export const COAST = [\n' + ',\n'.join('  [' + ','.join(str(v) for v in r) + ']' for r in out) + '\n];\n'
open('src/pixel/data/coast.js', 'w').write(js)
print(W, H, len(out), [len(r) // 2 for r in out][:12], len(js))
