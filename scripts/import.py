"""Build the browser snapshot and a queryable local database from official files."""

import csv, io, zipfile, datetime, json, sqlite3, sys, re, fitz, requests
from collections import defaultdict
from pathlib import Path
from bs4 import BeautifulSoup

D = Path("data")
urls = {
    "ktmb.zip": "https://api.data.gov.my/gtfs-static/ktmb",
    "rapid.zip": "https://api.data.gov.my/gtfs-static/prasarana?category=rapid-rail-kl",
    "ecrl.html": "https://www.ecrl.com.my/en",
    **{
        x: "https://www.kliaekspres.com/products-fares/klia-" + x + "/"
        for x in ["ekspres", "transit"]
    },
}
for direction in ["North", "South"]:
    name = "Jadual-Tren-ETS-1-Jan-2027-" + direction + "bound.pdf"
    urls[name] = "https://www.ktmb.com.my/wp-content/uploads/2026/11/" + name
if "--refresh" in sys.argv:
    for name, url in urls.items():
        r = requests.get(url, timeout=45)
        r.raise_for_status()
        (D / name).write_bytes(r.content)
sources = {
    k: [
        url,
        datetime.datetime.fromtimestamp(
            (D / k).stat().st_mtime, datetime.timezone.utc
        ).isoformat(),
    ]
    for k, url in urls.items()
}
S = {}
T = []
routes = {}
ids = {}
allDays = "1234567"


def minutes(s):
    h, m, *sec = map(int, s.split(":"))
    return h * 60 + m + (int(sec[0]) / 60 if sec else 0)


def pretty(x):
    return (
        " ".join(
            (
                w
                if w in "KL CIQ JB UKM UPM USJ KLCC SS IOI PWTC TTDI".split()
                else w.title()
            )
            for w in x.split(" - ")[0].split()
        )
        .replace("Usj7", "USJ 7")
        .replace("Perhentian Midvalley", "Mid Valley")
    )


def station(n, xy, code=""):
    S.setdefault(n, dict(xy=xy, codes=[]))
    if code and code not in S[n]["codes"]:
        S[n]["codes"].append(code)
    return n


# Table columns have their own x coordinates, including blanks for non-stops.
ets = {}
for f in sorted(D.glob("*bound.pdf")):
    w = fitz.open(f)[0].get_text("words")
    headers = sorted(
        [
            (y, (x + x1) / 2, v)
            for x, y, x1, _, v, *_ in w
            if re.fullmatch(r"E[A-Z]\d{4}", v)
        ]
    )
    for y, x, v in headers:
        end = min([yy for yy, _, _ in headers if yy > y + 10] + [9999])
        times = sorted(
            (yy, val)
            for xx, yy, x1, _, val, *_ in w
            if y < yy < end
            and abs((xx + x1) / 2 - x) < 10
            and re.fullmatch(r"\d+:\d\d", val)
        )
        ets[v[2:]] = v, [minutes(t) for _, t in times]
assert len(ets) == 58
for file in ["ktmb", "rapid"]:
    z = zipfile.ZipFile(D / (file + ".zip"))

    def read(k):
        return list(csv.DictReader(io.StringIO(z.read(k + ".txt").decode("utf-8-sig"))))

    cal = {r["service_id"]: r for r in read("calendar")}
    st = {r["stop_id"]: r for r in read("stops")}
    times = defaultdict(list)
    freq = defaultdict(list)
    for r in read("stop_times"):
        times[r["trip_id"]].append(r)
    if file == "rapid":
        shapes = defaultdict(list)
        for row in sorted(read("shapes"), key=lambda r: int(r["shape_pt_sequence"])):
            if row["shape_id"].endswith("_0"):
                label = row["shape_id"].split("_")[1]
                shapes["KGL" if label == "MRT" else label].append(
                    [float(row["shape_pt_lat"]), float(row["shape_pt_lon"])]
                )
        for r in read("frequencies"):
            freq[r["trip_id"]].append(
                [
                    minutes(r["start_time"]),
                    minutes(r["end_time"]),
                    int(r["headway_secs"]) / 60,
                ]
            )
    for tr in read("trips"):
        sid = tr["service_id"]
        c = cal[sid]
        if file == "ktmb" and not sid.endswith("jan27"):
            continue
        days = "".join(
            str(i + 1) for i, d in enumerate(list(c.values())[1:8]) if d == "1"
        )
        id = tr["trip_id"]
        l = tr["route_id"]
        number = id.split("_jan")[0].split("_")[-1]
        l = {
            "KC05_KB18": "BC",
            "KA15_KD19": "PK",
            "100_9000": "IP",
            "100_47300": "PB",
        }.get(l, l)
        calls = []
        for t in sorted(times[id], key=lambda r: int(r["stop_sequence"])):
            code = t["stop_id"]
            r = st[code]
            n = pretty(r["stop_name"])
            if file == "ktmb" and n in ["Sentul", "Salak Selatan"]:
                n += " KTM"
            if n == "Sunu-Monash":
                n = "SunU-Monash"
            if n == "South Quay-Usj 1":
                n = "South Quay-USJ 1"
            if n == "Uitm Shah Alam":
                n = "UiTM Shah Alam"
            if n == "Kinrara Bk5":
                n = "Kinrara BK5"
            if code == "MR1":
                n = "KL Sentral Monorail"
            if code == "BRT1":
                n = "Sunway-Setia Jaya"
            ids[code] = station(
                n,
                [float(r["stop_lat"]), float(r["stop_lon"])],
                code if file == "rapid" else "",
            )
            if file == "ktmb":
                S[n]["ktmbId"] = code
            calls.append([n, minutes(t["arrival_time"]), minutes(t["departure_time"])])
        if l == "ETS":
            number, table = ets[number]
            assert table == [d % 1440 for n, a, d in calls], number
        if l == "SS" and "pasir" in sid:
            l = "PG"
        if len(calls) > len(routes.get(l, [])):
            routes[l] = [c[0] for c in calls]
        T.append(
            dict(
                l=l,
                id=number if file == "ktmb" else "",
                days=days,
                calls=calls,
                freq=freq[id],
                service=sid,
                start=c["start_date"],
                end=c["end_date"],
            )
        )
    if file == "ktmb":
        exceptions = read("calendar_dates")
s = BeautifulSoup((D / "ecrl.html").read_bytes(), "html.parser")
eco = [
    [6.06, 102.24],
    [5.806899, 102.368126],
    [5.70094, 102.48313],
    [5.51, 102.82],
    [5.17321, 103.09763],
    [4.73429, 103.38767],
    [4.43, 103.43],
    [4.24905, 103.38275],
    [4.15, 103.38],
    [3.97, 103.37],
    [3.87, 103.29],
    [3.74703, 103.122],
    [3.539955, 102.662],
    [3.44344, 102.31944],
    [3.51, 101.92],
    [3.23269, 101.72329],
    [3.35, 101.6],
    [3.23, 101.42],
    [3.13, 101.38],
    [3, 101.4],
]
routes["EC"] = []
for x, xy in zip(s.select("g[data-name]"), eco):
    n = station(x["data-name"], xy)
    routes["EC"].append(n)
    S[n].update(
        state=x["data-station-state"],
        url=x.get("data-map-url"),
        future="is-future" in x["class"],
    )
for table in s.select("table"):
    trains = {}
    for row in table.select("tr")[3:]:
        n = row.th.text.strip().replace("Kota SAS", "KotaSAS")
        for td in row.select("td"):
            label = td.select_one("span")
            id = label.contents[0].strip()
            days = {
                "Monday–Sunday": allDays,
                "Friday–Sunday": "567",
                "Thursday–Sunday": "4567",
                "Friday–Monday": "5671",
            }[label.small.text.split(" ·")[0]]
            t = td.select_one(".ecrl-timetable__time").text.strip()
            if t == "-":
                continue
            assert n in S and not S[n].get("future")
            m = minutes(t)
            trains.setdefault(
                id,
                dict(
                    id=id,
                    l="EC",
                    days=days,
                    calls=[],
                    kind=label.small.text.split(" · ")[1],
                ),
            )["calls"].append([n, m, m])
    T.extend(trains.values())
assert sum(t["l"] == "EC" for t in T) == 16
for n, xy in zip(
    ["Putrajaya Sentral", "Salak Tinggi", "KLIA T1", "KLIA T2"],
    [[2.93, 101.66], [2.825, 101.71], [2.755, 101.705], [2.744, 101.685]],
):
    station(n, xy)
routes["ERL"] = [
    "KL Sentral",
    "Bandar Tasik Selatan",
    "Putrajaya Sentral",
    "Salak Tinggi",
    "KLIA T1",
    "KLIA T2",
]
routes["EX"] = ["KL Sentral", "KLIA T1", "KLIA T2"]
for l, offsets, back, start, end in [
    ("ERL", [0, 8, 20, 29, 37, 40], [0, 4, 11, 20, 32, 39], 303, 318),
    ("EX", [0, 28, 33], [0, 5, 33], 300, 295),
]:
    for reverse, a, b in [(False, offsets, start), (True, back, end)]:
        freq = (
            [[b, 540, 20], [540, 1260, 15], [1260, 1380, 20]]
            if l == "EX"
            else [[b, 1441, 30]]
        )
        T.append(
            dict(
                l=l,
                id="",
                days=allDays,
                freq=freq,
                calls=[
                    [n, b + m, b + m]
                    for n, m in zip(routes[l][::-1] if reverse else routes[l], a)
                ],
            )
        )
for l, rs in routes.items():
    print(l, len(rs), "|".join(rs) if l in ["BC", "PK", "IP", "PB"] else "")
for t in T:
    for n, _, _ in t["calls"]:
        if t["l"] not in S[n].setdefault("lines", []):
            S[n]["lines"].append(t["l"])
for n in routes["EC"][-4:]:
    S[n]["lines"] = ["EC"]
assert len(shapes) == 8
assert len([t for t in T if t["l"] == "ETS"]) == 58
assert len(routes["EC"]) == 20
for k in ["ekspres", "transit"]:
    page = BeautifulSoup((D / k).read_bytes(), "html.parser").get_text(" ", strip=True)
    assert "RM65.00" in page and "15 minutes" in page, "Recheck airport products"
d = dict(
    shapes=shapes,
    stations=S,
    trips=T,
    routes=routes,
    exceptions=exceptions,
    sources=sources,
)
db = sqlite3.connect("data/rail.db")
for k, rows in d.items():
    db.execute(f"DROP TABLE IF EXISTS {k}")
    db.execute(f"CREATE TABLE {k}(key TEXT PRIMARY KEY, value JSON)")
    db.executemany(
        f"INSERT INTO {k} VALUES (?,?)",
        [
            (str(i), json.dumps(r))
            for i, r in (rows.items() if isinstance(rows, dict) else enumerate(rows))
        ],
    )
db.commit()
# Export from the same database that is used for timetable inspection.
browser = {}
for k, rows in d.items():
    table = db.execute(f"SELECT key,value FROM {k} ORDER BY rowid")
    browser[k] = (
        {i: json.loads(v) for i, v in table}
        if isinstance(rows, dict)
        else [json.loads(v) for _, v in table]
    )
db.close()
Path("snapshot.json").write_text(json.dumps(browser, separators=(",", ":")))
# Retain vector outlines, parking pictograms and the legend. Drop raster resources.
svg = fitz.open(D / "map.pdf")[0].get_svg_image()
svg = re.sub(r"<image\b[^>]*?>", "", svg, flags=re.S)
svg = re.sub(r'<use[^>]*href="#image_.*?/>', "", svg)
for code, colour in zip(
    "KGL SA BRT PK BC SK ERL EX PH KJ MR AG PYL".split(),
    "007934 00a4e4 104734 c12033 17468e 78712d 01a5b5 94368e 79242f dc1e36 7fbd42 e77424 f6ce09".split(),
):
    svg = svg.replace(
        'stroke="#' + colour + '"', 'data-line="' + code + '" stroke="#' + colour + '"'
    )
Path("alignment.svg").write_text(svg)
