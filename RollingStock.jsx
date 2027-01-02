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
function EcrlLogo() {
  return (
    <>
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
    </>
  );
}

function Ecrl({ moving, metal, glass, skirt, id }) {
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
      {!moving && <EcrlLogo />}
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

function EtsLogo() {
  return (
    <>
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

function Ets({ moving, metal, glass, skirt }) {
  return (
    <>
      <Chassis axles={[67, 88, 210, 231, 275, 296]} />
      {!moving && <Pantograph x={272} paint="#48596c" />}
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
      {!moving && <EtsLogo />}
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

function KelanaJaya({ metal, glass, skirt }) {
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

// These are line illustrations, not live vehicle assignments. Ampang and
// Sri Petaling use the same train family.
function Doors({ positions, paint, glass, y = 19, width = 25 }) {
  return positions.map((x) => (
    <g key={x} transform={`translate(${x} ${y})`}>
      <rect width={width} height="43" rx="2" fill={paint} stroke="#14284080" />
      <path d={`M${width / 2} 0v43`} stroke="#192939" strokeWidth="1.3" />
      {[0, 1].map((i) => (
        <rect
          key={i}
          x={2 + (i * width) / 2}
          y="5"
          width={width / 2 - 4}
          height="19"
          rx="2"
          fill={glass}
          stroke="#0b1829"
        />
      ))}
      <path d={`M2 40H${width - 2}`} stroke="#ffffff80" />
    </g>
  ));
}

function Roof() {
  return (
    <g>
      <path
        fill="#56697c"
        d="M54 15L64 7H112L122 15M141 15L148 8H185L192 15M245 15L254 7H318L328 15"
      />
      <path
        stroke="#a2afba"
        strokeWidth="3"
        d="M68 9H110M151 10H181M258 9H315"
      />
    </g>
  );
}

// MRT Corp exterior references, Kajang Line and Putrajaya Line.
function Mrt({ metal, glass, skirt, putrajaya = false }) {
  return (
    <>
      <Chassis axles={[54, 73, 172, 191, 242, 261, 331, 350]} />
      <Roof />
      <path d="M35 14H360V67H28L14 57Z" fill={skirt} />
      <path
        d="M6 56L19 18Q21 12 33 12H206V64H14Z M216 12H361V64H216Z"
        fill={metal}
        stroke="#485867"
        strokeWidth="1.5"
      />
      <path d="M207 16H215V64H207Z" fill="#1e2735" />
      <path d="M210 18V63M213 18V63" stroke="#707d8a" />
      {putrajaya ? (
        <>
          <path
            fill="#404353"
            d="M19 16Q25 10 39 10H206V15H49L42 20H18ZM216 10H361V15H216Z"
          />
          <path
            fill="#ed2435"
            d="M6 50L18 18Q22 12 41 14H206V20H44Q47 42 66 62H20Q5 62 6 50ZM216 14H361V20H216Z"
          />
          <path fill="#a80d28" d="M9 49L33 47L57 61H20Q8 60 9 49" />
          <path fill="#161e2d" d="M10 38L19 15Q30 8 42 11L32 36Q28 42 10 38Z" />
          <path fill={glass} d="M14 34L20 21H35L29 34Z" />
          <path fill="#152435" d="M38 32L47 45L35 40ZM43 22L47 22L51 32H43Z" />
          <path stroke="#fff4c0" strokeWidth="3" d="M38 36L41 40" />
          <path fill="#717884" d="M62 51H206V56H65ZM216 51H362V56H216Z" />
        </>
      ) : (
        <>
          <path d="M8 47L20 15L33 11H43L31 47L24 56H12Z" fill="#223040" />
          <path d="M13 38L21 19H37L30 38Z" fill={glass} stroke="#63788a" />
          <path d="M8 48L32 48L40 39L35 53L23 61H13Z" fill="#394453" />
          <path d="M9 51L23 52L19 58H12Z" fill="#dce4ee" />
          <path d="M40 40L45 23H54V40Z" fill={glass} />
          <path d="M38 44L42 45L38 49Z" fill="#fff" stroke="#00b5d7" />
          {["#0d8f9c", "#172135", "#c9283b"].map((color, i) => (
            <path
              key={color}
              d={`M41 ${51 + i * 3}H206M216 ${51 + i * 3}H361`}
              stroke={color}
              strokeWidth="2.8"
            />
          ))}
        </>
      )}
      <Windows
        xs={[94, 124, 187, 221, 277, 307]}
        glass={glass}
        w={17}
        y={25}
        h={18}
      />
      <Doors
        positions={[58, 154, 242, 338]}
        width={30}
        paint={putrajaya ? "#ffc42c" : "#303947"}
        glass={glass}
      />
    </>
  );
}

function Ampang({ metal, glass, skirt }) {
  return (
    <>
      <Chassis axles={[47, 65, 141, 159, 202, 220, 301, 319]} />
      <Roof />
      <path d="M17 57H360V66H22Z" fill={skirt} />
      <path
        d="M8 43Q11 13 31 12H360V63H30Q8 62 8 43"
        fill={metal}
        stroke="#54677a"
        strokeWidth="1.5"
      />
      <path d="M8 44Q8 12 32 11H360V16H49L41 47Q19 57 8 44" fill="#d42139" />
      <path d="M11 37Q16 14 30 14H42L35 39Q21 45 11 37" fill="#121f34" />
      <path d="M14 35L20 22H37L33 35Z" fill={glass} />
      <path d="M22 19H35" stroke="#ffc147" strokeWidth="2" />
      <path d="M12 41L17 43M29 43L35 40" stroke="#fffad6" strokeWidth="3" />
      <path d="M44 22H360V45H42Z" fill="#172b43" />
      <path fill="#125398" d="M10 49Q25 57 45 48H361V55H43Q20 63 10 49" />
      <path d="M28 60L49 58H360" stroke="#dd2537" strokeWidth="3" />
      <Windows
        xs={[47, 95, 115, 162, 189, 234, 254, 300, 320]}
        glass={glass}
        y={25}
        h={17}
        w={15}
      />
      <Doors
        positions={[67, 134, 207, 274, 340]}
        width={22}
        paint={metal}
        glass={glass}
      />
      <path d="M178 13H187V64H178Z" fill="#344556" />
      <path d="M180 16V62M184 16V62" stroke="#8898a1" />
    </>
  );
}

function ShahAlam({ metal, glass, skirt }) {
  return (
    <>
      <Chassis axles={[49, 70, 157, 178, 226, 247, 328, 349]} />
      <Roof />
      <path d="M13 50H360V67H32Z" fill={skirt} />
      <path
        d="M7 48L14 26Q18 13 36 12H361V63H30Q7 62 7 48"
        fill={metal}
        stroke="#46596b"
        strokeWidth="1.5"
      />
      <path
        fill="#112639"
        d="M8 44Q13 12 36 12H49L55 21H361V45H51L30 52L12 51Z"
      />
      <path d="M14 39L21 22H42L35 39Z" fill={glass} />
      <path d="M24 18H41" stroke="#fbbd38" strokeWidth="2" />
      <path
        fill="#1265a4"
        d="M8 45Q17 61 38 41L51 15H360V19H55L48 44L33 54H12Z"
      />
      <path d="M10 51L27 55L48 48H361V54H50L31 60L14 57Z" fill="#dc2838" />
      <path d="M16 46L23 47M32 45L39 39" stroke="#fff" strokeWidth="3" />
      <Windows
        xs={[54, 107, 131, 182, 219, 270, 294, 347]}
        glass={glass}
        w={18}
        h={17}
        y={25}
      />
      <Doors positions={[77, 154, 240, 317]} paint="#2071ad" glass={glass} />
      <path fill="#304557" d="M204 13H215V65H204Z" />
      <path d="M206 15V64M210 15V64M213 15V64" stroke="#8c9aa6" />
    </>
  );
}

function Monorail({ metal, glass, skirt }) {
  return (
    <>
      <path fill="#21384b" d="M34 53H360V69H63Z" />
      <path
        fill={skirt}
        d="M26 55H360V65H278L265 72H211L201 65H105L96 72H58Z"
      />
      <path
        d="M6 47Q9 24 37 15Q48 10 74 10H170V62H53Q6 62 6 47ZM181 10H360V62H181Z"
        fill={metal}
        stroke="#526574"
        strokeWidth="1.5"
      />
      <path
        fill="#173953"
        d="M8 42Q21 13 60 13H169V41H47Q22 46 8 42ZM181 13H360V41H181Z"
      />
      <path d="M15 37Q22 22 46 18L36 36Z" fill={glass} />
      <path
        fill="#005994"
        d="M9 49Q32 56 63 44H170V50H64Q20 60 9 49ZM181 44H360V50H181Z"
      />
      <path
        fill="#df293b"
        d="M11 53Q34 61 69 52H170V58H71Q32 65 11 53ZM181 52H360V58H181Z"
      />
      <path d="M16 46L29 45" stroke="#fffae1" strokeWidth="3.5" />
      <Windows
        xs={[48, 94, 114, 184, 231, 251, 299, 319]}
        glass={glass}
        y={19}
        h={18}
        w={16}
      />
      <Doors
        positions={[67, 136, 204, 272, 341]}
        y={15}
        paint={metal}
        glass={glass}
      />
      <path fill="#384958" d="M171 14H180V61H171Z" />
      <path stroke="#7e909e" d="M174 15V60M177 15V60" />
    </>
  );
}

function Sunway({ glass }) {
  return (
    <>
      <path
        d="M53 68V21Q53 8 68 8H305Q315 8 315 18V71H54Z"
        fill="#fff"
        stroke="#263e53"
        strokeWidth="1.5"
      />
      <path d="M101 8L111 3H224L235 8M251 8L260 3H300L306 8" fill="#7f909b" />
      <path d="M53 43V19Q53 9 68 9H314V45H53Z" fill="#142735" />
      <path d="M54 47H200L241 56H315V70H54Z" fill="#1a7845" />
      <path
        d="M54 62L139 53H230L303 42H315V48L236 61H142L54 67Z"
        fill="#8fce39"
      />
      <path d="M52 18H44V33" stroke="#1a3044" strokeWidth="3" fill="none" />
      <path d="M57 39V27H80V40Z" fill={glass} />
      <path d="M58 19H78" stroke="#ffbe42" strokeWidth="3" />
      <Windows
        xs={[117, 145, 173, 236, 264, 292]}
        glass={glass}
        w={23}
        y={17}
        h={23}
      />
      {[85, 201].map((x) => (
        <g key={x}>
          <rect x={x} y="14" width="29" height="55" rx="2" fill="#0c2234" />
          <path
            stroke="#39546a"
            strokeWidth="10"
            d={`M${x + 8} 20V64M${x + 21} 20V64`}
          />
        </g>
      ))}
      {[139, 263].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="67" r="13" fill="#142435" />
          <circle cx={cx} cy="67" r="7" fill="#c4ced3" />
          <circle cx={cx} cy="67" r="3.5" fill="#506771" />
        </g>
      ))}
      <path d="M54 53H63" stroke="#fff6db" strokeWidth="4" />
      <text x="164" y="62" fontWeight="900" fill="#fff" fontSize="12">
        BRT
      </text>
    </>
  );
}

const models = {
  ECRL: Ecrl,
  "KTM ETS": Ets,
  "KTM Intercity": Intercity,
  KJ: KelanaJaya,
  PH: Ampang,
  AG: Ampang,
  SA: ShahAlam,
  KGL: Mrt,
  PYL: (props) => <Mrt {...props} putrajaya />,
  MR: Monorail,
  BRT: Sunway,
};
// Coordinates in each illustration: middle of the gangway, then a seam
// between windows. Reflect that half-car to close the body on the far end.
const formations = {
  ECRL: [263, 339, 4, 12, EcrlLogo],
  "KTM ETS": [253, 332, 4, 11, EtsLogo],
  "KTM Intercity": [241, 339, 5, 15],
  KJ: [209, 288, 2, 9],
  AG: [182, 273, 4, 12],
  PH: [182, 273, 4, 12],
  SA: [209, 292, 1, 8],
  KGL: [211, 296, 2, 9.5],
  PYL: [211, 296, 2, 10.5],
  MR: [175, 270, 2, 10],
};

function Guideway({ name, offset = 0 }) {
  if (name === "BRT")
    return <path d="M0 81H1200" stroke="#647689" strokeWidth="3" />;
  if (name === "MR")
    return (
      <>
        <path d="M0 65H1200V80H0Z" fill="#9daab3" />
        <path d="M0 68H1200M0 80H1200" stroke="#536475" strokeWidth="2" />
      </>
    );
  return (
    <>
      <path d={`M${-offset} 78H1200`} stroke="#425569" strokeWidth="2" />
      <path
        d={`M${-offset} 81H1200`}
        stroke="#425569"
        opacity=".23"
        strokeWidth="3"
      />
    </>
  );
}

function Formation({ name, paint, moving, loop, offset = 0 }) {
  const Model = models[name];
  const id = React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
  if (!moving)
    return (
      <>
        <Guideway name={name} />
        <Model {...paint} />
      </>
    );
  const [joint, middle, count, duration, Logo] = formations[name] || [
    0, 0, 0, 6,
  ];
  const car = 2 * (middle - joint);
  const tail = joint + count * car;
  const loco = name === "KTM Intercity";
  const length = name === "BRT" ? 316 : loco ? tail : tail + joint;
  const pitch = length + Math.max(94, offset);
  const drawing = "#" + id + "drawing";
  return (
    <>
      <Guideway name={name} offset={offset} />
      <defs>
        <g id={id + "drawing"}>
          <Model {...paint} moving />
        </g>
        {count > 0 && (
          <>
            <clipPath id={id + "front"}>
              <rect width={joint + 0.5} height="84" />
            </clipPath>
            <clipPath id={id + "half"}>
              <rect x={joint} width={car / 2 + 0.5} height="84" />
            </clipPath>
            <g id={id + "cab"}>
              <use href={drawing} clipPath={`url(#${id}front)`} />
            </g>
            <g id={id + "coach"}>
              <use href={drawing} clipPath={`url(#${id}half)`} />
              <use
                href={drawing}
                transform={`translate(${2 * middle} 0) scale(-1 1)`}
                clipPath={`url(#${id}half)`}
              />
            </g>
          </>
        )}
        <g id={id + "train"}>
          {count ? (
            <>
              <use href={"#" + id + "cab"} />
              {Logo && <Logo />}
              {Array.from({ length: count }, (_, i) => (
                <use key={i} href={"#" + id + "coach"} x={i * car} />
              ))}
              {name === "KTM ETS" && (
                <>
                  <Pantograph x={272} paint="#48596c" />
                  <Pantograph x={tail - 59} paint="#48596c" />
                </>
              )}
              {loco ? (
                <path
                  d={`M${tail - 6} 48v6`}
                  stroke="#e32230"
                  strokeWidth="4"
                />
              ) : (
                <>
                  <use
                    href={"#" + id + "cab"}
                    transform={`translate(${length} 0) scale(-1 1)`}
                  />
                  {Logo && (
                    <g
                      transform={`translate(${length - (name === "ECRL" ? 348 : 251)} 0)`}
                    >
                      <Logo />
                    </g>
                  )}
                </>
              )}
            </>
          ) : (
            <use href={drawing} />
          )}
        </g>
      </defs>
      <g
        className="stockRun"
        data-length={length}
        style={
          loop
            ? { "--pitch": -pitch + "px", "--cycle": duration + "s" }
            : undefined
        }
      >
        <use href={"#" + id + "train"} />
        {loop && (
          <>
            <use href={"#" + id + "train"} x={pitch} />
            {pitch < 650 && <use href={"#" + id + "train"} x={2 * pitch} />}
          </>
        )}
      </g>
    </>
  );
}

export default function RollingStock({ name, moving = false, loop = false }) {
  const id = React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const paint = {
    id,
    metal: `url(#${id}metal)`,
    glass: `url(#${id}glass)`,
    skirt: `url(#${id}skirt)`,
  };
  return (
    <svg
      className="stock"
      viewBox="0 0 360 84"
      preserveAspectRatio={moving ? "xMinYMax meet" : "xMaxYMax meet"}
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
      {name === "Rapid KL" ? (
        <>
          <g transform="scale(.72)">
            <Formation name="PYL" paint={paint} moving={moving} />
          </g>
          <g transform="translate(85 12) scale(.75)">
            <Formation name="KJ" offset={114} paint={paint} moving={moving} />
          </g>
          <g transform="translate(169 23) scale(.74)">
            <Formation name="KGL" offset={229} paint={paint} moving={moving} />
          </g>
        </>
      ) : (
        <Formation
          key={name}
          name={name}
          paint={paint}
          moving={moving}
          loop={loop}
        />
      )}
    </svg>
  );
}
