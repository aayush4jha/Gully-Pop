/* GULLY POP — core kit: tokens, type, pixel font, drawing helpers, shared SVG defs.
   Everything is returned as SVG markup strings so any section can compose them. */
(function () {
  const GP = (window.GP = window.GP || {});
  GP.sections = GP.sections || {};

  /* ---------- colour tokens ---------- */
  const C = (GP.C = {
    yellow: '#FFE81A', // POP YELLOW (primary)
    ink: '#15111A', // GULLY INK (primary)
    cream: '#FFF3DA', // MAKHANA CREAM (primary)
    paper: '#F6EFE2',
    white: '#FFFFFF',
    orange: '#FF5A1F', // ELECTRIC ORANGE (primary)
    purple: '#4A1FB8', // DEEP PURPLE (primary)
    red: '#E3241B', // CHILLI RED
    violet: '#8B5CFF',
    pink: '#FF3E8F', // HOT PINK (accent)
    green: '#37F483', // NEON GREEN (accent)
    lime: '#C9FF2E', // ACID LIME
    bottle: '#0C4A2F', // BOTTLE GREEN (mint)
    forest: '#21503A', // FOREST (raw)
    gold: '#FFB619', // CHEESE GOLD
    sky: '#5BC8FF',
    patch: '#8A5426', // makhana seed-coat patch
  });

  /* ---------- type tokens ---------- */
  const FONT = (GP.FONT = {
    sign: "'Bungee', 'Arial Black', sans-serif", // signboard: logo + shouts
    head: "'Archivo', 'Arial Narrow', sans-serif", // compressed black headlines (font-stretch 62%)
    pixel: "'Silkscreen', 'Courier New', monospace", // labels, numbers, micro copy
    tag: "'Sedgwick Ave Display', 'Marker Felt', cursive", // graffiti handstyle
    desi: "'Yatra One', 'Kohinoor Devanagari', serif", // Devanagari shop-sign
    body: "'Archivo', 'Helvetica Neue', sans-serif", // running text
    reserve: "'Gloock', Georgia, serif", // raw makhana line only
  });

  /* ---------- flavours ---------- */
  GP.F = [
    { id: 'classic', no: '01', name: 'Classic Salted', l1: 'CLASSIC', l2: 'SALTED', tag: 'THE OG CRUNCH.', tagL: ['THE OG', 'CRUNCH.'], mascot: 'makku',
      bg: C.yellow, bg2: C.cream, fg: C.ink, hi: C.white, acc: C.orange, dust: null, shade: '#E8C800',
      desc: 'Roasted makhana with a pinch of salt. Simple, timeless and seriously hard to stop eating.' },
    { id: 'peri', no: '02', name: 'Peri Peri', l1: 'PERI', l2: 'PERI', tag: 'HEAT ON. BORING OFF.', tagL: ['HEAT ON.', 'BORING OFF.'], mascot: 'tadka',
      bg: C.orange, bg2: C.red, fg: C.ink, hi: C.yellow, acc: C.yellow, dust: '#C7231A', shade: '#D9400F',
      desc: 'Roasted makhana tossed in smoky, tangy peri peri seasoning. Loud on purpose.' },
    { id: 'cream', no: '03', name: 'Cream & Onion', l1: 'CREAM &', l2: 'ONION', tag: 'COOL CRUNCH CLUB.', tagL: ['COOL CRUNCH', 'CLUB.'], mascot: 'chillu',
      bg: C.green, bg2: C.cream, fg: C.ink, hi: C.white, acc: C.white, dust: '#5BAF5F', shade: '#1FCB64',
      desc: 'Roasted makhana in a smooth cream & onion seasoning with a herby finish. Relaxed, never bland.' },
    { id: 'cheese', no: '04', name: 'Cheese Blast', l1: 'CHEESE', l2: 'BLAST', tag: 'CHEESE. PLEASE.', tagL: ['CHEESE.', 'PLEASE.'], mascot: 'dhamaka',
      bg: C.purple, bg2: C.gold, fg: C.yellow, hi: C.yellow, acc: C.orange, dust: '#FF9A12', shade: '#33128A',
      desc: 'Roasted makhana coated in a big, golden cheese seasoning. Turn the volume up.' },
    { id: 'mint', no: '05', name: 'Mint Masala', l1: 'MINT', l2: 'MASALA', tag: 'DESI WITH A TWIST.', tagL: ['DESI WITH', 'A TWIST.'], mascot: 'jugaad',
      bg: C.bottle, bg2: C.lime, fg: C.lime, hi: C.lime, acc: '#2FCB5F', dust: '#3BAA4A', shade: '#073520',
      desc: 'Roasted makhana with a pudina-and-chaat-masala kick. Street-smart, tangy, fresh.' },
  ];
  GP.flavour = (id) => GP.F.find((x) => x.id === id || x.mascot === id);

  /* ---------- utils ---------- */
  const f = (GP.r1 = (v) => Math.round(v * 10) / 10);
  GP.esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  let _uid = 0;
  GP.uid = (p = 'u') => `${p}${++_uid}`;
  GP.rng = function (seed) {
    let s = (seed * 2654435761) >>> 0 || 1;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  };

  /* full <svg> wrapper. o.bg paints a background rect; o.label sets aria-label */
  GP.svg = function (w, h, inner, o = {}) {
    const bg = o.bg ? `<rect width="${w}" height="${h}" fill="${o.bg}"/>` : '';
    const lab = o.label ? ` role="img" aria-label="${GP.esc(o.label)}"` : ' aria-hidden="true"';
    return `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg"${lab}${o.cls ? ` class="${o.cls}"` : ''}${o.style ? ` style="${o.style}"` : ''}>${bg}${inner}</svg>`;
  };
  /* place markup at x,y with scale s and rotation r (deg) */
  GP.put = (inner, x = 0, y = 0, s = 1, r = 0) =>
    `<g transform="translate(${f(x)} ${f(y)})${r ? ` rotate(${r})` : ''}${s !== 1 ? ` scale(${s})` : ''}">${inner}</g>`;

  /* smooth closed blob (Catmull-Rom through jittered radial points) */
  GP.blob = function (cx, cy, r, seed = 1, amp = 0.08, n = 9) {
    const rnd = GP.rng(seed * 9973 + 17);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.3;
      const rr = r * (1 - amp + rnd() * amp * 2);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    return GP.curve(pts, true);
  };
  GP.curve = function (p, closed = true) {
    const n = p.length;
    let d = `M${f(p[0][0])},${f(p[0][1])}`;
    const lim = closed ? n : n - 1;
    for (let i = 0; i < lim; i++) {
      const p0 = p[closed ? (i - 1 + n) % n : Math.max(i - 1, 0)], p1 = p[i];
      const p2 = p[closed ? (i + 1) % n : i + 1], p3 = p[closed ? (i + 2) % n : Math.min(i + 2, n - 1)];
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += `C${f(c1[0])},${f(c1[1])} ${f(c2[0])},${f(c2[1])} ${f(p2[0])},${f(p2[1])}`;
    }
    return closed ? d + 'Z' : d;
  };

  /* ---------- text ----------
     o: f (font key), s (size), c (fill), a (anchor), wt, w (font-stretch %), ls (letter-spacing),
        sc/sw (outline), ex (extrude depth), exc (extrude colour), exa (extrude angle deg), tl (textLength),
        r (rotate), sk (skewX), op (opacity), ital */
  GP.t = function (str, x, y, o = {}) {
    const key = o.f || 'head';
    const st = [`font-family:${FONT[key]}`];
    if (key === 'head' || key === 'body') st.push(`font-stretch:${o.w ?? (key === 'head' ? 62 : 100)}%`);
    st.push(`font-weight:${o.wt ?? (key === 'head' ? 900 : key === 'pixel' ? 700 : key === 'body' ? 500 : 400)}`);
    if (o.ls != null) st.push(`letter-spacing:${o.ls}px`);
    if (o.ital) st.push('font-style:italic');
    const base = `x="${f(x)}" y="${f(y)}" font-size="${o.s || 16}" text-anchor="${o.a || 'start'}" style="${st.join(';')}"` +
      (o.tl ? ` textLength="${o.tl}" lengthAdjust="${o.la || 'spacingAndGlyphs'}"` : '');
    const txt = GP.esc(str);
    const sw = o.sw ?? 0;
    let out = '';
    if (o.ex) {
      const ex = o.ex, ec = o.exc || C.ink, ang = ((o.exa ?? 45) * Math.PI) / 180;
      const steps = Math.ceil(ex);
      for (let i = steps; i >= 1; i--) {
        const dx = f((Math.cos(ang) * ex * i) / steps), dy = f((Math.sin(ang) * ex * i) / steps);
        out += `<text ${base} fill="${ec}"${sw ? ` stroke="${ec}" stroke-width="${sw}" stroke-linejoin="round"` : ''} transform="translate(${dx} ${dy})">${txt}</text>`;
      }
    }
    const stroke = o.sc ? ` stroke="${o.sc}" stroke-width="${sw}" paint-order="stroke" stroke-linejoin="round"` : '';
    out += `<text ${base} fill="${o.c || C.ink}"${stroke}${o.op != null ? ` opacity="${o.op}"` : ''}>${txt}</text>`;
    let tr = '';
    if (o.r) tr += `rotate(${o.r} ${f(x)} ${f(y)}) `;
    if (o.sk) tr += `translate(${f(x)} ${f(y)}) skewX(${o.sk}) translate(${f(-x)} ${f(-y)})`;
    return tr ? `<g transform="${tr.trim()}">${out}</g>` : out;
  };
  /* multi-line helper: lines [] with line-height lh */
  GP.lines = (arr, x, y, lh, o) => arr.map((l, i) => GP.t(l, x, y + i * lh, o)).join('');

  /* ---------- pixel fonts ---------- */
  const P5 = {
    A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
    C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
    D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
    E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
    F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
    G: ['01111', '10000', '10000', '10011', '10001', '10001', '01111'],
    H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
    I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
    J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
    K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
    L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
    M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
    N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
    O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
    P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
    Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
    R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
    S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
    T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
    U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
    V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
    W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
    X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
    Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
    Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
    0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
    1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
    3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
    7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
    '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
    '?': ['01110', '10001', '00001', '00010', '00100', '00000', '00100'],
    '.': ['00000', '00000', '00000', '00000', '00000', '00000', '00100'],
    ',': ['00000', '00000', '00000', '00000', '00000', '00100', '01000'],
    "'": ['00100', '00100', '01000', '00000', '00000', '00000', '00000'],
    '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
    '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
    '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
    '#': ['01010', '11111', '01010', '01010', '01010', '11111', '01010'],
    ':': ['00000', '00100', '00000', '00000', '00000', '00100', '00000'],
    '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
    '@': ['01110', '10001', '10111', '10101', '10111', '10000', '01111'],
    '*': ['00000', '10101', '01110', '11111', '01110', '10101', '00000'],
    '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
    '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
    '[': ['01110', '01000', '01000', '01000', '01000', '01000', '01110'],
    ']': ['01110', '00010', '00010', '00010', '00010', '00010', '01110'],
    ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  };
  /* bold 2-stem pixel caps used by the logo */
  const PB = {
    G: ['011110', '110000', '110000', '110111', '110011', '110011', '011111'],
    U: ['110011', '110011', '110011', '110011', '110011', '110011', '011110'],
    L: ['110000', '110000', '110000', '110000', '110000', '110000', '111111'],
    Y: ['110011', '110011', '110011', '011110', '001100', '001100', '001100'],
    P: ['111110', '110011', '110011', '111110', '110000', '110000', '110000'],
    O: ['011110', '110011', '110011', '110011', '110011', '110011', '011110'],
    ' ': ['000000', '000000', '000000', '000000', '000000', '000000', '000000'],
  };
  GP.PIXFONTS = { p5: P5, bold: PB };

  function pixPath(str, x0, y, px, font, gap) {
    let d = '', cx = x0;
    for (const ch of String(str).toUpperCase()) {
      const g = font[ch] || font[' '] || P5[' '];
      const gw = g[0].length;
      g.forEach((row, ry) => {
        let run = -1;
        for (let rx = 0; rx <= gw; rx++) {
          const on = rx < gw && row[rx] === '1';
          if (on && run < 0) run = rx;
          else if (!on && run >= 0) {
            d += `M${f(cx + run * px)},${f(y + ry * px)}h${f((rx - run) * px)}v${f(px)}h${f(-(rx - run) * px)}Z`;
            run = -1;
          }
        }
      });
      cx += (gw + gap) * px;
    }
    return d;
  }
  GP.pixW = (str, px, font = 'p5', gap = 1) => {
    const F = GP.PIXFONTS[font];
    let w = 0;
    for (const ch of String(str).toUpperCase()) w += ((F[ch] || F[' '] || P5[' '])[0].length + gap) * px;
    return w - gap * px;
  };
  /* pixel text. y = top of glyphs (7 rows tall). o: a (anchor), sh (shadow colour), shd (shadow offset), font, gap */
  GP.pix = function (str, x, y, px, fill, o = {}) {
    const font = GP.PIXFONTS[o.font || 'p5'], gap = o.gap ?? 1;
    const W = GP.pixW(str, px, o.font || 'p5', gap);
    const x0 = o.a === 'middle' ? x - W / 2 : o.a === 'end' ? x - W : x;
    const d = pixPath(str, x0, y, px, font, gap);
    if (!d) return '';
    const ol = o.ol ? ` stroke-width="${f(o.ol * 2)}" stroke-linejoin="miter" paint-order="stroke"` : '';
    let out = '';
    if (o.sh) {
      const dd = o.shd ?? px;
      out += `<path d="${d}" fill="${o.sh}" transform="translate(${dd} ${dd})"${o.ol ? ` stroke="${o.sh}"${ol}` : ''}/>`;
    }
    out += `<path d="${d}" fill="${fill}"${o.ol ? ` stroke="${o.olc || C.ink}"${ol}` : ''}/>`;
    return `<g shape-rendering="crispEdges">${out}</g>`;
  };

  /* ---------- pixel icons (multi-colour bitmaps) ----------
     keys: # main, o ink, w white, a accent, g green, h hole/shade */
  const PI = (GP.PIXICONS = {
    star: ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..##.##..', '.##...##.', '.#.....#.'],
    heart: ['.##...##.', '####.####', '##w######', '#w#######', '.#######.', '..#####..', '...###...', '....#....'],
    bolt: ['....####', '...####.', '..####..', '.#######', '....###.', '...###..', '..##....', '.#......'],
    coin: ['..####..', '.######.', '##ww####', '##w##h##', '####h###', '###hh###', '.######.', '..####..'],
    crown: ['#...#...#', '##.###.##', '#########', '#w##w##w#', '#########', '.........'],
    chili: ['.......g.', '......g..', '....##g..', '...####..', '..####...', '.####....', '####.....', '###......', '#........'],
    leaf: ['......###', '....#####', '...###g##', '..###g##.', '.###g##..', '.#g###...', '.g###....', 'g........'],
    flame: ['....#....', '...##....', '...###.#.', '..#####..', '.###a###.', '.##aaa##.', '.##aww##.', '..#####..'],
    controller: ['.ooooooooo.', 'oowoooooaoo', 'owwwoooaoao', 'oowoooooaoo', 'ooooo.ooooo', '.ooo...ooo.'],
    cheese: ['......##..', '....#####.', '..####h###', '##########', '##h####h##', '#####h####', '##########'],
    smiley: ['..#####..', '.#######.', '##o###o##', '##o###o##', '#########', '#o#####o#', '##ooooo##', '.#######.', '..#####..'],
    note: ['..######', '..######', '..#....#', '..#....#', '..#....#', '###..###', '###..###'],
    arrow: ['....#....', '....##...', '########.', '#########', '########.', '....##...', '....#....'],
    sparkle: ['...#...', '...#...', '..###..', '#######', '..###..', '...#...', '...#...'],
    lotus: ['.....#.....', '....###....', '.#..###..#.', '.##.###.##.', '.###.#.###.', '..#######..', '#.........#', '.#########.'],
    fish: ['..####...##', '.######.##.', '##w#######.', '#########..', '.######.##.', '..####...##'],
    pin: ['..###..', '.#####.', '##.w.##', '##www##', '.#####.', '..###..', '...#...'],
    play: ['##.....', '####...', '######.', '#######', '######.', '####...', '##.....'],
    bag: ['..ooo..', '.o...o.', '#######', '#######', '##www##', '#######', '#######'],
    eye: ['..ooooo..', '.owwwwwo.', 'owww#wwwo', 'oww###wwo', 'owww#wwwo', '.owwwwwo.', '..ooooo..'],
    skate: ['.........', '#########', '.#######.', '..o...o..'],
  });
  GP.icon = function (name, x, y, px, col = {}) {
    const g = PI[name];
    if (!g) return '';
    const cols = { '#': col['#'] || C.ink, o: col.o || C.ink, w: col.w || C.white, a: col.a || C.yellow, g: col.g || '#2FB24C', h: col.h || 'rgba(0,0,0,.18)' };
    const by = {};
    let all = '';
    g.forEach((row, ry) => {
      [...row].forEach((ch, rx) => {
        if (ch === '.' || !cols[ch]) return;
        const r = `M${f(x + rx * px)},${f(y + ry * px)}h${f(px + 0.02)}v${f(px + 0.02)}h${f(-px - 0.02)}Z`;
        by[ch] = (by[ch] || '') + r;
        all += r;
      });
    });
    let out = col.sh ? `<path d="${all}" fill="${col.sh}" transform="translate(${px} ${px})"/>` : '';
    for (const k in by) out += `<path d="${by[k]}" fill="${cols[k]}"/>`;
    return `<g shape-rendering="crispEdges">${out}</g>`;
  };
  GP.iconSize = (name) => [PI[name][0].length, PI[name].length];

  /* ---------- decorative kit ---------- */
  const strokeAttr = (o, dflt = 4) => (o.sc ? ` stroke="${o.sc}" stroke-width="${o.sw ?? dflt}" stroke-linejoin="round"` : '');

  /* comic explosion */
  GP.burst = function (x, y, r, n = 12, fill = C.yellow, o = {}) {
    const rnd = GP.rng(o.seed || 3);
    let d = '';
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2 + (o.rot || 0);
      const rr = i % 2 ? r * (o.inner || 0.64) * (0.92 + rnd() * 0.16) : r * (0.86 + rnd() * 0.28);
      d += (i ? 'L' : 'M') + f(x + Math.cos(a) * rr) + ',' + f(y + Math.sin(a) * rr);
    }
    return `<path d="${d}Z" fill="${fill}"${strokeAttr(o)}/>`;
  };
  /* 4-point sparkle */
  GP.sparkle = (x, y, s, fill = C.white, o = {}) => {
    const k = s * (o.fat ?? 0.18);
    return `<path d="M${x},${y - s} Q${x + k},${y - k} ${x + s},${y} Q${x + k},${y + k} ${x},${y + s} Q${x - k},${y + k} ${x - s},${y} Q${x - k},${y - k} ${x},${y - s}Z" fill="${fill}"${strokeAttr(o, 2.5)}/>`;
  };
  /* 5-point star */
  GP.star = (x, y, r, fill = C.yellow, o = {}) => {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5 + (o.rot || 0);
      const rr = i % 2 ? r * (o.inner || 0.46) : r;
      d += (i ? 'L' : 'M') + f(x + Math.cos(a) * rr) + ',' + f(y + Math.sin(a) * rr);
    }
    return `<path d="${d}Z" fill="${fill}"${strokeAttr(o, 3)}/>`;
  };
  /* lightning bolt, s = height */
  GP.bolt = (x, y, s, fill = C.yellow, o = {}) => {
    const k = s / 26;
    return `<path transform="translate(${x} ${y}) scale(${f(k * 100) / 100})${o.r ? ` rotate(${o.r} 8 13)` : ''}" d="M7,0 L0,14 L7,14 L3,26 L16,9 L9,9 L13,0Z" fill="${fill}"${o.sc ? ` stroke="${o.sc}" stroke-width="${f((o.sw ?? 3) / k)}" stroke-linejoin="round"` : ''}/>`;
  };
  /* hand-drawn arrow from (x1,y1) to (x2,y2) with bend */
  GP.arrow = (x1, y1, x2, y2, color = C.ink, o = {}) => {
    const bend = o.bend ?? 0.3, w = o.w ?? 4;
    const mx = (x1 + x2) / 2 - (y2 - y1) * bend, my = (y1 + y2) / 2 + (x2 - x1) * bend;
    const a = Math.atan2(y2 - my, x2 - mx), h = o.head ?? 14;
    const h1 = [x2 - Math.cos(a - 0.5) * h, y2 - Math.sin(a - 0.5) * h], h2 = [x2 - Math.cos(a + 0.5) * h, y2 - Math.sin(a + 0.5) * h];
    return `<g fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="M${f(x1)},${f(y1)} Q${f(mx)},${f(my)} ${f(x2)},${f(y2)}"/><path d="M${f(h1[0])},${f(h1[1])} L${f(x2)},${f(y2)} L${f(h2[0])},${f(h2[1])}"/></g>`;
  };
  /* speech bubble. tail: 'bl' | 'br' | 'tl' | 'tr' | 'l' | 'r'. text lines centred */
  GP.bubble = (x, y, w, h, lines, o = {}) => {
    const fill = o.fill || C.white, sc = o.sc || C.ink, sw = o.sw ?? 4, r = o.rad ?? Math.min(18, h / 2);
    const t = o.tail || 'bl';
    const tx = t.includes('l') ? x + w * 0.22 : x + w * 0.78;
    let tail = '';
    if (t === 'bl' || t === 'br') tail = `M${f(tx - 12)},${y + h - 1} L${f(tx + (t === 'bl' ? -16 : 16))},${y + h + 22} L${f(tx + 12)},${y + h - 1}Z`;
    if (t === 'tl' || t === 'tr') tail = `M${f(tx - 12)},${y + 1} L${f(tx + (t === 'tl' ? -16 : 16))},${y - 22} L${f(tx + 12)},${y + 1}Z`;
    if (t === 'l') tail = `M${x + 1},${f(y + h * 0.4)} L${x - 22},${f(y + h * 0.75)} L${x + 1},${f(y + h * 0.7)}Z`;
    if (t === 'r') tail = `M${x + w - 1},${f(y + h * 0.4)} L${x + w + 22},${f(y + h * 0.75)} L${x + w - 1},${f(y + h * 0.7)}Z`;
    const arr = Array.isArray(lines) ? lines : [lines];
    const fs = o.s || 18, lh = o.lh || fs * 1.05;
    const ty = y + h / 2 - ((arr.length - 1) * lh) / 2 + fs * 0.36;
    const shadow = o.shadow ? `<rect x="${x + 5}" y="${y + 5}" width="${w}" height="${h}" rx="${r}" fill="${sc}"/>` : '';
    return `<g${o.r ? ` transform="rotate(${o.r} ${x + w / 2} ${y + h / 2})"` : ''}>${shadow}<path d="${tail}" fill="${fill}" stroke="${sc}" stroke-width="${sw}" stroke-linejoin="round"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${sc}" stroke-width="${sw}"/><path d="${tail}" fill="${fill}" transform="translate(0 0)" stroke="none"/>${arr
      .map((l, i) => GP.t(l, x + w / 2, ty + i * lh, { f: o.f || 'head', s: fs, c: o.c || C.ink, a: 'middle', ls: o.ls, w: o.w }))
      .join('')}</g>`;
  };
  /* checkerboard strip */
  GP.checker = (x, y, w, h, cell, c1 = C.ink, c2 = C.white) => {
    let r = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c2}"/>`;
    const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
    let d = '';
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++)
        if ((i + j) % 2 === 0) d += `M${x + i * cell},${y + j * cell}h${Math.min(cell, w - i * cell)}v${Math.min(cell, h - j * cell)}h-${Math.min(cell, w - i * cell)}Z`;
    return `${r}<path d="${d}" fill="${c1}" shape-rendering="crispEdges"/>`;
  };
  /* graded halftone. dir: 'up' (dots grow downward), 'down', 'left', 'right', 'radial' */
  GP.halftone = (x, y, w, h, cell, color, o = {}) => {
    const dir = o.dir || 'up', max = o.max ?? cell * 0.48, min = o.min ?? 0.4;
    let d = '';
    for (let j = 0; j <= h / cell; j++) {
      for (let i = 0; i <= w / cell; i++) {
        const cx = x + i * cell + (j % 2 ? cell / 2 : 0), cy = y + j * cell;
        if (cx > x + w) continue;
        let t;
        if (dir === 'up') t = j / (h / cell);
        else if (dir === 'down') t = 1 - j / (h / cell);
        else if (dir === 'right') t = i / (w / cell);
        else if (dir === 'left') t = 1 - i / (w / cell);
        else {
          const dx = (cx - (x + w / 2)) / (w / 2), dy = (cy - (y + h / 2)) / (h / 2);
          t = 1 - Math.min(1, Math.hypot(dx, dy));
        }
        const r = min + (max - min) * t;
        if (r < 0.35) continue;
        d += `M${f(cx - r)},${f(cy)}a${f(r)},${f(r)} 0 1,0 ${f(r * 2)},0a${f(r)},${f(r)} 0 1,0 ${f(-r * 2)},0`;
      }
    }
    return `<path d="${d}" fill="${color}"${o.op != null ? ` opacity="${o.op}"` : ''}/>`;
  };
  /* paint drips hanging from y */
  GP.drips = (x, y, w, color, seed = 2, o = {}) => {
    const rnd = GP.rng(seed);
    const n = o.n ?? Math.max(2, Math.round(w / 26));
    let d = `M${x},${y - 2}H${x + w}V${y}`;
    const xs = [];
    for (let i = 0; i < n; i++) xs.push(x + w * ((i + 0.5) / n) + (rnd() - 0.5) * (w / n) * 0.5);
    xs.reverse().forEach((cx) => {
      const len = (o.len ?? 34) * (0.35 + rnd() * 0.9), dw = (o.dw ?? 7) * (0.7 + rnd() * 0.5);
      d += `L${f(cx + dw)},${y} L${f(cx + dw)},${f(y + len)} Q${f(cx + dw)},${f(y + len + dw * 1.3)} ${f(cx)},${f(y + len + dw * 1.3)} Q${f(cx - dw)},${f(y + len + dw * 1.3)} ${f(cx - dw)},${f(y + len)} L${f(cx - dw)},${y}`;
    });
    d += `L${x},${y}Z`;
    return `<path d="${d}" fill="${color}"${strokeAttr(o, 3)}/>`;
  };
  /* rough spray-paint blob */
  GP.spray = (x, y, r, color, o = {}) =>
    `<g filter="url(#gp-spray)" opacity="${o.op ?? 0.9}"><circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/></g>`;
  /* googly cartoon eyes pair */
  GP.eyes = (x, y, s = 1, o = {}) => {
    const lx = o.look?.[0] ?? 2, ly = o.look?.[1] ?? 2;
    const e = (cx) => `<ellipse cx="${cx}" cy="${y}" rx="${14 * s}" ry="${18 * s}" fill="#fff" stroke="${C.ink}" stroke-width="${4 * s}"/><ellipse cx="${cx + lx * s}" cy="${y + ly * s}" rx="${6.5 * s}" ry="${8 * s}" fill="${C.ink}"/><circle cx="${cx + (lx - 2.5) * s}" cy="${y + (ly - 3.5) * s}" r="${2.4 * s}" fill="#fff"/>`;
    return e(x - 17 * s) + e(x + 17 * s);
  };
  /* sticker: white die-cut border around rounded rect with content */
  GP.sticker = (x, y, w, h, inner, o = {}) => {
    const r = o.rad ?? 14, b = o.border ?? 6, rot = o.r || 0;
    return `<g transform="rotate(${rot} ${x + w / 2} ${y + h / 2})"><rect x="${x - b + 3}" y="${y - b + 5}" width="${w + b * 2}" height="${h + b * 2}" rx="${r + b}" fill="rgba(0,0,0,.28)"/><rect x="${x - b}" y="${y - b}" width="${w + b * 2}" height="${h + b * 2}" rx="${r + b}" fill="${o.edge || '#fff'}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${o.fill || C.yellow}"${o.sc ? ` stroke="${o.sc}" stroke-width="3"` : ''}/>${inner}</g>`;
  };
  /* translucent tape strip */
  GP.tape = (x, y, w, rot = -8, color = 'rgba(255,255,255,.55)') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${w * 0.32}" fill="${color}" transform="rotate(${rot} ${x + w / 2} ${y + w * 0.16})"/>`;
  /* squiggle line */
  GP.squiggle = (x, y, w, color = C.ink, o = {}) => {
    const n = Math.round(w / (o.step || 14)), a = o.amp || 6;
    let d = `M${x},${y}`;
    for (let i = 0; i < n; i++) d += `q${(w / n) / 2},${i % 2 ? a * 2 : -a * 2} ${w / n},0`;
    return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${o.w || 4}" stroke-linecap="round"/>`;
  };
  /* text on a circle (ring). use for badges & stamps */
  GP.ring = (cx, cy, r, text, o = {}) => {
    const id = GP.uid('ring');
    const start = o.start ?? -90;
    const a0 = (start * Math.PI) / 180;
    const sx = cx + r * Math.cos(a0), sy = cy + r * Math.sin(a0);
    const ex = cx + r * Math.cos(a0 + Math.PI * 1.999), ey = cy + r * Math.sin(a0 + Math.PI * 1.999);
    return `<defs><path id="${id}" d="M${f(sx)},${f(sy)} A${r},${r} 0 1,1 ${f(ex)},${f(ey)}"/></defs><text font-size="${o.s || 14}" fill="${o.c || C.ink}" style="font-family:${FONT[o.f || 'pixel']};font-weight:${o.wt || 700};letter-spacing:${o.ls ?? 2}px"><textPath href="#${id}" startOffset="0">${GP.esc(text)}</textPath></text>`;
  };
  /* scattered pixel stars / sparkles in a box */
  GP.scatter = (x, y, w, h, n, seed, fn) => {
    const rnd = GP.rng(seed);
    let s = '';
    for (let i = 0; i < n; i++) s += fn(x + rnd() * w, y + rnd() * h, rnd, i);
    return s;
  };
  /* barcode placeholder */
  GP.barcode = (x, y, w, h, seed = 9) => {
    const rnd = GP.rng(seed);
    let s = `<rect x="${x - 6}" y="${y - 6}" width="${w + 12}" height="${h + 22}" fill="#fff"/>`;
    let cx = x;
    while (cx < x + w - 2) {
      const bw = 1 + Math.floor(rnd() * 3.2);
      if (rnd() > 0.42) s += `<rect x="${f(cx)}" y="${y}" width="${bw}" height="${h}" fill="${C.ink}"/>`;
      cx += bw + 0.6;
    }
    s += GP.t('BARCODE PLACEHOLDER', x + w / 2, y + h + 11, { f: 'pixel', s: 7, a: 'middle', wt: 400 });
    return s;
  };

  /* ---------- makhana (popped lotus seed) ----------
     o: seed, outline (ink stroke width), roast (golden tone), dust (seasoning colour), dustN, patch, shadow */
  GP.puff = function (x, y, r, o = {}) {
    const seed = o.seed ?? Math.round(Math.abs(x * 7.3 + y * 13.1)) + 1;
    const rnd = GP.rng(seed);
    const body = GP.blob(x, y, r, seed, 0.1, 8);
    let s = '';
    if (o.shadow) s += `<ellipse cx="${f(x + r * 0.08)}" cy="${f(y + r * 0.95)}" rx="${f(r * 0.85)}" ry="${f(r * 0.2)}" fill="rgba(0,0,0,.22)"/>`;
    s += `<path d="${body}" fill="url(#${o.roast ? 'gp-puffR' : 'gp-puff'})"${o.outline ? ` stroke="${C.ink}" stroke-width="${o.outline}" stroke-linejoin="round"` : ''}/>`;
    const np = o.patches ?? 2 + Math.floor(rnd() * 2);
    for (let i = 0; i < np; i++) {
      const a = rnd() * Math.PI * 2, d = r * (0.22 + rnd() * 0.36), pr = r * (0.13 + rnd() * 0.17);
      s += `<path d="${GP.blob(x + Math.cos(a) * d, y + Math.sin(a) * d, pr, seed + i * 31, 0.38, 6)}" fill="${o.patch || C.patch}" opacity="${f(0.55 + rnd() * 0.35)}"/>`;
    }
    s += `<path d="${GP.blob(x - r * 0.05, y + r * 0.1, r * 0.82, seed + 5, 0.12, 7)}" fill="none" stroke="rgba(150,105,50,.18)" stroke-width="${f(r * 0.06)}"/>`;
    if (o.dust) {
      const n = o.dustN ?? Math.round(r * 0.9);
      let dd = '';
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r * 0.82, dr = r * (0.025 + rnd() * 0.05);
        dd += `M${f(x + Math.cos(a) * d - dr)},${f(y + Math.sin(a) * d)}a${f(dr)},${f(dr)} 0 1,0 ${f(dr * 2)},0a${f(dr)},${f(dr)} 0 1,0 ${f(-dr * 2)},0`;
      }
      s += `<path d="${dd}" fill="${o.dust}" opacity=".85"/>`;
    }
    s += `<ellipse cx="${f(x - r * 0.32)}" cy="${f(y - r * 0.36)}" rx="${f(r * 0.26)}" ry="${f(r * 0.14)}" fill="#fff" opacity=".6" transform="rotate(-28 ${f(x - r * 0.32)} ${f(y - r * 0.36)})"/>`;
    return `<g>${s}</g>`;
  };
  /* scatter many puffs: o passes through to GP.puff; rmin/rmax radius range */
  GP.puffs = (n, x, y, w, h, seed, o = {}) => {
    const rnd = GP.rng(seed);
    let s = '';
    for (let i = 0; i < n; i++) {
      const r = (o.rmin ?? 10) + rnd() * ((o.rmax ?? 22) - (o.rmin ?? 10));
      s += GP.puff(x + rnd() * w, y + rnd() * h, r, { ...o, seed: seed * 100 + i });
    }
    return s;
  };

  /* ---------- shared defs (gradients, patterns, filters) ---------- */
  GP.defs = function () {
    const ht = (id, col, size, r) =>
      `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"><circle cx="${size / 4}" cy="${size / 4}" r="${r}" fill="${col}"/><circle cx="${(size * 3) / 4}" cy="${(size * 3) / 4}" r="${r}" fill="${col}"/></pattern>`;
    return `<svg width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false"><defs>
      <radialGradient id="gp-body" cx=".4" cy=".34" r=".78"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".45" stop-color="#FFF6E2"/><stop offset=".85" stop-color="#F6DFB2"/><stop offset="1" stop-color="#E9C88C"/></radialGradient>
      <radialGradient id="gp-puff" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".5" stop-color="#FFF4DD"/><stop offset=".88" stop-color="#EFD6A6"/><stop offset="1" stop-color="#DDB77A"/></radialGradient>
      <radialGradient id="gp-puffR" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#FFF9EC"/><stop offset=".5" stop-color="#F8E4B8"/><stop offset=".88" stop-color="#E5BD77"/><stop offset="1" stop-color="#C99A50"/></radialGradient>
      <linearGradient id="gp-chrome" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".3" stop-color="#DCE6F4"/><stop offset=".48" stop-color="#6B7487"/><stop offset=".5" stop-color="#2A2F3B"/><stop offset=".56" stop-color="#C9D3E6"/><stop offset=".8" stop-color="#F7FAFF"/><stop offset="1" stop-color="#9AA6BC"/></linearGradient>
      <linearGradient id="gp-mirror" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E9FF9A"/><stop offset=".35" stop-color="#C9FF2E"/><stop offset=".5" stop-color="#FFFFFF"/><stop offset=".56" stop-color="#4FD86A"/><stop offset="1" stop-color="#0C4A2F"/></linearGradient>
      <linearGradient id="gp-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF1A8"/><stop offset=".45" stop-color="#FFC531"/><stop offset="1" stop-color="#C98A00"/></linearGradient>
      <linearGradient id="gp-pouch-h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".34"/><stop offset=".07" stop-color="#000" stop-opacity=".06"/><stop offset=".2" stop-color="#fff" stop-opacity=".16"/><stop offset=".3" stop-color="#fff" stop-opacity=".04"/><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset=".86" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".36"/></linearGradient>
      <linearGradient id="gp-pouch-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".09" stop-color="#000" stop-opacity=".12"/><stop offset=".13" stop-color="#fff" stop-opacity=".08"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset=".9" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></linearGradient>
      <pattern id="gp-crimp" width="3" height="10" patternUnits="userSpaceOnUse"><rect width="1.2" height="10" fill="#000" opacity=".16"/></pattern>
      ${ht('gp-ht-ink', '#15111A', 8, 1.5)}${ht('gp-ht-white', '#FFFFFF', 8, 1.5)}${ht('gp-ht-yellow', '#FFE81A', 8, 1.6)}
      ${ht('gp-ht-pink', '#FF3E8F', 8, 1.6)}${ht('gp-ht-orange', '#FF5A1F', 8, 1.6)}${ht('gp-ht-purple', '#4A1FB8', 8, 1.6)}
      ${ht('gp-ht-ink-lg', '#15111A', 16, 3.4)}${ht('gp-ht-white-lg', '#FFFFFF', 16, 3.4)}
      <pattern id="gp-grid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16,0H0V16" fill="none" stroke="#15111A" stroke-opacity=".12" stroke-width="1"/></pattern>
      <pattern id="gp-scan" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1.4" fill="#000" opacity=".22"/></pattern>
      <pattern id="gp-stripe" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="14" fill="#15111A"/></pattern>
      <filter id="gp-spray" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="18"/><feGaussianBlur stdDeviation="3"/></filter>
      <filter id="gp-rough" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="2" seed="5"/><feDisplacementMap in="SourceGraphic" scale="4"/></filter>
      <filter id="gp-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
      <filter id="gp-shadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#15111A" flood-opacity=".35"/></filter>
      <filter id="gp-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
      <filter id="gp-blur2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2"/></filter>
      <filter id="gp-blur12" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="12"/></filter>
      <filter id="gp-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <filter id="gp-motion" x="-50%" y="-20%" width="200%" height="140%"><feGaussianBlur stdDeviation="5 0"/></filter>
      <filter id="gp-macro" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="4" seed="8" result="n"/><feDiffuseLighting in="n" surfaceScale="4" diffuseConstant="1.32" lighting-color="#FFF8EC" result="l"><feDistantLight azimuth="225" elevation="48"/></feDiffuseLighting><feComposite in="l" in2="SourceAlpha" operator="in" result="lit"/><feBlend in="SourceGraphic" in2="lit" mode="multiply"/></filter>
      <clipPath id="gp-clip-body"><path d="${GP.BODY_D}"/></clipPath>
      <clipPath id="gp-pouch-clip"><path d="${GP.POUCH_D}"/></clipPath>
    </defs></svg>`;
  };

  /* mascot body + pouch silhouettes (needed by defs; drawn by mascots.js / packs.js) */
  GP.BODY_D = GP.blob(120, 140, 80, 7, 0.045, 10);
  GP.POUCH_D = 'M12,6 Q12,0 20,0 H300 Q308,0 308,6 L312,58 Q320,240 316,404 Q314,434 290,438 Q160,448 30,438 Q6,434 4,404 Q0,240 8,58 Z';
})();
