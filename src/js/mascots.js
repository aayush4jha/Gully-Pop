/* GULLY POP — the Gully Gang. Five makhana characters on one shared "platform toy" body.
   GP.mascot(id, {expr}) returns a <g> drawn in a 240 x 300 box (feet at ~y 278). */
(function () {
  const GP = window.GP, C = GP.C, INK = C.ink;
  const SKIN = '#FFF1D6';

  /* ----- character bible ----- */
  GP.M = {
    makku: {
      name: 'MAKKU', role: 'The OG', flavour: 'classic', color: C.yellow, sneaker: [C.yellow, INK],
      bio: 'First puff out of the pond and never lets anyone forget it. Oversized shades, gold chain, zero stress. Makku sets the tone and everyone else follows.',
      traits: ['Unbothered', 'Loyal', 'Main character'], gear: ['Oversized wraparound shades', '"OG" gold chain', 'Yellow high-tops'],
      line: 'Original hoon, copy nahi.', lineEn: "I'm the original, not a copy.",
      patches: [[150, 86, 14, 3], [70, 150, 11, 4], [168, 176, 9, 5]],
      exprs: { cool: { eyes: 'shades', mouth: 'smirk', arms: ['hip', 'wave'] }, hype: { eyes: 'shades', mouth: 'grin', arms: ['up', 'up'] }, shook: { eyes: 'shadesDown', mouth: 'o', arms: ['out', 'out'] } },
    },
    tadka: {
      name: 'TADKA', role: 'The Rebel', flavour: 'peri', color: C.orange, sneaker: [C.red, C.yellow],
      bio: 'Runs hot, talks fast, breaks rules for fun. Flame mohawk, bandana, and an allergy to anything mild.',
      traits: ['Fearless', 'Loud', 'Bit of a menace'], gear: ['Flame mohawk', 'Red paisley bandana', 'Flame-decal kicks'],
      line: 'Thanda? Never heard of her.', lineEn: 'Mild? Never heard of it.',
      patches: [[72, 140, 13, 6], [160, 160, 10, 7], [128, 196, 8, 8]],
      exprs: { rage: { eyes: 'angry', mouth: 'teeth', arms: ['down', 'up'] }, spicy: { eyes: 'angry', mouth: 'tongue', arms: ['out', 'up'] }, smug: { eyes: 'wink', mouth: 'smirk', arms: ['hip', 'hip'] } },
    },
    chillu: {
      name: 'CHILLU', role: 'The Chill Gamer', flavour: 'cream', color: C.green, sneaker: [C.white, C.green], sleeve: C.green,
      bio: 'Hoodie up, headphones on, permanently on 1% battery. Speaks mostly in lo-fi beats and "gg". Never rushed, never rattled.',
      traits: ['Laid-back', 'Night owl', 'Secret try-hard'], gear: ['Neon hoodie', 'Over-ear headphones', 'Controller (always)', 'Spring-onion antenna'],
      line: 'Bro, lag mat kar.', lineEn: "Bro, don't lag.",
      patches: [[160, 120, 12, 9], [74, 112, 9, 10], [150, 168, 8, 11]],
      exprs: { chill: { eyes: 'sleepy', mouth: 'smile', arms: ['hold', 'hold'], prop: 'controller' }, gg: { eyes: 'happy', mouth: 'grin', arms: ['up', 'up'] }, afk: { eyes: 'closed', mouth: 'o', arms: ['down', 'down'], extra: 'zzz' } },
    },
    dhamaka: {
      name: 'DHAMAKA', role: 'The Hype Machine', flavour: 'cheese', color: C.purple, sneaker: [C.violet, C.gold],
      bio: 'Turns every room into a party and every snack into an event. Cheese-drip hair, star-struck eyes, volume stuck at 11.',
      traits: ['Energetic', 'Dramatic', 'Big heart'], gear: ['Molten cheese hairdo', 'Star eyes', 'Purple platform kicks'],
      line: 'Volume badhao!', lineEn: 'Turn it up!',
      patches: [[76, 150, 11, 12], [166, 140, 12, 13], [116, 200, 8, 14]],
      exprs: { hype: { eyes: 'star', mouth: 'shout', arms: ['up', 'up'] }, cheesy: { eyes: 'big', mouth: 'grin', arms: ['out', 'wave'] }, wow: { eyes: 'heart', mouth: 'o', arms: ['hold', 'hold'] } },
    },
    jugaad: {
      name: 'JUGAAD', role: 'The Street-Smart Fixer', flavour: 'mint', color: C.bottle, sneaker: [C.lime, C.bottle],
      bio: 'Knows a guy for everything. Mirrored aviators, bucket hat, a mint sprig instead of a toothpick, and a sling bag that holds whatever you need.',
      traits: ['Smooth', 'Resourceful', 'Desi to the core'], gear: ['Mirrored aviators', 'Bucket hat', 'Mint sprig', 'Sling bag'],
      line: 'Problem? Solution mere paas hai.', lineEn: 'Problem? I have the fix.',
      patches: [[74, 140, 12, 15], [164, 150, 10, 16], [140, 120, 7, 17]],
      exprs: { smooth: { eyes: 'aviator', mouth: 'mint', arms: ['hip', 'wave'] }, deal: { eyes: 'aviator', mouth: 'grin', arms: ['out', 'out'] }, sideeye: { eyes: 'aviatorDown', mouth: 'flat', arms: ['hip', 'hip'] } },
    },
  };
  GP.MASCOT_IDS = ['makku', 'tadka', 'chillu', 'dhamaka', 'jugaad'];

  /* ----- parts ----- */
  const mirror = (d) => d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (m, a, b) => `${240 - +a},${b}`);
  const tube = (d, w, fill) =>
    `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 9}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${fill}" stroke-width="${w}" stroke-linecap="round"/>`;

  const ARMS = {
    down: { d: 'M52,170 Q36,182 36,208', h: [36, 210] },
    up: { d: 'M50,140 Q26,120 30,82', h: [30, 80] },
    out: { d: 'M46,160 Q26,162 12,146', h: [12, 144] },
    wave: { d: 'M48,150 Q16,142 22,102', h: [22, 100] },
    hip: { d: 'M48,166 Q12,182 42,204', h: [44, 202] },
    hold: { d: 'M52,174 Q58,208 92,206', h: [94, 204] },
  };
  function arm(side, pose, fill) {
    const a = ARMS[pose] || ARMS.down;
    const d = side === 'r' ? mirror(a.d) : a.d;
    const hx = side === 'r' ? 240 - a.h[0] : a.h[0], hy = a.h[1];
    return tube(d, 11, fill) + `<circle cx="${hx}" cy="${hy}" r="12.5" fill="#fff" stroke="${INK}" stroke-width="4.5"/><path d="M${hx - 5},${hy - 3} q4,-4 9,0" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" opacity=".45"/>`;
  }
  function sneaker(x, y, dir, c1, c2) {
    return `<g transform="translate(${x} ${y}) scale(${dir} 1)">
      <path d="M-16,-16 H6 Q10,-16 11,-9 L14,-2 Q26,0 32,6 Q35,10 34,14 H-18 Q-21,0 -16,-16Z" fill="${c1}" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M-16,-16 H6 V-6 H-16Z" fill="${c2}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M-11,4 L-3,-1 L-5,5 L4,1" fill="none" stroke="${c2}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M8,-1 L14,-3 M11,4 L18,2" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M-20,13 H36 Q38,13 38,17 V21 Q38,25 34,25 H-18 Q-22,25 -22,21 V17 Q-22,13 -20,13Z" fill="#fff" stroke="${INK}" stroke-width="4.5"/>
      <path d="M-18,19 H35" stroke="${INK}" stroke-width="1.6" opacity=".35"/>
    </g>`;
  }
  function eye(x, y, o = {}) {
    const rx = o.rx ?? 15, ry = o.ry ?? 19, px = o.px ?? 1, py = o.py ?? 2, pr = o.pr ?? 8;
    return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" stroke="${INK}" stroke-width="4.2"/><ellipse cx="${x + px}" cy="${y + py}" rx="${pr * 0.82}" ry="${pr}" fill="${INK}"/><circle cx="${x + px - 2.6}" cy="${y + py - 3.6}" r="2.7" fill="#fff"/>`;
  }
  const L_SHADE = 'M34,106 H112 Q118,106 117,112 L112,138 Q110,149 99,149 H52 Q40,149 38,139 L32,113 Q31,106 34,106Z';
  const L_AVI = 'M46,112 Q46,105 56,105 H108 Q116,105 114,115 Q110,140 89,146 Q66,150 54,138 Q46,128 46,112Z';
  const EYES = {
    big: () => eye(96, 124) + eye(144, 124),
    shades: (m) => {
      const lens = (d) => `<path d="${d}" fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
      return `<path d="M20,116 L34,110 M220,116 L206,110" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>${lens(L_SHADE)}${lens(mirror(L_SHADE))}
        <path d="M112,114 Q120,106 128,114" fill="none" stroke="${INK}" stroke-width="8"/>
        <path d="M48,110 L60,110 L48,146 L38,146Z M64,110 L69,110 L57,146 L52,146Z" fill="${m.color}" opacity=".75"/>
        <path d="M168,110 L180,110 L168,146 L158,146Z M184,110 L189,110 L177,146 L172,146Z" fill="${m.color}" opacity=".75"/>
        <path d="M36,108 H112 M128,108 H204" stroke="#fff" stroke-width="2" opacity=".35"/>`;
    },
    shadesDown: (m) => eye(96, 106, { ry: 17, py: -3 }) + eye(144, 106, { ry: 17, py: -3 }) + `<g transform="translate(120 148) scale(.82) translate(-120 -128)">${EYES.shades(m)}</g>`,
    aviator: () => {
      const lens = (d) => `<path d="${d}" fill="url(#gp-mirror)" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#E8B33A" stroke-width="2.6" stroke-linejoin="round"/>`;
      return `<path d="M24,116 L46,111 M216,116 L194,111" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>${lens(L_AVI)}${lens(mirror(L_AVI))}<path d="M112,110 H128 M110,118 Q120,114 130,118" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/><path d="M60,114 L72,114 L58,136" stroke="#fff" stroke-width="4" opacity=".7" fill="none" stroke-linecap="round"/><path d="M144,114 L156,114 L142,136" stroke="#fff" stroke-width="4" opacity=".7" fill="none" stroke-linecap="round"/>`;
    },
    aviatorDown: (m) => `<path d="M80,104 Q96,98 110,104 M130,104 Q144,98 160,104" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>` + eye(96, 116, { ry: 12, rx: 14, px: 6, py: 1, pr: 6 }) + eye(144, 116, { ry: 12, rx: 14, px: 6, py: 1, pr: 6 }) + `<g transform="translate(0 22)">${EYES.aviator(m)}</g>`,
    sleepy: () => {
      const e = (x) => eye(x, 126, { py: 7, pr: 7.5 }) + `<path d="M${x - 16},124 A16,19 0 0,1 ${x + 16},124 Z" fill="${SKIN}" stroke="${INK}" stroke-width="4.2" stroke-linejoin="round"/>`;
      return e(96) + e(144);
    },
    angry: () => eye(96, 126, { pr: 7, py: 3 }) + eye(144, 126, { pr: 7, py: 3 }) + `<path d="M74,100 L114,114 M126,114 L166,100" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>`,
    star: () => GP.star(96, 124, 22, C.gold, { sc: INK, sw: 4.2, inner: 0.5 }) + GP.star(144, 124, 22, C.gold, { sc: INK, sw: 4.2, inner: 0.5 }) + `<circle cx="90" cy="117" r="3" fill="#fff"/><circle cx="138" cy="117" r="3" fill="#fff"/>`,
    happy: () => `<path d="M80,130 Q96,108 112,130 M128,130 Q144,108 160,130" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`,
    closed: () => `<path d="M80,124 Q96,136 112,124 M128,124 Q144,136 160,124" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`,
    wink: () => `<path d="M80,128 Q96,110 112,128" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>` + eye(144, 124) + `<path d="M126,100 L164,96" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`,
    heart: () => {
      const h = (x) => `<path transform="translate(${x - 18} 106) scale(1.5)" d="M12,22 C-6,10 0,-2 6,0 C9,1 11,3 12,6 C13,3 15,1 18,0 C24,-2 30,10 12,22Z" fill="${C.pink}" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>`;
      return h(96) + h(144);
    },
  };
  const MOUTHS = {
    smirk: (y) => `<path d="M100,${y - 2} Q122,${y + 12} 142,${y - 9}" fill="none" stroke="${INK}" stroke-width="5.5" stroke-linecap="round"/><path d="M139,${y - 14} L146,${y - 5}" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
    smile: (y) => `<path d="M104,${y - 4} Q120,${y + 10} 136,${y - 4}" fill="none" stroke="${INK}" stroke-width="5.5" stroke-linecap="round"/>`,
    grin: (y) => `<path d="M96,${y - 6} Q120,${y + 30} 144,${y - 6} Q120,${y} 96,${y - 6}Z" fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M106,${y + 10} Q120,${y + 3} 134,${y + 10} Q128,${y + 18} 120,${y + 18} Q112,${y + 18} 106,${y + 10}Z" fill="${C.pink}"/><path d="M101,${y - 4} Q120,${y + 2} 139,${y - 4} L137,${y + 1} Q120,${y + 6} 103,${y + 1}Z" fill="#fff"/>`,
    shout: (y) => `<ellipse cx="120" cy="${y + 8}" rx="19" ry="23" fill="${INK}"/><ellipse cx="120" cy="${y + 21}" rx="12" ry="8" fill="${C.pink}"/><path d="M106,${y - 8} Q120,${y - 4} 134,${y - 8}" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    o: (y) => `<ellipse cx="120" cy="${y + 2}" rx="8" ry="10" fill="${INK}"/>`,
    teeth: (y) => `<path d="M94,${y - 10} H146 Q146,${y + 14} 120,${y + 16} Q94,${y + 14} 94,${y - 10}Z" fill="#fff" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/><path d="M95,${y + 2} H145 M107,${y - 10} V${y + 13} M120,${y - 10} V${y + 15} M133,${y - 10} V${y + 13}" stroke="${INK}" stroke-width="2.6"/>`,
    tongue: (y) => `<path d="M98,${y - 4} Q120,${y + 14} 142,${y - 4}" fill="none" stroke="${INK}" stroke-width="5.5" stroke-linecap="round"/><path d="M110,${y + 5} Q111,${y + 24} 122,${y + 24} Q133,${y + 23} 132,${y + 4}" fill="${C.pink}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M121,${y + 9} V${y + 17}" stroke="${INK}" stroke-width="2" opacity=".5"/>`,
    flat: (y) => `<path d="M106,${y} H134" stroke="${INK}" stroke-width="5.5" stroke-linecap="round"/>`,
    mint: (y) =>
      MOUTHS.smirk(y) +
      `<path d="M138,${y - 8} L170,${y - 26}" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M138,${y - 8} L170,${y - 26}" stroke="#3B8A2E" stroke-width="3" stroke-linecap="round"/>
       <ellipse cx="160" cy="${y - 28}" rx="9" ry="5.5" transform="rotate(-60 160 ${y - 28})" fill="#3DCC5A" stroke="${INK}" stroke-width="3"/>
       <ellipse cx="172" cy="${y - 18}" rx="9" ry="5.5" transform="rotate(10 172 ${y - 18})" fill="#3DCC5A" stroke="${INK}" stroke-width="3"/>
       <ellipse cx="176" cy="${y - 33}" rx="10" ry="6" transform="rotate(-30 176 ${y - 33})" fill="${C.lime}" stroke="${INK}" stroke-width="3"/>`,
  };

  /* ----- per-character accessories ----- */
  function flame() {
    return `<path d="M76,92 Q62,58 86,28 Q88,52 102,54 Q94,26 120,2 Q126,34 140,40 Q144,20 160,14 Q174,52 164,92Z" fill="${C.red}" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M92,92 Q84,66 98,48 Q102,64 110,64 Q108,40 122,24 Q126,50 138,54 Q142,42 150,38 Q158,64 150,92Z" fill="${C.orange}"/>
      <path d="M106,92 Q102,76 112,64 Q116,74 120,74 Q122,58 130,52 Q138,72 134,92Z" fill="${C.yellow}"/>`;
  }
  function bandana() {
    let dots = '';
    [[70, 92], [92, 85], [118, 82], [144, 85], [168, 91]].forEach(([x, y]) => (dots += `<circle cx="${x}" cy="${y}" r="2.6" fill="#fff"/><path d="M${x + 5},${y - 2} q3,3 0,6" stroke="#fff" stroke-width="1.6" fill="none"/>`));
    return `<g clip-path="url(#gp-clip-body)"><path d="M20,94 Q120,66 220,94 L220,110 Q120,82 20,110Z" fill="${C.red}" stroke="${INK}" stroke-width="4"/>${dots}</g>
      <path d="M176,96 Q196,84 218,90 Q204,98 212,110 Q196,102 182,108Z" fill="${C.red}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M180,100 Q196,104 206,122 Q190,116 178,112Z" fill="${C.red}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <circle cx="180" cy="102" r="8" fill="${C.red}" stroke="${INK}" stroke-width="4"/>`;
  }
  function hood() {
    return `<path d="M120,36 Q116,18 106,8 M120,36 Q122,16 130,4 M120,36 Q128,22 140,16" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/>
      <path d="M120,36 Q116,18 106,8 M120,36 Q122,16 130,4 M120,36 Q128,22 140,16" fill="none" stroke="#5FD068" stroke-width="5" stroke-linecap="round"/>
      <path d="M24,176 Q12,40 120,34 Q228,40 216,176Z" fill="${C.green}" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M40,150 Q34,60 120,52 Q206,60 200,150" fill="none" stroke="${INK}" stroke-width="2" opacity=".35"/>`;
  }
  function hoodieFront() {
    return `<g clip-path="url(#gp-clip-body)"><path d="M20,184 Q120,204 220,184 L220,240 H20Z" fill="${C.green}" stroke="${INK}" stroke-width="4.5"/>
      <path d="M100,200 L110,216 M140,200 L130,216" stroke="${INK}" stroke-width="2" opacity=".3"/></g>
      <path d="M110,196 L106,220 M130,196 L134,220" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/>
      <rect x="102" y="218" width="7" height="9" rx="2" fill="${INK}"/><rect x="131" y="218" width="7" height="9" rx="2" fill="${INK}"/>`;
  }
  function headphones() {
    return `<path d="M34,132 Q28,26 120,24 Q212,26 206,132" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round"/>
      <path d="M34,132 Q28,26 120,24 Q212,26 206,132" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>
      <rect x="16" y="106" width="32" height="52" rx="14" fill="#fff" stroke="${INK}" stroke-width="4.5"/><rect x="22" y="114" width="20" height="36" rx="9" fill="${C.green}" stroke="${INK}" stroke-width="3"/>
      <rect x="192" y="106" width="32" height="52" rx="14" fill="#fff" stroke="${INK}" stroke-width="4.5"/><rect x="198" y="114" width="20" height="36" rx="9" fill="${C.green}" stroke="${INK}" stroke-width="3"/>`;
  }
  function controller() {
    return `<path d="M86,198 Q90,186 104,188 H136 Q150,186 154,198 L160,218 Q162,230 150,228 L138,218 H102 L90,228 Q78,230 80,218Z" fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M100,200 V212 M94,206 H106" stroke="#fff" stroke-width="4"/><circle cx="138" cy="202" r="3.4" fill="${C.green}"/><circle cx="146" cy="208" r="3.4" fill="${C.pink}"/><circle cx="130" cy="208" r="3.4" fill="${C.yellow}"/>`;
  }
  function cheeseCap() {
    const base = 86, drips = [[200, 34], [172, 14], [120, 30], [70, 16], [48, 38]];
    let d = `M10,10 H230 V${base}`;
    drips.forEach(([x, len]) => {
      const w = 8;
      d += ` L${x + w},${base} L${x + w},${base + len - 6} Q${x + w},${base + len + 4} ${x},${base + len + 4} Q${x - w},${base + len + 4} ${x - w},${base + len - 6} L${x - w},${base}`;
    });
    d += ` L10,${base}Z`;
    return `<g clip-path="url(#gp-clip-body)"><path d="${d}" fill="${C.gold}" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
      <ellipse cx="98" cy="70" rx="8" ry="5.5" fill="#F08C00"/><ellipse cx="150" cy="60" rx="6" ry="4" fill="#F08C00"/><ellipse cx="172" cy="74" rx="5" ry="3.5" fill="#F08C00"/><ellipse cx="128" cy="76" rx="4" ry="3" fill="#F08C00"/>
      <path d="M62,76 Q90,58 128,56" stroke="#FFF6B0" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/></g>`;
  }
  function bucketHat() {
    return `<path d="M64,84 Q60,34 120,30 Q180,34 176,84Z" fill="${C.bottle}" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M63,72 Q120,62 177,72 L178,86 Q120,76 62,86Z" fill="${C.lime}" stroke="${INK}" stroke-width="3.5"/>
      <path d="M24,96 Q28,78 62,80 Q120,72 178,80 Q212,78 216,96 Q212,106 182,102 Q120,96 58,102 Q28,106 24,96Z" fill="${C.bottle}" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M34,94 Q60,86 120,84 Q180,86 206,94" fill="none" stroke="${C.lime}" stroke-width="2" stroke-dasharray="5 4" opacity=".8"/>
      <path d="M92,44 Q110,38 128,40" stroke="#fff" stroke-width="3" opacity=".35" fill="none" stroke-linecap="round"/>`;
  }
  function sling() {
    return `<g clip-path="url(#gp-clip-body)"><path d="M30,170 L170,226 L170,242 L30,186Z" fill="${C.lime}" stroke="${INK}" stroke-width="4"/>
      <path d="M40,180 L168,232" stroke="${INK}" stroke-width="1.6" stroke-dasharray="4 4" opacity=".5"/></g>
      <rect x="150" y="200" width="46" height="32" rx="10" fill="${C.bottle}" stroke="${INK}" stroke-width="4.5"/><path d="M156,212 H190" stroke="${C.lime}" stroke-width="3" stroke-dasharray="3 2"/><rect x="186" y="208" width="6" height="9" rx="2" fill="${C.lime}" stroke="${INK}" stroke-width="2"/>`;
  }
  function chain() {
    return `<path d="M66,186 Q120,232 174,186" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M66,186 Q120,232 174,186" fill="none" stroke="url(#gp-gold)" stroke-width="5" stroke-linecap="round" stroke-dasharray="6 3"/>
      <rect x="104" y="202" width="32" height="20" rx="5" fill="url(#gp-gold)" stroke="${INK}" stroke-width="3.5"/>` + GP.pix('OG', 120, 207, 1.6, INK, { a: 'middle' });
  }
  const zzz = () => GP.t('Z', 178, 70, { f: 'sign', s: 26, c: C.ink }) + GP.t('z', 198, 48, { f: 'sign', s: 18, c: C.ink }) + GP.t('z', 212, 30, { f: 'sign', s: 13, c: C.ink });

  /* ----- assemble ----- */
  GP.mascot = function (id, o = {}) {
    const m = GP.M[id];
    const exName = o.expr || Object.keys(m.exprs)[0];
    const ex = m.exprs[exName] || m.exprs[Object.keys(m.exprs)[0]];
    const arms = o.arms || ex.arms;
    const sleeve = m.sleeve || SKIN;
    let back = '', clipped = '', front = '', limbsFront = '';
    if (id === 'tadka') { back += flame(); clipped += bandana(); }
    if (id === 'chillu') { back += hood(); clipped += hoodieFront(); front += headphones(); }
    if (id === 'dhamaka') clipped += cheeseCap();
    if (id === 'jugaad') { clipped += sling(); front += bucketHat(); }
    if (id === 'makku') front += chain();
    const legs = tube('M98,206 L95,248', 12, SKIN) + tube('M142,206 L145,248', 12, SKIN) + sneaker(95, 254, -1, m.sneaker[0], m.sneaker[1]) + sneaker(145, 254, 1, m.sneaker[0], m.sneaker[1]);
    let patches = '';
    m.patches.forEach(([x, y, r, s]) => (patches += `<path d="${GP.blob(x, y, r, s, 0.35, 6)}" fill="${C.patch}" opacity=".8"/>`));
    const mouthY = ex.eyes === 'shadesDown' ? 184 : ex.eyes === 'aviatorDown' ? 180 : 172;
    const cheeks = ['chillu', 'dhamaka', 'makku'].includes(id) && !['shades', 'shadesDown'].includes(ex.eyes)
      ? `<ellipse cx="72" cy="158" rx="11" ry="6" fill="${C.pink}" opacity=".45"/><ellipse cx="168" cy="158" rx="11" ry="6" fill="${C.pink}" opacity=".45"/>` : '';
    const prop = ex.prop === 'controller' ? controller() : '';
    limbsFront = arm('l', arms[0], sleeve) + arm('r', arms[1], sleeve);
    const extra = ex.extra === 'zzz' ? zzz() : '';
    const g = `${back}${legs}
      <path d="${GP.BODY_D}" fill="url(#gp-body)"/>
      <g clip-path="url(#gp-clip-body)">${patches}<path d="${GP.BODY_D}" fill="none" stroke="#C9965A" stroke-width="16" opacity=".22" transform="translate(4 6)"/></g>
      ${clipped}
      <path d="${GP.BODY_D}" fill="none" stroke="${INK}" stroke-width="5.5" stroke-linejoin="round"/>
      ${id === 'dhamaka' ? '' : `<ellipse cx="82" cy="86" rx="20" ry="10" fill="#fff" opacity=".8" transform="rotate(-32 82 86)"/><circle cx="64" cy="106" r="4" fill="#fff" opacity=".8"/>`}
      ${cheeks}${EYES[ex.eyes](m)}${MOUTHS[ex.mouth](mouthY)}${front}${prop}${limbsFront}${extra}`;
    return o.flip ? `<g transform="translate(240 0) scale(-1 1)">${g}</g>` : `<g>${g}</g>`;
  };
  GP.mascotSVG = (id, o = {}) => GP.svg(240, 300, GP.mascot(id, o), { label: `${GP.M[id].name}, ${GP.M[id].role}`, ...o.svg });
  /* head-and-shoulders crop inside a circle (stickers, avatars). r = circle radius at (cx,cy) */
  GP.mascotBadge = (id, cx, cy, r, o = {}) => {
    const cid = GP.uid('mb');
    const s = (r * 2) / 210;
    return `<defs><clipPath id="${cid}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath></defs><circle cx="${cx}" cy="${cy}" r="${r}" fill="${o.bg || GP.M[id].color}"/>${o.pattern ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${o.pattern})" opacity=".35"/>` : ''}<g clip-path="url(#${cid})">${GP.put(GP.mascot(id, o), cx - 120 * s, cy - (o.dy ?? 118) * s, s)}</g>${o.ring !== false ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.ink}" stroke-width="${o.sw ?? 5}"/>` : ''}`;
  };
})();
