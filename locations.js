import { S, R, T } from "./engine.js";
// Coordinates in the supplied alignment artwork, normalized to 1050 high.
export const kl = {},
  pts = {};
function plot(l, s) {
  let pairs = s.split(" ").map((p) => p.split(",").map(Number));
  if (pairs.length !== R[l].length) throw Error(l + " coordinate count");
  pts[l] = Object.fromEntries(R[l].map((n, i) => [n, pairs[i]]));
  Object.assign(kl, pts[l]);
}
plot(
  "BC",
  "366,143 366,180 366,215 366,235 366,257 366,301 366,331 366,420 366,456 393,482 426,482 537,482 560,505 593,548 593,573 593,586 593,599 593,612 593,625 593,638 593,652 593,665 593,678 593,691 593,704 593,717 620,734",
);
plot(
  "PK",
  "114,144 89,161 89,177 89,192 89,208 89,223 129,240 179,240 265,159 287,223 287,239 287,253 359,301 359,331 359,420 359,472 364,536 363,555 360,567 324,585 293,585 260,585 227,585 206,597 165,597 140,608 140,621 140,634 120,644 108,662 96,685 96,701 96,720 96,739 96,755",
);
plot(
  "KJ",
  "250,773 223,773 196,773 176,750 176,734 176,718 176,674 158,648 158,634 158,612 158,560 158,544 158,529 178,514 203,514 235,514 261,514 280,514 303,514 315,533 356,536 357,507 363,463 412,431 420,367 512,319 512,302 512,293 512,283 512,251 512,237 512,222 512,207 512,192 512,178 512,163 512,143",
);
plot(
  "AG",
  "625,144 625,178 625,219 625,260 625,300 625,357 625,374 578,387 562,387 525,387 475,387 424,362 420,331 420,322 420,301 420,272 420,231 420,215",
);
plot(
  "PH",
  "256,773 286,773 314,773 337,745 337,726 337,701 337,676 337,654 337,638 337,621 381,585 405,585 429,585 498,556 577,488 577,465 577,449 597,416 578,398 562,398 525,398 475,398 417,369 409,331 409,322 409,301 409,272 409,231 409,215",
);
plot(
  "KGL",
  "203,290 203,315 203,334 203,350 203,367 203,382 203,401 203,422 239,443 295,443 330,443 418,431 475,405 504,360 578,357 603,357 625,357 649,369 649,391 649,414 648,437 648,453 648,470 648,486 648,503 648,522 648,541 648,554 605,573",
);
plot(
  "PYL",
  "203,296 203,274 203,251 203,213 203,192 231,170 265,170 298,170 319,170 341,170 356,201 356,215 356,235 356,251 356,260 414,272 476,272 499,272 520,272 578,301 578,323 578,357 578,393 469,518 487,542 498,556 524,598 524,612 524,626 524,640 524,655 524,669 524,684 524,698 524,712 537,721",
);
plot(
  "MR",
  "394,465 450,452 471,429 524,393 524,373 524,350 524,333 524,319 483,308 458,287 420,278",
);
plot("BRT", "219,617 242,630 272,630 295,653 281,674 234,674 182,674");
plot(
  "SA",
  "196,382 151,400 151,420 151,442 151,461 151,560 123,569 100,569 89,577 89,592 89,610 89,626 89,644 89,662 117,671 163,688 163,707 163,722 163,739 163,754",
);
plot("ERL", "363,485 554,505 554,721 554,749 554,768 509,785");
plot("EX", "363,477 548,768 509,779");
R.SK = ["KL Sentral", "Subang Jaya", "Terminal Skypark"];
S["Terminal Skypark"] = {
  lines: ["SK"],
  codes: [],
  xy: [3.13, 101.55],
  future: true,
};
plot("SK", "363,489 165,591 95,482");
Object.assign(kl, {
  "KL Sentral": [363, 470],
  Titiwangsa: [414, 276],
  "Bandar Utama": [203, 382],
  "Masjid Jamek": [420, 366],
  "Chan Sow Lin": [578, 393],
  "Bandar Tasik Selatan": [564, 501],
  "Subang Jaya": [161, 605],
  "Kampung Batu": [361, 215],
  "Putra Heights": [253, 773],
  "Sungai Buloh": [179, 240],
});
export const south =
  "Pulau Sebang / Tampin|Batang Melaka|Gemas|Segamat|Labis|Bekok|Paloh|Kluang|Rengam|Layang Layang|Kulai|Kempas Baru|JB Sentral".split(
    "|",
  );
export const north = [
  ...R.PB.slice(0, -2),
  ...R.IP.slice(3),
  "Batu Gajah",
  "Kampar",
  "Tapah Road",
  "Sungkai",
  "Slim River",
  "Tanjung Malim",
];
const sh = T.filter((t) => t.l === "SH");
export const east = [
  ...new Set([0, 4, 6].flatMap((i) => sh[i].calls.map((c) => c[0]))),
];
const main = [...north, ...R.PK.slice(1, 16), ...R.BC.slice(9, -1), ...south];
const ets = main.filter((n) => S[n].lines.includes("ETS"));
export const tracks = {
  ...R,
  ETS: ets,
  SH: east,
  ERT: [...south.slice(2).reverse(), ...east.slice(1)],
};
export const national = {};
const column = (list, x, y, step) =>
  list.forEach((n, i) => (national[n] = [x, y + i * step]));
column(main, 180, 50, 17);
column(["Butterworth", "Bukit Tengah"], 62, 169, 30);
column(east.slice(1).reverse(), 500, 55, 18);
column(R.EC.slice(0, 16), 814, 70, 33);
column(R.EC.slice(16), 814, 605, 35);
column(["Woodlands CIQ"], 180, national["JB Sentral"][1] + 35, 1);
national["Pasir Gudang"] = [410, national["Kempas Baru"][1]];
national["Subang Jaya"] = [50, national["KL Sentral"][1] + 22];
national.Gombak = [356, 581];
national["Pasar Seni"] = [320, 714];
national["Muzium Negara"] = [305, 765];
national["KLIA T1"] = [376, 913];
national["KLIA T2"] = [376, 943];
national["Salak Tinggi"] = [376, 883];
national["Putrajaya Sentral"] = [376, 853];
national["Subang Jaya"] = [290, 789];

export const netTracks = {
  ETS: ets,
  PB: R.PB,
  IP: R.IP,
  BC: R.BC.slice(8),
  PK: R.PK.slice(0, 16),
  SH: east,
  ERT: tracks.ERT,
  ST: R.ST,
  EC: R.EC,
  SS: R.SS,
  PG: R.PG,
  KJ: ["KL Sentral", "Pasar Seni", "Gombak"],
  ERL: R.ERL,
  EX: R.EX,
};
export const extra = [
  ["Bukit Mertajam", "Butterworth"],
  ["KL Sentral", "Subang Jaya"],
];
export const legPath = (leg, paths = tracks) => {
  const list = paths[leg.l] || [],
    a = list.indexOf(leg.from),
    b = list.indexOf(leg.to);
  if (leg.l === "ETS" && (a < 0 || b < 0)) {
    const via = (n) =>
      n === "Butterworth"
        ? "Bukit Mertajam"
        : n === "Subang Jaya"
          ? "KL Sentral"
          : n;
    let x = via(leg.from),
      y = via(leg.to);
    if (list.includes(x) && list.includes(y))
      return [
        ...new Set([
          leg.from,
          ...legPath({ ...leg, from: x, to: y }, paths),
          leg.to,
        ]),
      ];
  }
  if (a < 0 || b < 0) return leg.stops;
  return a < b ? list.slice(a, b + 1) : list.slice(b, a + 1).reverse();
};
