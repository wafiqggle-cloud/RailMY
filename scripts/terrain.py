"""Offline mesh builder. Run with Python 3, numpy, scipy, shapely, pyshp, pillow.
The cache directory holds Natural Earth 1:10m states and Terrarium z8 tiles.
"""

import json, sys, io, zipfile, urllib.request
from pathlib import Path
import numpy as np
from scipy.spatial import Delaunay
from scipy.ndimage import gaussian_filter
from shapely.geometry import shape, box
from shapely import union_all, get_parts, contains_xy
from PIL import Image
import shapefile

cache = Path(sys.argv[1])
cache.mkdir(exist_ok=True)


def fetch(url, filename):
    path = cache / filename
    if not path.exists():
        path.write_bytes(urllib.request.urlopen(url, timeout=45).read())
    return path


name = "ne_10m_admin_1_states_provinces"
source = fetch(
    "https://naturalearth.s3.amazonaws.com/10m_cultural/" + name + ".zip", "ne.zip"
)
with zipfile.ZipFile(source) as z:
    reader = shapefile.Reader(
        **{ext: io.BytesIO(z.read(name + "." + ext)) for ext in ["shp", "shx", "dbf"]}
    )
states = [
    shape(row.shape).buffer(0)
    for row in reader.iterShapeRecords()
    if row.record["adm0_a3"] == "MYS" and row.shape.bbox[0] < 105
]
peninsula = union_all(states).buffer(0.001).buffer(-0.001)
land = [poly.simplify(0.004) for poly in get_parts(peninsula) if poly.area > 0.0007]
height = np.zeros((1280, 1280))
for i in range(5):
    for j in range(5):
        file = fetch(
            "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/8/%d/%d.png"
            % (198 + i, 123 + j),
            "%d-%d.png" % (198 + i, 123 + j),
        )
        rgb = np.asarray(Image.open(file), dtype=float)
        height[j * 256 : (j + 1) * 256, i * 256 : (i + 1) * 256] = (
            rgb[:, :, 0] * 256 + rgb[:, :, 1] - 32768
        )
elevation = gaussian_filter(np.maximum(0, height), 2.4)


def point(x, y):
    a = (x + 180) * 256 / 360 - 198
    b = 128 * (1 - np.arcsinh(np.tan(np.radians(y))) / np.pi) - 123
    h = elevation[round(b * 256), round(a * 256)]
    return [round((x - 102) * 1000), round((4 - y) * 1000), round(h / 5)]


def ring(poly):
    return [point(*xy) for xy in poly.exterior.coords]


rng = np.random.default_rng(103)
vertices = []
faces = []
for poly in land:
    coords = np.array(poly.exterior.coords)[:-1]
    x, y, u, v = poly.bounds
    grid = np.mgrid[x:u:0.055, y:v:0.055].reshape(2, -1).T
    grid += rng.uniform(-0.022, 0.022, grid.shape)
    grid = grid[contains_xy(poly, grid[:, 0], grid[:, 1])]
    allpoints = np.concatenate([coords, grid])
    triangles = Delaunay(allpoints).simplices
    offset = len(vertices)
    vertices.extend(point(*xy) for xy in allpoints)
    faces.extend((triangles + offset).tolist())
out = dict(
    vertices=vertices,
    faces=faces,
    coast=list(map(ring, land)),
    states=[
        ring(p.simplify(0.005).segmentize(0.04))
        for state in states
        for p in get_parts(state)
        if p.area > 0.02
    ],
)
Path("terrain.json").write_text(json.dumps(out, separators=(",", ":")))
print(len(land), len(vertices), len(faces))
