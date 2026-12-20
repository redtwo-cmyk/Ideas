"""Find z-fighting risks in the room: pairs of faces (any groups, glass excluded) that lie in the same plane
(within TOL metres), face the same way and overlap. Run: python zfight_audit.py"""
import sys, os, math
from collections import defaultdict
sys.argv = [sys.argv[0]]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import build_room as br
from mathutils import Vector

TOL = 0.004
br.build()
faces = []
for gname, grp in br.G.items():
    if gname == "glass":
        continue
    grp.bm.normal_update()
    for f in grp.bm.faces:
        n = f.normal
        if f.calc_area() < 1e-6:
            continue
        pts = [Vector((v.co.x + 12, v.co.z, v.co.y + 9)) for v in f.verts]   # back to plan coords
        npl = Vector((n.x, n.z, n.y))
        faces.append((gname, grp.mats[f.material_index], npl.normalized(), pts))

def basis(n):
    a = Vector((1, 0, 0)) if abs(n.x) < 0.9 else Vector((0, 1, 0))
    u = n.cross(a).normalized(); v = n.cross(u)
    return u, v

def poly2d(pts, u, v):
    return [(p.dot(u), p.dot(v)) for p in pts]

def area(poly):
    s = 0
    for i in range(len(poly)):
        x0, y0 = poly[i]; x1, y1 = poly[(i + 1) % len(poly)]
        s += x0 * y1 - x1 * y0
    return s / 2

def clip(subject, clipper):
    """Sutherland-Hodgman, convex clipper (CCW)."""
    out = subject
    for i in range(len(clipper)):
        a = clipper[i]; b = clipper[(i + 1) % len(clipper)]
        inp, out = out, []
        if not inp:
            break
        def inside(p):
            return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= -1e-9
        def inter(p, q):
            x1, y1 = p; x2, y2 = q; x3, y3 = a; x4, y4 = b
            den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
            if abs(den) < 1e-12:
                return q
            t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den
            return (x1 + t * (x2 - x1), y1 + t * (y2 - y1))
        for j in range(len(inp)):
            p = inp[j]; q = inp[(j + 1) % len(inp)]
            if inside(q):
                if not inside(p):
                    out.append(inter(p, q))
                out.append(q)
            elif inside(p):
                out.append(inter(p, q))
    return out

# bucket by quantised normal and plane distance
buckets = defaultdict(list)
for i, (g, m, n, pts) in enumerate(faces):
    d = n.dot(pts[0])
    key = (round(n.x, 2), round(n.y, 2), round(n.z, 2))
    buckets[key].append((d, i))
hits = []
for key, lst in buckets.items():
    lst.sort()
    for a in range(len(lst)):
        for b in range(a + 1, len(lst)):
            if lst[b][0] - lst[a][0] > TOL:
                break
            i, j = lst[a][1], lst[b][1]
            gi, mi, n, pi = faces[i]; gj, mj, _, pj = faces[j]
            u, v = basis(n)
            A = poly2d(pi, u, v); B = poly2d(pj, u, v)
            if area(A) < 0: A = A[::-1]
            if area(B) < 0: B = B[::-1]
            ov = abs(area(clip(A, B))) if len(B) >= 3 else 0
            if ov > 2e-4:
                c = sum(pi, Vector()) / len(pi)
                hits.append((ov, gi, mi, gj, mj, tuple(round(x, 2) for x in c), round(lst[b][0] - lst[a][0], 4)))
hits.sort(reverse=True)
print(f"{len(hits)} coplanar overlaps")
for h in hits[:80]:
    print(f"  {h[0]:.4f} m2  {h[1]}:{h[2]} vs {h[3]}:{h[4]} at {h[5]} gap {h[6]}")
from collections import Counter
cnt = Counter((h[1] + ":" + h[2], h[3] + ":" + h[4], h[6]) for h in hits)
print("--- by pair")
for k, c in cnt.most_common():
    ex = next(h for h in hits if (h[1] + ":" + h[2], h[3] + ":" + h[4], h[6]) == k)
    print(f"  {c:3d}x {k[0]} vs {k[1]} gap {k[2]}  e.g. at {ex[5]} {ex[0]:.4f}m2")
