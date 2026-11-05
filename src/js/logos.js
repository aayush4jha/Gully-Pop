/* GULLY POP — logo system + exploration routes.
   GP.logo(variant, o) returns inner markup; GP.LOGO_BOX[variant] = [w, h]; GP.logoSVG wraps it.
   Final variants: primary, compact, monogram, badge, mono.   Explorations: xArcade, xSign, xChrome, xTag, xGlitch */
(function () {
  const GP = window.GP, C = GP.C, INK = C.ink;
  const B = (GP.LOGO_BOX = {
    primary: [360, 240], compact: [540, 120], monogram: [200, 200], badge: [240, 240], mono: [360, 240],
    xArcade: [360, 220], xSign: [360, 220], xChrome: [360, 220], xTag: [360, 220], xGlitch: [360, 220],
  });

  /* the makhana "O" — a puff with a face. used in every lockup */
  GP.puffO = function (cx, cy, r, o = {}) {
    const ink = o.ink || INK, fill = o.fill || 'url(#gp-body)', sw = o.sw ?? r * 0.12;
    const body = GP.blob(cx, cy, r, 11, 0.06, 9);
    let s = '';
    if (o.sh) s += `<path d="${body}" fill="${o.sh}" stroke="${o.sh}" stroke-width="${sw}" transform="translate(${o.shd ?? r * 0.13} ${o.shd ?? r * 0.13})"/>`;
    s += `<path d="${body}" fill="${fill}"/>`;
    if (!o.mono) {
      [[0.42, -0.5, 0.2, 3], [-0.55, 0.25, 0.16, 4], [0.3, 0.55, 0.12, 6]].forEach(([dx, dy, rr, sd]) =>
        (s += `<path d="${GP.blob(cx + dx * r, cy + dy * r, rr * r, sd, 0.35, 6)}" fill="${C.patch}" opacity=".75"/>`));
      s += `<ellipse cx="${cx - r * 0.42}" cy="${cy - r * 0.48}" rx="${r * 0.22}" ry="${r * 0.11}" fill="#fff" opacity=".85" transform="rotate(-32 ${cx - r * 0.42} ${cy - r * 0.48})"/>`;
    }
    s += `<path d="${body}" fill="none" stroke="${ink}" stroke-width="${sw}" stroke-linejoin="round"/>`;
    const k = r / 48;
    const ew = o.mono ? o.knock || '#fff' : '#fff';
    const e = (x) => `<ellipse cx="${x}" cy="${cy - 6 * k}" rx="${9.5 * k}" ry="${12 * k}" fill="${ew}" stroke="${ink}" stroke-width="${3.4 * k}"/><ellipse cx="${x + 3 * k}" cy="${cy - 4 * k}" rx="${4.6 * k}" ry="${6 * k}" fill="${ink}"/>`;
    s += e(cx - 13 * k) + e(cx + 13 * k);
    s += `<path d="M${cx - 13 * k},${cy + 14 * k} Q${cx},${cy + 26 * k} ${cx + 14 * k},${cy + 12 * k}" fill="none" stroke="${ink}" stroke-width="${4 * k}" stroke-linecap="round"/>`;
    return s;
  };

  function popWord(x, top, px, o) {
    // P · O · P — bold pixel P's around a makhana O
    const pw = 6 * px, gap = px * 0.9, d = 7 * px * 1.06;
    const sh = { font: 'bold', sh: o.ink, shd: o.shd ?? px * 0.5, ol: o.ol ?? px * 0.24, olc: o.ink };
    let s = GP.pix('P', x, top, px, o.pop, sh);
    s += GP.puffO(x + pw + gap + d / 2, top + 3.5 * px, d / 2, { ink: o.ink, fill: o.puffFill, sh: o.ink, shd: o.shd ?? px * 0.5, mono: o.mono, knock: o.knock });
    s += GP.pix('P', x + pw + gap * 2 + d, top, px, o.pop, sh);
    return { s, w: pw * 2 + gap * 2 + d };
  }

  function primary(o = {}) {
    const ink = o.ink || INK, face = o.face || C.yellow, pop = o.pop || C.orange;
    let s = GP.t('GULLY', 180, 104, { f: 'sign', s: 92, c: face, a: 'middle', sc: ink, sw: 9, ex: o.ex ?? 8, exc: ink, tl: 318, sk: -7 });
    const px = 12.5, w = 6 * px * 2 + px * 0.9 * 2 + 7 * px * 1.06;
    s += popWord(180 - w / 2, 122, px, { ink, pop, puffFill: o.puffFill, mono: o.mono, knock: o.knock }).s;
    if (o.spark !== false) s += GP.sparkle(338, 30, 14, o.sparkC || pop, { sc: ink, sw: 3 }) + GP.sparkle(20, 186, 9, o.sparkC || pop, { sc: ink, sw: 2.5 });
    return s;
  }
  function compact(o = {}) {
    const ink = o.ink || INK, face = o.face || C.yellow, pop = o.pop || C.orange;
    let s = GP.t('GULLY', 16, 94, { f: 'sign', s: 74, c: face, sc: ink, sw: 7, ex: 6, exc: ink, tl: 262, sk: -7 });
    s += popWord(300, 32, 9.2, { ink, pop, puffFill: o.puffFill }).s;
    return s;
  }
  function monogram(o = {}) {
    const ink = o.ink || INK, face = o.face || C.yellow, pop = o.pop || C.orange;
    let s = '', cell = 10, n = 19, c = 9;
    let outline = '', fill = '', shine = '';
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const d = Math.hypot(i - c, j - c);
        const r = `M${5 + i * cell},${5 + j * cell}h${cell + 0.1}v${cell + 0.1}h${-cell - 0.1}Z`;
        if (d <= 9.4) outline += r;
        if (d <= 8.3) fill += r;
        if (d <= 7.6 && d >= 6.6 && i < c && j < c - 1) shine += r;
      }
    s += `<g shape-rendering="crispEdges"><path fill="${ink}" transform="translate(5 5)" d="${outline}"/><path fill="${ink}" d="${outline}"/><path fill="${face}" d="${fill}"/><path fill="#fff" opacity=".7" d="${shine}"/></g>`;
    s += GP.t('G', 84, 140, { f: 'sign', s: 104, c: o.gC || C.white, a: 'middle', sc: ink, sw: 8, ex: 5, exc: ink, sk: -7 });
    s += GP.pix('P', 106, 64, 9, pop, { font: 'bold', sh: ink, shd: 5, ol: 2.4 });
    return s;
  }
  function badge(o = {}) {
    let s = `<circle cx="120" cy="120" r="117" fill="${INK}"/><circle cx="120" cy="120" r="110" fill="none" stroke="${o.ringC || C.yellow}" stroke-width="2.5" stroke-dasharray="3 5"/>`;
    s += GP.ring(120, 120, 94, 'GULLY POP • PHOOL ATTITUDE • DARBHANGA • ', { s: 15.5, c: C.cream, ls: 2.4 });
    s += GP.mascotBadge(o.who || 'makku', 120, 122, 74, { bg: o.bg || C.yellow, dy: 132, pattern: 'gp-ht-ink', sw: 5, expr: o.expr });
    return s;
  }
  function mono(o = {}) {
    const ink = o.ink || INK, knock = o.knock || C.white;
    return primary({ ink, face: knock, pop: ink, puffFill: knock, mono: true, knock, sparkC: ink, ex: 8 });
  }

  /* ----- exploration routes ----- */
  function xArcade() {
    let s = `<rect width="360" height="220" fill="${C.purple}"/>`;
    s += `<rect x="10" y="10" width="340" height="200" fill="none" stroke="${C.pink}" stroke-width="4" stroke-dasharray="8 6" shape-rendering="crispEdges"/>`;
    s += GP.pix('HI-SCORE 99999', 180, 22, 2, C.green, { a: 'middle' });
    s += GP.pix('GULLY', 180, 52, 9, C.yellow, { font: 'bold', a: 'middle', sh: C.pink, shd: 5 });
    s += GP.pix('POP', 180, 124, 9, C.white, { font: 'bold', a: 'middle', sh: C.pink, shd: 5 });
    s += GP.pix('INSERT COIN', 180, 192, 2, C.cream, { a: 'middle' });
    s += GP.icon('star', 30, 120, 3, { '#': C.yellow }) + GP.icon('coin', 306, 160, 3.4, { '#': C.gold });
    return s;
  }
  function xSign() {
    let s = `<rect width="360" height="220" fill="${C.orange}"/>`;
    let bunt = '';
    for (let i = 0; i < 12; i++) bunt += `<path d="M${18 + i * 27},22 l13.5,18 l13.5,-18Z" fill="${[C.green, C.yellow, C.pink, C.purple][i % 4]}" stroke="${INK}" stroke-width="2"/>`;
    s += `<rect x="18" y="22" width="324" height="176" rx="6" fill="${C.yellow}" stroke="${INK}" stroke-width="5"/>${bunt}<path d="M18,22 H342" stroke="${INK}" stroke-width="3"/>`;
    s += GP.t('GULLY POP', 180, 112, { f: 'sign', s: 50, c: C.red, a: 'middle', ex: 4, exc: INK, tl: 290 });
    s += GP.t('गली पॉप', 180, 170, { f: 'desi', s: 44, c: C.purple, a: 'middle' });
    s += `<circle cx="38" cy="182" r="5" fill="${INK}"/><circle cx="322" cy="182" r="5" fill="${INK}"/>`;
    return s;
  }
  function xChrome() {
    const g = GP.uid('cbg');
    let s = `<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#120A2A"/><stop offset="1" stop-color="${C.purple}"/></linearGradient></defs><rect width="360" height="220" fill="url(#${g})"/>`;
    s += GP.drips(46, 150, 270, C.pink, 21, { len: 30, dw: 6 });
    s += GP.t('GULLY POP', 180, 152, { f: 'head', s: 116, w: 62, c: 'url(#gp-chrome)', a: 'middle', sc: INK, sw: 5, tl: 300 });
    s += GP.sparkle(312, 52, 16, '#fff') + GP.sparkle(52, 60, 10, '#fff') + GP.sparkle(282, 176, 8, C.pink);
    return s;
  }
  function xTag() {
    let s = `<rect width="360" height="220" fill="#8E8A85"/><rect width="360" height="220" fill="url(#gp-grid)" opacity=".5"/>`;
    s += GP.spray(120, 110, 70, C.yellow, { op: 0.75 }) + GP.spray(250, 120, 60, C.green, { op: 0.6 });
    s += `<path d="M120,52 l10,-24 l10,18 l12,-22 l10,22 l10,-18 l8,24Z" fill="none" stroke="${C.yellow}" stroke-width="4" stroke-linejoin="round"/>`;
    s += GP.t('Gully Pop', 180, 140, { f: 'tag', s: 86, c: C.pink, a: 'middle', sc: INK, sw: 10, ex: 5, exc: INK, r: -6 });
    s += GP.drips(90, 150, 170, C.pink, 8, { len: 26, dw: 3.5, n: 5 });
    s += GP.arrow(300, 190, 334, 150, '#fff', { w: 4, bend: -0.3 });
    return s;
  }
  function xGlitch() {
    const c1 = GP.uid('gl'), c2 = GP.uid('gl');
    const word = (dx, col, extra = '') => `<g transform="translate(${dx} 0)"${extra}>${GP.t('GULLY', 180, 102, { f: 'head', s: 104, w: 62, c: col, a: 'middle', tl: 250 })}${GP.t('POP', 180, 196, { f: 'head', s: 104, w: 62, c: col, a: 'middle', tl: 250 })}</g>`;
    let s = `<rect width="360" height="220" fill="${INK}"/>`;
    s += `<defs><clipPath id="${c1}"><rect x="0" y="58" width="360" height="9"/></clipPath><clipPath id="${c2}"><rect x="0" y="122" width="360" height="7"/></clipPath></defs>`;
    s += word(-3, '#21E6FF', ' style="mix-blend-mode:screen"') + word(3, C.pink, ' style="mix-blend-mode:screen"') + word(0, C.yellow);
    s += `<g clip-path="url(#${c1})"><rect x="0" y="58" width="360" height="9" fill="${INK}"/>${word(12, C.yellow)}</g><g clip-path="url(#${c2})"><rect x="0" y="122" width="360" height="7" fill="${INK}"/>${word(-10, C.white)}</g>`;
    s += `<rect width="360" height="220" fill="url(#gp-scan)"/>`;
    return s;
  }

  const V = { primary, compact, monogram, badge, mono, xArcade, xSign, xChrome, xTag, xGlitch };
  GP.logo = (variant, o = {}) => V[variant](o);
  GP.logoSVG = (variant, o = {}) => {
    const [w, h] = B[variant];
    return GP.svg(w, h, GP.logo(variant, o), { label: o.label || 'GULLY POP logo', bg: o.bg, cls: o.cls, style: o.style });
  };
  /* place a logo with its top-left at (x,y) scaled to width w */
  GP.logoAt = (variant, x, y, w, o = {}) => GP.put(GP.logo(variant, o), x, y, w / B[variant][0]);
})();
