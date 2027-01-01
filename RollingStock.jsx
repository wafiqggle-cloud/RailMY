import React from "react";

// Small side elevations for the network cards. The liveries are independent
// of the line colours used for navigation.
function Paint({ id, stops, horizontal = false }) {
  return (
    <linearGradient
      id={id}
      x2={horizontal ? "100%" : 0}
      y2={horizontal ? 0 : "100%"}
    >
      {stops.map(([offset, color]) => (
        <stop key={offset} offset={offset} stopColor={color} />
      ))}
    </linearGradient>
  );
}

function Chassis({ axles }) {
  return (
    <>
      <path d="M2 78H362" stroke="#425569" strokeWidth="2" />
      <path d="M8 81H362" stroke="#425569" opacity=".23" strokeWidth="3" />
      <path d="M25 76H360" stroke="#192a3a" strokeWidth="3" opacity=".25" />
      <path d="M47 59H360V69H51Z" fill="#1e2a38" />
      {axles.map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <circle cy="70" r="7.5" fill="#142132" />
          <circle cy="70" r="5" fill="#506073" stroke="#85929c" />
          <circle cy="70" r="2" fill="#18263c" />
          <path d="M-10 64H10L6 68H-6Z" fill="#222f3c" />
        </g>
      ))}
    </>
  );
}

function Pantograph({ x, paint }) {
  return (
    <g transform={`translate(${x} 0)`} fill="none" strokeLinejoin="round">
      <path d="M0 13H40M6 11H31" stroke="#293b50" strokeWidth="3" />
      <path d="M12 11L35 7L15 2M33 7L23 11" stroke={paint} strokeWidth="2" />
      <path d="M2 3L6 1.6H22L25 3" stroke="#253442" strokeWidth="2" />
    </g>
  );
}

function Windows({ xs, glass, y = 30, w = 16, h = 13 }) {
  return xs.map((x) => (
    <g key={x}>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx="2.5"
        stroke="#131f30"
        strokeWidth="1.5"
        fill={glass}
      />
      <path d={`M${x + 2} ${y + 2}h${w - 4}`} stroke="#a7c5de" opacity=".55" />
    </g>
  ));
}

// Blue floral ribbon and cab based on the exterior shown at ecrl.com.my.
function Ecrl({ metal, glass, skirt, id }) {
  const ribbon =
    "M49 62C95 49 105 19 157 20C206 20 223 50 260 48V55C216 56 194 33 158 37C116 40 110 65 49 62Z";
  return (
    <>
      <defs>
        <Paint
          id={id + "ec-blue"}
          stops={[
            [0, "#397eef"],
            [0.23, "#0750bc"],
            [0.68, "#002769"],
            [1, "#1462d4"],
          ]}
        />
        <Paint
          id={id + "ec-silk"}
          horizontal
          stops={[
            [0, "#083d9c"],
            [0.27, "#0074e0"],
            [0.57, "#309bff"],
            [0.84, "#0062d4"],
            [1, "#102f80"],
          ]}
        />
        <pattern
          id={id + "ec-batik"}
          width="39"
          height="24"
          patternUnits="userSpaceOnUse"
          patternTransform="translate(6 1) rotate(-9)"
        >
          <path
            d="M-2 18Q11 2 21 11T42 6M4 24Q15 16 30 24"
            fill="none"
            stroke="#00265c"
            strokeWidth="1.5"
          />
          <path
            d="M19 10Q16 1 26 2Q26 8 19 10M20 11Q28 7 30 16Q22 16 20 11"
            fill="#003479"
          />
          <g transform="translate(10 12)">
            {[0, 60, 120, 180, 240, 300].map((angle) => (
              <path
                key={angle}
                transform={`rotate(${angle})`}
                d="M0 0Q-7-8 0-11Q7-8 0 0"
                fill="#001e54"
                stroke="#2b92fd"
                strokeWidth=".65"
              />
            ))}
            <circle r="2.2" fill="#70ceff" />
          </g>
          <g transform="translate(34 6)" fill="#081f55">
            {[0, 90, 180, 270].map((angle) => (
              <path
                key={angle}
                transform={`rotate(${angle})`}
                d="M0 0Q-5-5 0-7Q5-5 0 0"
              />
            ))}
            <circle r="1.5" fill="#7acfff" />
          </g>
        </pattern>
      </defs>
      <Chassis axles={[99, 120, 220, 241, 281, 302]} />
      <Pantograph x={164} paint="#c32a36" />
      <path
        d="M114 15L126 9H151L157 15M204 16L215 10H248L252 16M282 15L293 10H340L346 15"
        fill="#7f8c9c"
        stroke="#677489"
      />
      <path
        fill={skirt}
        d="M12 58H360V71H310L304 65H279L275 71H247L242 65H219L213 71H129L119 65H95L90 71H48Q19 70 12 58"
      />
      <path d="M258 16H270V65H258Z" fill="#233143" />
      <path
        d="M6 54Q6 48 18 41L67 19Q79 13 101 13H258L261 18V62L258 65H38Q6 65 6 54ZM268 14H364V65H268L266 61V18Z"
        fill={metal}
        stroke="#697b92"
        strokeWidth="1.25"
      />
      <path
        d="M39 29Q70 11 106 13H258V18H96Q70 17 39 33ZM268 14H364V18H268"
        fill="#145dc3"
      />
      <path
        d="M6 52Q7 45 20 37L53 20Q66 13 86 13H106Q76 17 58 36Q24 63 6 52"
        fill={`url(#${id}ec-blue)`}
      />
      <path
        d="M19 39Q46 18 70 18L56 32Q47 39 32 40Z"
        fill={glass}
        stroke="#102342"
        strokeWidth="2"
      />
      <path d="M26 35L53 22L39 34Z" fill="#a6d9fa" opacity=".45" />
      <path
        d="M64 33Q72 24 81 23L90 23L87 32ZM94 23L103 23L102 31L91 32Z"
        fill={glass}
        stroke="#143157"
        strokeWidth="1.4"
      />
      <path
        d="M28 46L46 39L37 47L27 49Z"
        fill="#fffde5"
        stroke="#7fc4ff"
        strokeWidth="1.5"
      />
      <path d="M9 55Q26 64 58 39Q42 59 21 60Z" fill="#197be7" />
      <path d={ribbon} fill={`url(#${id}ec-silk)`} />
      <path d={ribbon} fill={`url(#${id}ec-batik)`} />
      <path
        d="M97 62Q125 43 152 41Q125 48 111 62ZM207 29Q228 44 260 45V28Z"
        fill="#12397d"
      />
      <path
        d="M116 61V23Q116 20 119 20H131Q134 20 134 23V61Z"
        stroke="#617990"
        fill="none"
      />
      <rect x="119" y="24" width="11" height="13" rx="2" fill={glass} />
      <g fill="#0754b7" transform="translate(155 52)">
        {[0, 45, 90, 135].map((a) => (
          <path
            key={a}
            d="M0-7V7"
            stroke="#0754b7"
            strokeWidth="2.8"
            transform={`rotate(${a})`}
          />
        ))}
        <text x="10" y="5" fontWeight="900" fontSize="14" letterSpacing=".1">
          ECRL
        </text>
      </g>
      <path d="M266 27H363V48H266ZM266 51H363V55H266Z" fill="#062972" />
      <Windows xs={[275, 297, 319, 341]} glass={glass} w={18} y={30} h={15} />
      <path
        d="M142 17H200M213 17H247M277 17H354"
        stroke="#e7f7ff"
        strokeDasharray="3 2"
      />
    </>
  );
}

function Ets({ metal, glass, skirt }) {
  return (
    <>
      <Chassis axles={[67, 88, 210, 231, 275, 296]} />
      <Pantograph x={272} paint="#48596c" />
      <path
        fill="#788797"
        d="M60 14L70 8H114L121 14M154 14L162 9H218L229 14M311 14L320 9H352L361 14"
      />
      <path
        d="M22 57H360V72H305L299 65H271L267 71H238L232 64H208L202 71H94L89 65H63L57 72H37Z"
        fill={skirt}
      />
      <path fill="#273645" d="M248 16H259V65H248Z" />
      <path
        d="M7 50Q12 14 43 13H248L250 19V64H24Q7 63 7 50ZM257 14H364V64H256V21Z"
        fill={metal}
        stroke="#687588"
        strokeWidth="1.3"
      />
      <path
        d="M46 14H249V19H62Q51 19 49 27L44 41L33 40Z M257 15H362V19H257Z"
        fill="#db2836"
      />
      <path
        d="M7 48Q9 20 33 15L44 14L36 41L29 45L33 64Q4 63 7 48"
        fill="#ffcb11"
      />
      <path d="M10 38Q16 14 37 13H51Q44 17 39 39L33 43H13Z" fill="#152134" />
      <path d="M14 35L23 20H42L36 36Z" fill={glass} stroke="#526883" />
      <path d="M25 21H35L22 34H17Z" fill="#b4d5e2" opacity=".38" />
      <path d="M38 42L51 35L47 45L37 47Z" fill="#20334a" />
      <path d="M40 43L48 39L45 43Z" fill="#fffdd8" />
      <path
        d="M53 34L58 22H73V34Z"
        fill={glass}
        stroke="#26364a"
        strokeWidth="1.6"
      />
      <path d="M78 24H249V45H78ZM256 24H363V45H256Z" fill="#28384a" />
      <Windows
        xs={[108, 131, 154, 177, 200, 223, 288, 311, 334]}
        glass={glass}
      />
      <path d="M56 48H250M256 48H362" stroke="#e7272f" strokeWidth="2" />
      <path d="M65 51H250M256 51H362" stroke="#154589" strokeWidth="2" />
      {[81, 264].map((x) => (
        <g key={x}>
          <rect
            x={x}
            y="20"
            width="17"
            height="42"
            rx="2"
            fill={metal}
            stroke="#596c81"
          />
          <rect x={x + 3} y="26" width="11" height="15" rx="2" fill={glass} />
        </g>
      ))}
      <text
        x="125"
        y="61"
        fill="#053d79"
        fontSize="11"
        fontWeight="900"
        fontStyle="italic"
      >
        ETS
      </text>
      <path d="M120 57H106L118 60ZM122 55H103L116 53Z" fill="#df2335" />
    </>
  );
}

// KTMB class 25 locomotive, as seen on the Ekspres Rakyat Timuran.
function Intercity({ metal, glass, skirt }) {
  return (
    <>
      <Chassis axles={[45, 63, 81, 175, 193, 211, 274, 296]} />
      <path
        d="M15 57H231V68H15ZM88 64H163V74H88ZM241 58H361V69H245Z"
        fill="#263344"
      />
      <path d="M9 65H32V76H10ZM5 60H40V65H5Z" fill="#1b293b" />
      <path d="M11 66L19 75M22 66L30 75" stroke="#f8c630" strokeWidth="4" />
      <path
        d="M11 15L36 5H69L92 15L210 15L229 21V60H11Z"
        fill={metal}
        stroke="#566578"
        strokeWidth="1.4"
      />
      <path d="M10 16L35 4H69L94 15H76L61 11H29Z" fill="#47576d" />
      <path d="M28 11H63L71 16H17Z" fill="#95a2ac" />
      <path d="M94 18H210L223 22V47H94Z" fill="#8592a4" />
      <path d="M102 22H147V46H102ZM153 22H208V46H153Z" fill="#303e4e" />
      {Array.from({ length: 7 }, (_, i) => (
        <path
          key={i}
          d={`M103 ${24 + i * 3}h43m8 0h53`}
          stroke="#8794a0"
          strokeWidth="1.2"
        />
      ))}
      <path d="M10 42H61L97 49H229V53H96L61 46H10Z" fill="#0b3982" />
      <path d="M10 49H60L96 55H229V57H94L60 51H10Z" fill="#f8bd23" />
      <path d="M10 53H61L95 58H229V61H94L61 57H10Z" fill="#cb2334" />
      <path d="M12 16H47V59H12Z" fill="#273a53" opacity=".18" />
      <Windows xs={[14, 31, 52]} y={19} w={13} h={12} glass={glass} />
      <rect
        x="72"
        y="18"
        width="16"
        height="41"
        rx="2"
        fill="none"
        stroke="#445671"
      />
      <rect x="74" y="21" width="11" height="12" rx="2" fill={glass} />
      <path d="M26 9H35V17H26Z" fill="#142333" />
      <circle cx="30.5" cy="13" r="3" fill="#fff8c4" />
      <path d="M20 34H41V42H20Z" fill="#142333" />
      <text fill="#ffd666" x="22" y="41" fontSize="7" fontWeight="800">
        2501
      </text>
      <path
        d="M5 61V43H50V61M20 43V62M43 43V62M63 9V3H70M98 14V11H139V15M155 14V10H193V15"
        stroke="#4e5b66"
        strokeWidth="2"
        fill="none"
      />
      <path d="M232 62H249" stroke="#203041" strokeWidth="7" />
      <path d="M245 63V21L251 15H364V64Z" fill={metal} stroke="#67798c" />
      <path d="M245 24H361V43H245Z" fill="#102f60" />
      <path d="M245 46H361" stroke="#e32d38" strokeWidth="3" />
      <path d="M245 50H361" stroke="#f6ba21" strokeWidth="2" />
      <path d="M245 61H361" stroke={skirt} strokeWidth="6" />
      <Windows xs={[273, 296, 319, 342]} glass={glass} y={27} h={13} />
      <rect
        x="249"
        y="21"
        width="16"
        height="39"
        fill="#b4c1cb"
        stroke="#65748c"
      />
      <rect x="252" y="26" width="10" height="13" fill={glass} />
    </>
  );
}

function Rapid({ metal, glass, skirt }) {
  return (
    <>
      <Chassis axles={[40, 60, 166, 186, 236, 256, 335, 355]} />
      <path d="M13 51H361V67H19Z" fill={skirt} />
      <path d="M198 15H221V65H198Z" fill="#1d2a3a" />
      <path
        d="M204 17V64M209 17V64M214 17V64"
        stroke="#65727d"
        strokeWidth="2"
      />
      <path
        d="M27 14L40 7H88L100 14M124 14L136 7H175L189 14M233 14L248 7H298L308 14"
        fill="#7b8995"
      />
      <path
        d="M8 42Q9 12 32 12H199L201 16V63H25Q8 62 8 42ZM218 15L221 12H363V63H218Z"
        fill={metal}
        stroke="#57697e"
        strokeWidth="1.4"
      />
      <path
        d="M9 34Q10 12 32 12H200V19H53L41 32ZM218 12H362V19H218Z"
        fill="#da2033"
      />
      <path
        d="M8 41L12 27Q17 16 32 16H45L39 46L26 53Q10 52 8 41"
        fill="#142539"
      />
      <path d="M12 40L15 29H38L34 43H13Z" fill={glass} stroke="#465c6e" />
      <path d="M18 30H28L20 41H13Z" fill="#93bed1" opacity=".5" />
      <path d="M21 24H36" stroke="#ffbf58" strokeWidth="2.4" />
      <path
        d="M8 43L39 45L58 51H201V61H41L21 59Q10 57 8 43M218 51H361V61H218Z"
        fill="#0b4c9a"
      />
      <path
        d="M12 48L38 50L61 55H201M218 55H361"
        stroke="#fbfbfa"
        strokeWidth="2.5"
        fill="none"
      />
      <path d="M9 49L36 52L50 60H22Q12 57 9 49" fill="#db2031" />
      <path d="M12 45L18 46M28 46L36 46" stroke="#fff2ca" strokeWidth="3" />
      <path d="M43 23H200V46H42ZM218 23H361V46H218Z" fill="#26384a" />
      <Windows
        xs={[46, 92, 112, 158, 178, 222, 270, 290, 336]}
        y={26}
        h={17}
        glass={glass}
      />
      {[66, 132, 244, 310].map((x) => (
        <g key={x}>
          <rect
            x={x}
            y="20"
            width="22"
            height="42"
            rx="2"
            stroke="#9b1a34"
            fill="#e12b36"
          />
          <rect x={x + 2} y="25" width="8" height="18" rx="1" fill={glass} />
          <rect x={x + 12} y="25" width="8" height="18" rx="1" fill={glass} />
          <path d={`M${x + 11} 21V62`} stroke="#651734" />
        </g>
      ))}
    </>
  );
}

const models = {
  ECRL: Ecrl,
  "KTM ETS": Ets,
  "KTM Intercity": Intercity,
  "Rapid KL": Rapid,
};
export default function RollingStock({ name }) {
  const Model = models[name];
  const id = React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg
      className="stock"
      viewBox="0 0 360 84"
      preserveAspectRatio="xMaxYMax meet"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      fontFamily="Arial, sans-serif"
    >
      <defs>
        <Paint
          id={id + "metal"}
          stops={[
            [0, "#bfcddd"],
            [0.15, "#fff"],
            [0.61, "#fafcfe"],
            [0.86, "#e4eaf1"],
            [1, "#98abba"],
          ]}
        />
        <Paint
          id={id + "glass"}
          stops={[
            [0, "#102235"],
            [0.42, "#406482"],
            [0.5, "#203a54"],
            [1, "#081422"],
          ]}
        />
        <Paint
          id={id + "skirt"}
          stops={[
            [0, "#8d9ba9"],
            [0.55, "#516072"],
            [1, "#263644"],
          ]}
        />
      </defs>
      <Model
        id={id}
        metal={`url(#${id}metal)`}
        glass={`url(#${id}glass)`}
        skirt={`url(#${id}skirt)`}
      />
    </svg>
  );
}
