/* GULLY POP — Chapter 11: Instagram Identity.
   Feed posts are written once as functions (540 wide, H tall) and reused by the profile grid and the template sheet. */
(function () {
  const GP = window.GP, C = GP.C, INK = C.ink;
  const put = GP.put, r1 = GP.r1;
  const T = (f) => (s, x, y, size, c = INK, o = {}) => GP.t(s, x, y, { f, s: size, c, ...o });
  const hd = T('head'), sg = T('sign'), sk = T('pixel'), bd = T('body'), tg = T('tag'), ds = T('desi');
  /* folk-art fish + lotus line art (packs.js; prefers GP.folkFish / GP.folkLotus if renamed there) */
  const folk = (k) => (...a) => (GP['folk' + k] || GP['mithi' + 'la' + k])(...a);
  const folkFish = folk('Fish'), folkLotus = folk('Lotus');

  /* ---------- small helpers ---------- */
  const R = (x, y, w, h, fill, o = {}) =>
    `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"${o.rx ? ` rx="${o.rx}"` : ''} fill="${fill}"${o.sc ? ` stroke="${o.sc}" stroke-width="${o.sw ?? 4}"` : ''}${o.da ? ` stroke-dasharray="${o.da}"` : ''}${o.op != null ? ` opacity="${o.op}"` : ''}/>`;
  /* card with a hard offset shadow */
  const card = (x, y, w, h, fill, o = {}) =>
    (o.d === 0 ? '' : R(x + (o.d ?? 8), y + (o.d ?? 8), w, h, o.shc || INK, { rx: o.rx })) + R(x, y, w, h, fill, { rx: o.rx, sc: o.sc || INK, sw: o.sw ?? 4 });
  const at = (inner, w, h, cx, cy, s = 1, r = 0) => put(put(inner, -w / 2, -h / 2), cx, cy, s, r);
  const mas = (id, cx, cy, s, o = {}) => at(GP.mascot(id, o), 240, 300, cx, cy, s, o.r || 0);
  /* packs and the monogram are heavy (~1100 / ~980 elements), so the chapter defines each once (see defsSVG) and reuses it with <use> */
  const PSHADOW = `<ellipse cx="160" cy="446" rx="148" ry="11" fill="#000" opacity=".38" filter="url(#gp-soft)"/>`;
  const pk = (id, cx, cy, s, r = 0, o = {}) => at((o.shadow === false ? '' : PSHADOW) + `<use href="#igpk-${id}"/>`, 320, 456, cx, cy, s, r);
  const mono = (x, y, w) => put('<use href="#igmono"/>', x, y, w / 200);
  const defsSVG = () => `<svg width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false"><defs>${GP.F.map((f) => `<g id="igpk-${f.id}">${GP.pouchFlavour(f, { shadow: false })}</g>`).join('')}<g id="igmono">${GP.logo('monogram')}</g></defs></svg>`;
  const clip = (x, y, w, h, inner, rx = 0) => {
    const id = GP.uid('igc');
    return `<defs><clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"/></clipPath></defs><g clip-path="url(#${id})">${inner}</g>`;
  };
  const clipC = (cx, cy, r, inner) => {
    const id = GP.uid('igc');
    return `<defs><clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath></defs><g clip-path="url(#${id})">${inner}</g>`;
  };
  const grad = (kind, stops, attrs = '') => {
    const id = GP.uid('igg');
    return [`<defs><${kind}Gradient id="${id}" ${attrs}>${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</${kind}Gradient></defs>`, `url(#${id})`];
  };
  const fx = (f, inner, op) => `<g filter="url(#gp-${f})"${op != null ? ` opacity="${op}"` : ''}>${inner}</g>`;
  const ht = (pat, x, y, w, h, op = 0.2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#gp-ht-${pat})" opacity="${op}"/>`;
  const handle = (x, y, c = INK, a = 'start') => sk('@GULLYPOP.IN', x, y, 13, c, { a, ls: 1 });
  /* pixel icon centred at cx,cy, w wide */
  const icon = (name, cx, cy, w, col = {}) => {
    const [c, r] = GP.iconSize(name), px = w / c;
    return GP.icon(name, cx - w / 2, cy - (r * px) / 2, px, col);
  };
  /* segmented stat bar */
  const segs = (x, y, val, on, off, w = 14, h = 12, g = 3, n = 10) => {
    let a = '', b = '';
    for (let i = 0; i < n; i++) {
      const r = `<rect x="${r1(x + i * (w + g))}" y="${y}" width="${w}" height="${h}"/>`;
      if (i < val) a += r; else b += r;
    }
    return `<g shape-rendering="crispEdges"><g fill="${on}">${a}</g><g fill="${off}">${b}</g></g>`;
  };
  const rays = (cx, cy, n, len, fill, op = 1, rot = 0) => {
    let d = '';
    for (let i = 0; i < n; i++) {
      const a1 = rot + (i * 2 * Math.PI) / n, a2 = a1 + Math.PI / n;
      d += `M${cx},${cy}L${r1(cx + Math.cos(a1) * len)},${r1(cy + Math.sin(a1) * len)}L${r1(cx + Math.cos(a2) * len)},${r1(cy + Math.sin(a2) * len)}Z`;
    }
    return `<path d="${d}" fill="${fill}" opacity="${op}"/>`;
  };
  const ipuff = (x, y, r, seed, o = {}) => GP.puff(x, y, r, { outline: 3, roast: true, seed, ...o });
  const mpuff = (x, y, r, seed, o = {}) => fx('macro', GP.puff(x, y, r, { roast: true, seed, ...o })); // photographic hero puff
  const pill = (x, y, w, h, fill, label, c, s = 14) => R(x, y, w, h, fill, { rx: h / 2 }) + sk(label, x + w / 2, y + h / 2 + s * 0.36, s, c, { a: 'middle' });

  /* cutting-chai glass, origin top-centre */
  const chai = (x, y, s = 1) => put(
    `<path d="M-14,-14 q-8,-12 0,-24 q8,-12 0,-24 M10,-12 q-8,-12 0,-24 q8,-12 0,-24" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" opacity=".55"/>
    <path d="M-36,0 L36,0 L28,92 Q27,98 21,98 L-21,98 Q-27,98 -28,92Z" fill="#FFF8EA"/>
    <path d="M-33.5,22 L33.5,22 L28,92 Q27,98 21,98 L-21,98 Q-27,98 -28,92Z" fill="#B8601F"/><path d="M-33.5,22 H33.5" stroke="#E7A260" stroke-width="5"/>
    <path d="M-22,30 L-18,90 M-8,30 L-6,92 M8,30 L6,92 M22,30 L18,90" stroke="#fff" stroke-width="2.5" opacity=".35"/>
    <path d="M-36,0 L36,0 L28,92 Q27,98 21,98 L-21,98 Q-27,98 -28,92Z" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>`, x, y, s);
  /* map pin, tip at x,y */
  const vpin = (x, y, s, fill) => put(`<ellipse cx="0" cy="0" rx="16" ry="5" fill="${INK}" opacity=".3"/><path d="M0,0 C-26,-34 -30,-46 -30,-58 C-30,-76 -16,-88 0,-88 C16,-88 30,-76 30,-58 C30,-46 26,-34 0,0Z" fill="${fill}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><circle cx="0" cy="-58" r="11" fill="#fff" stroke="${INK}" stroke-width="4"/>`, x, y, s);
  const camera = (cx, cy) => `<g fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"><path d="M${cx - 34},${cy - 16} h16 l6,-10 h24 l6,10 h16 v40 h-68Z"/><circle cx="${cx}" cy="${cy + 4}" r="13"/></g>`;
  const padlock = (x, y, s, r) => put(
    `<path d="M16,62 V24 Q16,0 42,0 Q68,0 68,24 V30" fill="none" stroke="${INK}" stroke-width="17" stroke-linecap="round" transform="translate(0 -24)"/>
    <path d="M16,62 V24 Q16,0 42,0 Q68,0 68,24 V30" fill="none" stroke="#E6E0F2" stroke-width="7" stroke-linecap="round" transform="translate(0 -24)"/>
    ${R(0, 40, 84, 70, C.gold, { rx: 10, sc: INK, sw: 5 })}<circle cx="42" cy="68" r="9" fill="${INK}"/><rect x="38" y="70" width="8" height="22" rx="3" fill="${INK}"/>`, x, y, s, r);

  /* ================= 11.1 avatars (200 x 200, circle-cropped by Instagram) ================= */
  const avA = () => R(0, 0, 200, 200, C.yellow) + mono(27, 27, 146);
  const avB = () => R(0, 0, 200, 200, C.yellow) + GP.logoAt('badge', -2.6, -2.6, 205.2);
  const avatar = (fn, label) => GP.svg(200, 200, clipC(100, 100, 100, fn()), { label });
  const upload = (fn, label) => GP.svg(240, 240, R(0, 0, 240, 240, C.yellow) + put(fn(), 20, 20) +
    `<path d="M0,0H240V240H0Z M220,120 A100,100 0 1,0 20,120 A100,100 0 1,0 220,120Z" fill="${INK}" fill-rule="evenodd" opacity=".55"/>` +
    `<circle cx="120" cy="120" r="100" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="6 5"/>` + sk('1080 X 1080', 8, 232, 10, '#fff') + sk('CROP', 232, 16, 10, '#fff', { a: 'end' }), { label });

  /* ================= 11.2 highlight covers ================= */
  const COVERS = [
    ['FLAVOURS', 'chili', C.orange, { '#': C.red, g: C.green }, 'Flavours', 'One story per pack: what it tastes like, who it belongs to.'],
    ['THE GANG', 'smiley', C.yellow, { '#': C.yellow }, 'The Gang', 'Character intros, sketches and the trading cards.'],
    ['ORIGIN', 'lotus', C.pink, { '#': C.pink }, 'Origin', 'The pond, the pop, the crunch. Story, not claims.'],
    ['DROPS', 'bolt', C.lime, { '#': C.lime }, 'Drops', 'Countdowns, new flavours and limited runs.'],
    ['MERCH', 'bag', C.violet, { '#': C.violet, o: C.cream }, 'Merch', 'Tees, totes, stickers. Every drop pinned here.'],
    ['POP CLUB', 'crown', C.gold, { '#': C.gold, w: C.ink }, 'Pop Club', 'Fan reposts, giveaways and community shout-outs.'],
  ];
  const cover = (i, cx, cy, r) => {
    const [lab, ic, ring, col] = COVERS[i];
    let s = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${INK}"/>`;
    s += clipC(cx, cy, r, GP.halftone(cx - r, cy + r * 0.1, r * 2, r * 0.9, r * 0.12, ring, { dir: 'up', max: r * 0.035, op: 0.35 }));
    s += `<circle cx="${cx}" cy="${cy}" r="${r1(r * 0.88)}" fill="none" stroke="${ring}" stroke-width="${r1(r * 0.04)}" stroke-dasharray="${r1(r * 0.07)} ${r1(r * 0.05)}"/>`;
    s += icon(ic, cx, cy - r * 0.14, r * 0.92, col);
    s += sk(lab, cx, cy + r * 0.64, r1(r * 0.17), C.cream, { a: 'middle' });
    return s;
  };

  /* ================= 12 FEED POSTS (540 wide) ================= */
  const P = {};
  /* 01 giant word: PHOOL with two makhana O's */
  P.giant = () => {
    let s = R(0, 0, 540, 540, C.yellow) + GP.halftone(330, 0, 210, 190, 12, INK, { dir: 'radial', max: 3.4, op: 0.16 });
    const O = (cx) => `<g transform="translate(${cx} 140) scale(1 1.2) translate(${-cx} -140)">${GP.puffO(cx, 140, 56, { sh: INK, shd: 6 })}</g>`;
    s += hd('PH', 22, 210, 200, INK, { tl: 190 }) + O(274) + O(384) + hd('L', 446, 210, 200, INK, { tl: 74 });
    s += hd('ATTITUDE.', 22, 362, 140, C.white, { tl: 490, sc: INK, sw: 8, ex: 7 });
    s += `<path d="M22,404 H518" stroke="${INK}" stroke-width="4"/>`;
    s += sk('PHOOL MAKHANA + FULL ATTITUDE', 22, 440, 14, INK) + handle(22, 512);
    s += GP.sticker(318, 456, 184, 52, sg('POP KARO!', 410, 492, 26, C.white, { a: 'middle', sc: INK, sw: 4 }), { fill: C.orange, r: -6, rad: 10 });
    return s;
  };
  /* 02 character pop-out: Makku breaks out of the frame */
  P.popout = () => {
    const X = 44, Y = 206, W = 452, H = 214;
    let s = R(0, 0, 540, 540, INK) + ht('white', 0, 0, 540, 540, 0.1);
    s += GP.sparkle(70, 96, 18, C.yellow) + GP.sparkle(474, 74, 13, C.pink) + GP.sparkle(486, 160, 8, C.cream) + GP.sparkle(56, 166, 8, C.cream);
    s += R(X + 12, Y + 12, W, H, C.orange) + R(X, Y, W, H, C.yellow, { sc: C.cream, sw: 8 });
    s += clip(X, Y, W, H, GP.burst(270, 330, 250, 18, C.cream, { seed: 4, inner: 0.72 }) + ht('ink', X, Y, W, H, 0.2));
    s += clip(0, 0, 540, Y + H, mas('makku', 270, 190, 1.6, { expr: 'hype' }));
    s += `<path d="M${X - 4},${Y + H} H${X + W + 4}" stroke="${C.cream}" stroke-width="8"/>`;
    s += R(X + 16, Y + H - 20, 134, 34, INK, { rx: 4 }) + sk('PLAYER 01', X + 83, Y + H + 3, 14, C.yellow, { a: 'middle' });
    s += hd('MEET MAKKU.', 44, 508, 76, C.yellow, { tl: 336 }) + tg('the OG', 454, 502, 42, C.pink, { a: 'middle', r: -8 });
    return s + handle(44, 44, C.cream);
  };
  /* 03 product hero */
  P.hero = () => {
    let s = R(0, 0, 540, 540, C.yellow) + rays(270, 300, 14, 700, '#fff', 0.4, 0.1);
    s += `<circle cx="270" cy="302" r="196" fill="${INK}"/>` + clipC(270, 302, 196, ht('white', 74, 106, 392, 392, 0.16));
    s += ipuff(76, 226, 32, 3) + ipuff(60, 412, 24, 5) + ipuff(470, 186, 26, 7) + ipuff(484, 392, 34, 9);
    s += pk('classic', 270, 300, 0.86, -6);
    s += hd('THE OG CRUNCH.', 270, 72, 62, INK, { a: 'middle', tl: 400 });
    s += GP.sticker(28, 476, 188, 38, sk('ROASTED MAKHANA', 122, 500, 12.5, INK, { a: 'middle' }), { fill: C.cream, r: -4, rad: 8 });
    return s + handle(512, 520, INK, 'end');
  };
  /* 04 Hinglish one-liner */
  P.oneliner = (H = 540) => {
    const oy = (H - 540) / 2;
    let s = R(0, 0, 540, H, C.orange) + GP.halftone(0, H - 220, 540, 220, 16, C.red, { dir: 'up', max: 6.5, op: 0.5 });
    let c = hd('SHAAM KI CHAI KA', 34, 110, 58, INK, { tl: 340 });
    c += hd('ASLI', 30, 300, 230, C.yellow, { sc: INK, sw: 9, ex: 9, tl: 300 });
    c += hd('PARTNER.', 30, 450, 150, C.white, { sc: INK, sw: 8, ex: 8, tl: 400 });
    c += chai(444, 198, 1.15) + ipuff(486, 440, 30, 21) + ipuff(452, 486, 24, 23) + ipuff(504, 500, 20, 25);
    c += sk('TAG YOUR CHAI PARTNER', 34, 508, 15, INK);
    s += put(c, 0, oy);
    if (oy) s += handle(34, 44) + sk('NO.04', 506, 44, 13, INK, { a: 'end' });
    return s;
  };
  /* 05 pixel game UI: a yellow handheld with a lime LCD */
  P.game = (H = 540) => {
    const ex = H - 540, sh = 380 + ex, by = 46 + sh;
    let s = R(0, 0, 540, H, C.yellow) + `<rect x="18" y="18" width="504" height="${H - 36}" rx="34" fill="none" stroke="${INK}" stroke-width="5"/>`;
    s += R(46, 46, 448, sh, INK, { rx: 16 }) + R(60, 60, 420, sh - 28, C.lime, { rx: 6 }) + `<rect x="60" y="60" width="420" height="${sh - 28}" fill="url(#gp-grid)"/>`;
    s += sk('1P  SELECT YOUR FLAVOUR', 270, 92, 15, INK, { a: 'middle' });
    GP.MASCOT_IDS.forEach((id, i) => (s += GP.mascotBadge(id, 270 + (i - 2) * 80, 150, 32, { sw: 4 })));
    s += R(148, 112, 76, 76, 'none', { sc: INK, sw: 4, da: '10 6' }) + `<path d="M178,100 h20 l-10,10Z" fill="${INK}"/>`;
    s += GP.pix('TADKA', 270, 204, 6, INK, { a: 'middle', sh: C.orange, shd: 3 });
    s += sk('PERI PERI / THE REBEL', 270, 272, 14, INK, { a: 'middle' });
    if (ex) s += mas('tadka', 270, 352, 0.5, { expr: 'spicy' });
    [['SPICE', 10], ['CRUNCH', 8], ['HYPE', 8]].forEach(([k, v], i) => {
      const y = 306 + ex + i * 26;
      s += sk(k, 84, y, 13, INK) + segs(184, y - 12, v, INK, 'rgba(21,17,26,.18)', 22, 13, 4);
    });
    s += `<path d="M150,${380 + ex} l10,-7 v14Z M390,${380 + ex} l-10,-7 v14Z" fill="${INK}"/>` + sk('PRESS A TO POP', 270, 386 + ex, 16, INK, { a: 'middle' });
    s += `<rect x="88" y="${by + 36}" width="64" height="20" rx="4" fill="${INK}"/><rect x="110" y="${by + 14}" width="20" height="64" rx="4" fill="${INK}"/>`;
    s += sg('GULLY POP', 270, by + 54, 21, INK, { a: 'middle' });
    s += `<circle cx="446" cy="${by + 34}" r="19" fill="${C.pink}" stroke="${INK}" stroke-width="4"/><circle cx="404" cy="${by + 58}" r="19" fill="${C.orange}" stroke="${INK}" stroke-width="4"/>`;
    s += sk('A', 446, by + 39, 13, INK, { a: 'middle' }) + sk('B', 404, by + 63, 13, INK, { a: 'middle' });
    return s;
  };
  /* 06 comic panel: three beats */
  P.comic = (H = 540) => {
    const m = 18, g = 14, h1 = Math.round((H - 2 * m - g) * 0.47), y2 = m + h1 + g, h2 = H - m - y2, w1 = 245, x2 = m + w1 + g, w2 = 540 - m - x2;
    const panel = (x, y, w, h, fill, inner) => R(x + 6, y + 6, w, h, INK) + clip(x, y, w, h, R(x, y, w, h, fill) + inner) + R(x, y, w, h, 'none', { sc: INK, sw: 5 });
    let s = R(0, 0, 540, H, C.purple) + ht('white', 0, 0, 540, H, 0.08);
    s += panel(m, m, w1, h1, C.cream, ht('ink', m, m, w1, h1, 0.12) + mas('makku', m + 112, m + h1 - 40, 0.95, { expr: 'cool' }) +
      GP.bubble(m + 14, m + 14, 206, 66, ['EK HI PACKET', 'BACHA HAI.'], { tail: 'br', s: 24, lh: 24 }));
    s += panel(x2, m, w2, h1, C.yellow, rays(x2 + w2 / 2, m + h1, 16, 400, '#fff', 0.5) + mas('dhamaka', x2 + 128, m + h1 - 38, 0.95, { expr: 'cheesy' }) +
      GP.bubble(x2 + 18, m + 14, 208, 66, ['TOH... AADHA-', 'AADHA?'], { tail: 'bl', s: 24, lh: 24 }));
    const cy = y2 + h2 / 2;
    s += panel(m, y2, 504, h2, C.orange, GP.burst(270, cy + 6, 150, 18, C.yellow, { sc: INK, sw: 4, seed: 12, inner: 0.7 }) +
      mas('makku', 98, y2 + h2 * 0.64 + 6, 0.74, { expr: 'shook' }) + mas('dhamaka', 444, y2 + h2 * 0.64 + 6, 0.74, { expr: 'hype' }) +
      GP.puffs(14, 40, y2 + 20, 460, h2 - 40, 31, { rmin: 10, rmax: 18, outline: 2.5, roast: true }) +
      sg('POP!', 270, cy + 24, 58, C.white, { a: 'middle', sc: INK, sw: 6, ex: 5 }) + R(m, y2, 184, 36, INK) + sk('3 SEC LATER...', m + 14, y2 + 24, 14, C.yellow));
    return s;
  };
  /* 07 origin fact */
  P.origin = () => {
    let s = R(0, 0, 540, 540, C.yellow);
    s += pill(22, 26, 210, 34, INK, 'ORIGIN FACT 01', C.yellow) + sk('POND / POP / PACK', 518, 49, 13, INK, { a: 'end' });
    s += hd('BORN IN', 22, 186, 136, INK, { tl: 470 });
    s += hd('A POND.', 22, 294, 120, C.orange, { sc: INK, sw: 6, ex: 6, tl: 364 }) + vpin(450, 290, 0.8, C.pink);
    let pond = R(22, 318, 496, 152, C.bottle) + `<path d="M40,350 q30,-8 60,0 M380,356 q30,-8 60,0 M200,450 q30,-8 60,0" stroke="#fff" stroke-width="3" opacity=".25" fill="none"/>`;
    pond += GP.makhanaLeaf(120, 424, 74, '#2E7D4F') + GP.makhanaLeaf(410, 446, 60, '#2E7D4F') + folkLotus(262, 420, 0.82, '#0A2E1D', C.pink);
    pond += GP.puff(380, 380, 20, { outline: 2.5, seed: 61 }) + GP.puff(460, 392, 16, { outline: 2.5, seed: 63 }) + GP.puff(170, 360, 15, { outline: 2.5, seed: 65 });
    s += clip(22, 318, 496, 152, pond, 16) + R(22, 318, 496, 152, 'none', { rx: 16, sc: INK, sw: 5 });
    return s + bd('That’s where our makhana comes from.', 22, 512, 22, INK, { wt: 800 });
  };
  /* 08 this-or-that poll */
  P.poll = () => {
    let s = R(0, 0, 540, 540, INK);
    s += hd('THIS OR THAT?', 270, 92, 80, C.yellow, { a: 'middle', tl: 440 });
    const side = (x, fill, id, expr, name, n) => card(x, 122, 230, 352, fill, { sc: C.cream, sw: 5, d: 0 }) +
      clip(x, 122, 230, 352, ht('ink', x, 122, 230, 352, 0.15) + mas(id, x + 115, 270, 0.88, { expr })) +
      R(x, 122, 230, 352, 'none', { sc: C.cream, sw: 5 }) + `<circle cx="${x + 30}" cy="152" r="19" fill="${INK}"/>` + sk(n, x + 30, 158, 17, C.yellow, { a: 'middle' }) +
      hd(name, x + 115, 452, 46, C.yellow, { a: 'middle', sc: INK, sw: 6, ex: 4, tl: 190 });
    s += side(28, C.orange, 'tadka', 'spicy', 'PERI PERI', '1') + side(282, C.purple, 'dhamaka', 'cheesy', 'CHEESE BLAST', '2');
    s += GP.burst(270, 300, 52, 12, C.yellow, { sc: INK, sw: 4, seed: 8 }) + sg('VS', 270, 313, 32, INK, { a: 'middle' });
    return s + sk('COMMENT 1 OR 2. NO DIPLOMACY.', 270, 514, 15, C.cream, { a: 'middle' });
  };
  /* 09 checkerboard collage */
  P.collage = () => {
    const c = 135, cells = [
      ['b', 'makku'], ['w', 'POP'], ['p', 11], ['i', 'star', { '#': C.orange }],
      ['i', 'chili', { '#': C.red, g: '#2FB24C' }], ['b', 'tadka'], ['t', 'karo!'], ['b', 'chillu'],
      ['p', 12], ['i', 'lotus', { '#': C.pink }], ['b', 'dhamaka'], ['i', 'bolt', { '#': C.purple }],
      ['b', 'jugaad'], ['p', 13], ['i', 'heart', { '#': C.pink }], ['d', 'गली पॉप']];
    let s = '';
    cells.forEach(([k, v, col], i) => {
      const x = (i % 4) * c, y = Math.floor(i / 4) * c, cx = x + c / 2, cy = y + c / 2;
      s += R(x, y, c, c, ((i % 4) + Math.floor(i / 4)) % 2 ? C.cream : C.yellow);
      if (k === 'b') s += GP.mascotBadge(v, cx, cy, 52, { sw: 4, bg: v === 'makku' ? C.white : undefined });
      if (k === 'w') s += sg(v, cx, cy + 20, 52, INK, { a: 'middle' });
      if (k === 't') s += tg(v, cx, cy + 16, 54, C.pink, { a: 'middle', sc: INK, sw: 5, r: -8 });
      if (k === 'd') s += ds(v, cx, cy + 12, 34, C.purple, { a: 'middle' });
      if (k === 'p') s += mpuff(cx, cy - 4, 46, v, { shadow: true });
      if (k === 'i') s += icon(v, cx, cy, 72, col);
    });
    return s + `<path d="M135,0V540M270,0V540M405,0V540M0,135H540M0,270H540M0,405H540" stroke="${INK}" stroke-width="3"/>`;
  };
  /* 10 UGC frame */
  P.ugc = () => {
    let s = R(0, 0, 540, 540, C.bottle) + GP.halftone(0, 300, 280, 240, 12, C.lime, { dir: 'up', max: 4, op: 0.3 });
    s += sk('GULLY CAM', 28, 46, 18, C.lime) + sk('#POPKARO', 512, 46, 15, C.cream, { a: 'end' });
    const pol = R(7, 9, 280, 326, 'rgba(0,0,0,.35)') + R(0, 0, 280, 326, '#fff', { sc: INK, sw: 3 }) + R(16, 16, 248, 236, '#ECE6DA') +
      R(16, 16, 248, 236, 'none', { sc: INK, sw: 2, da: '7 6' }) + camera(140, 116) + bd('[your photo here]', 140, 178, 19, INK, { a: 'middle', wt: 700 }) +
      tg('[@yourhandle]', 140, 300, 30, INK, { a: 'middle' });
    s += at(pol, 280, 326, 210, 292, 1, -4) + GP.tape(84, 112, 84, -32, 'rgba(255,243,218,.8)') + GP.tape(282, 106, 84, 24, 'rgba(255,243,218,.8)');
    s += mas('jugaad', 456, 456, 0.84, { expr: 'deal' });
    s += GP.bubble(352, 150, 170, 84, ['TAG US.', 'BEST POPS GET', 'REPOSTED.'], { tail: 'bl', s: 18, lh: 20, shadow: true });
    return s;
  };
  /* Dhamaka crosses posts 11 and 12 (centre on the shared edge) */
  const dham = (x) => mas('dhamaka', x, 400, 1.55, { expr: 'hype' });
  /* 11 countdown */
  P.countdown = () => {
    let s = R(0, 0, 540, 540, C.yellow) + GP.halftone(300, 0, 240, 540, 16, INK, { dir: 'right', max: 4.4, op: 0.14 }) + dham(540);
    s += pill(30, 30, 168, 34, INK, 'INCOMING', C.yellow, 15);
    s += hd('DROP IN', 30, 168, 104, INK, { tl: 300 });
    s += GP.pix('03', 30, 196, 24, C.orange, { sh: INK, shd: 9 });
    s += hd('DAYS.', 30, 470, 104, INK, { tl: 236 }) + sk('[DATE] / [TIME]', 30, 512, 15, INK);
    return s;
  };
  /* 12 sticker drop */
  P.stickers = () => {
    let s = R(0, 0, 540, 540, C.pink) + ht('white', 0, 0, 540, 540, 0.18) + dham(0);
    s += hd('STICKER', 516, 112, 104, C.white, { a: 'end', sc: INK, sw: 7, ex: 6, tl: 300 });
    s += hd('DROP!', 516, 214, 104, C.yellow, { a: 'end', sc: INK, sw: 7, ex: 6, tl: 214 });
    s += GP.sticker(204, 264, 176, 50, sg('POP KARO!', 292, 298, 24, INK, { a: 'middle' }), { fill: C.yellow, r: -7, rad: 10 });
    s += GP.sticker(402, 238, 112, 112, GP.mascotBadge('makku', 458, 294, 56, { pattern: 'gp-ht-ink', sw: 4 }), { fill: C.yellow, rad: 56, r: 10 });
    s += GP.sticker(212, 352, 200, 46, hd('PHOOL ATTITUDE', 312, 386, 30, C.yellow, { a: 'middle', tl: 176 }), { fill: INK, r: 4, rad: 8 });
    s += GP.sticker(438, 376, 74, 66, icon('heart', 475, 409, 54, { '#': C.red }), { fill: C.white, r: -12, rad: 14 });
    s += GP.sticker(208, 432, 170, 44, sk('LAG MAT KAR', 293, 459, 16, INK, { a: 'middle' }), { fill: C.green, r: -3, rad: 8 });
    s += GP.sticker(412, 456, 80, 46, sg('OG', 452, 490, 30, INK, { a: 'middle' }), { fill: C.gold, r: 9, rad: 10 });
    return s + sk('SCREENSHOT. SHARE. REPEAT.', 360, 530, 13, C.white, { a: 'middle' });
  };
  const POSTS = [
    ['giant', 'Giant word', 'Stops the scroll with one huge line. Taglines and rally cries only; the makhana O’s keep it ours.'],
    ['popout', 'Character pop-out', 'Introduces a gang member breaking the frame. Personality first, product second.'],
    ['hero', 'Product hero', 'Pack and puffs, front and centre. The post that sells; one flavour per post.'],
    ['oneliner', 'Hinglish one-liner', 'A relatable line people send to friends. The voice at its purest; no product needed.'],
    ['game', 'Pixel game UI', 'Turns a choice into a game screen. Drives comments: “pick your player”.'],
    ['comic', 'Comic panel', 'A three-beat gag with the gang. Built for saves and shares.'],
    ['origin', 'Origin fact', 'One true thing about where the makhana comes from: the pond, the pop, the crunch. Never health.'],
    ['poll', 'This or that', 'Two options, one vote. Pairs with a story poll the same day.'],
    ['collage', 'Checkerboard collage', 'Texture post: puffs, faces and icons in a checker. Fills gaps in the grid.'],
    ['ugc', 'UGC frame', 'Branded frame for reposting fan photos, with the credit built in.'],
    ['countdown', 'Countdown', 'Builds heat before a drop. The number swaps daily; date and time stay in brackets until fixed.'],
    ['stickers', 'Sticker drop', 'Hands out the sticker set for stories and DMs. Shares Dhamaka with post 11.'],
  ];

  /* ================= 11.3 profile mock ================= */
  const profileHead = () => {
    const W = 390;
    let s = R(0, 0, W, 540, '#fff');
    s += bd('9:41', 28, 30, 15, INK, { wt: 700 });
    for (let i = 0; i < 4; i++) s += R(296 + i * 6, 26 - i * 3, 4, 6 + i * 3, INK, { rx: 1 });
    s += R(326, 18, 26, 13, 'none', { sc: INK, sw: 1.6, rx: 4 }) + R(329, 21, 18, 7, INK, { rx: 2 }) + R(353, 22, 2.5, 5, INK);
    s += `<path d="M26,62 l-9,9 l9,9" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` + bd('gullypop', 40, 78, 20, INK, { wt: 800 });
    s += [348, 357, 366].map((x) => `<circle cx="${x}" cy="71" r="2.4" fill="${INK}"/>`).join('');
    s += `<circle cx="64" cy="148" r="47" fill="none" stroke="${C.pink}" stroke-width="3.5"/>` + put(clipC(100, 100, 100, avA()), 22, 106, 0.42);
    [['[0]', 'posts'], ['[0]', 'followers'], ['[0]', 'following']].forEach(([n, l], i) => (s += bd(n, 180 + i * 76, 144, 17, INK, { a: 'middle', wt: 800 }) + bd(l, 180 + i * 76, 164, 13, INK, { a: 'middle' })));
    const y = 224;
    s += bd('GULLY POP', 18, y, 15, INK, { wt: 800 }) + bd('Snack brand', 18, y + 19, 13, '#7A7480');
    ['Phool makhana. Full attitude.', '5 flavours · 1 gully gang · 0 boring', 'Pond se packet tak. Pop karo!'].forEach((l, i) => (s += bd(l, 18, y + 40 + i * 19, 14, INK)));
    s += bd('gullypop.in (proposed)', 18, y + 97, 14, C.purple, { wt: 700 });
    s += R(18, 340, 170, 34, INK, { rx: 9 }) + bd('Follow', 103, 362, 14, C.yellow, { a: 'middle', wt: 700 });
    s += R(196, 340, 140, 34, '#EFEDF0', { rx: 9 }) + bd('Message', 266, 362, 14, INK, { a: 'middle', wt: 700 });
    s += R(344, 340, 30, 34, '#EFEDF0', { rx: 9 }) + `<path d="M353,355 l6,6 l6,-6" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
    COVERS.forEach((cv, i) => (s += cover(i, 50 + i * 72, 428, 31) + bd(cv[4], 50 + i * 72, 477, 12, INK, { a: 'middle' })));
    s += `<path d="M0,534 H${W}" stroke="#E4E1E6" stroke-width="1"/><rect x="0" y="532" width="130" height="2" fill="${INK}"/>`;
    let gi = '';
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) gi += R(56 + i * 6.6, 500 + j * 6.6, 5, 5, INK, { rx: 1 });
    s += gi + R(184, 500, 20, 20, 'none', { sc: '#9A93A0', sw: 2, rx: 5 }) + `<path d="M191,505 l8,5 l-8,5Z" fill="#9A93A0"/>`;
    s += R(315, 500, 20, 20, 'none', { sc: '#9A93A0', sw: 2, rx: 5 }) + `<circle cx="325" cy="507" r="3.4" fill="#9A93A0"/><path d="M318,518 q7,-9 14,0" fill="#9A93A0"/>`;
    return GP.svg(W, 540, s, { label: 'Instagram profile header mock for @gullypop.in: pixel coin avatar, placeholder counts, bio and six highlight covers', style: 'border-radius:0' });
  };

  /* ================= 11.5 promotional posters (540 x 675) ================= */
  const PROMO = [
    ['Launch week offer', 'Burst carries the offer, Makku carries the hype; every number is a bracketed placeholder until confirmed.', () => {
      let s = R(0, 0, 540, 675, C.yellow) + GP.halftone(0, 380, 540, 240, 16, INK, { dir: 'up', max: 5, op: 0.14 });
      s += pill(30, 30, 228, 36, INK, 'NEW IN THE GULLY', C.yellow, 15) + sk('[DATE] - [DATE]', 510, 54, 14, INK, { a: 'end' });
      s += hd('LAUNCH WEEK.', 30, 172, 116, INK, { tl: 480 });
      s += GP.burst(300, 330, 152, 16, C.orange, { sc: INK, sw: 5, seed: 6, inner: 0.8 });
      s += sk('FLAT', 300, 280, 22, INK, { a: 'middle' }) + hd('[X]%', 300, 370, 110, C.white, { a: 'middle', sc: INK, sw: 7, ex: 6 }) + hd('OFF', 300, 424, 56, INK, { a: 'middle' });
      s += mas('makku', 112, 524, 1.0, { expr: 'hype' });
      s += pk('peri', 470, 546, 0.38, 9) + pk('classic', 394, 556, 0.38, -6);
      s += R(0, 616, 540, 59, INK) + sk('CODE: [CODE]  /  ON [PLATFORM]', 270, 642, 15, C.yellow, { a: 'middle' }) + sk('*[TERMS APPLY]', 270, 662, 11, C.cream, { a: 'middle' });
      return s;
    }],
    ['Now available at [Platform]', 'Packs spilling out of a kraft bag say “it’s here” before the words do. Platform name stays a placeholder.', () => {
      let s = R(0, 0, 540, 675, C.purple) + GP.halftone(300, 0, 240, 260, 12, C.white, { dir: 'radial', max: 3.4, op: 0.2 });
      s += sg('NOW', 30, 158, 140, C.yellow, { sc: INK, sw: 8, ex: 8 }) + vpin(474, 150, 0.8, C.orange);
      s += hd('AVAILABLE', 30, 262, 104, C.white, { tl: 480 });
      s += GP.sticker(40, 290, 330, 60, sg('AT [PLATFORM]', 205, 331, 28, INK, { a: 'middle', tl: 300 }), { fill: C.yellow, r: -3, rad: 12 }) + sk('LINK IN BIO', 512, 330, 14, C.cream, { a: 'end' });
      s += `<path d="M170,548 Q270,440 370,548" fill="none" stroke="${INK}" stroke-width="12"/><path d="M170,548 Q270,440 370,548" fill="none" stroke="#9A6A2E" stroke-width="5"/>`;
      s += pk('cream', 270, 478, 0.48, 0) + pk('peri', 186, 500, 0.48, -14) + pk('cheese', 354, 500, 0.48, 14);
      s += `<path d="M96,548 H444 L470,690 H70Z" fill="#D7A35A" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M96,548 H444 L448,570 H92Z" fill="#B9843E"/>`;
      s += sg('GULLY POP', 270, 618, 30, INK, { a: 'middle' }) + sk('ORDER KARO!', 270, 646, 14, INK, { a: 'middle' });
      return s;
    }],
    ['All-five combo', 'Five packs fanned under a spotlight: the whole gang in one box. Price stays bracketed.', () => {
      const [gd, gu] = grad('radial', [[0, '#fff', 0.26], [1, '#fff', 0]], 'cx=".5" cy=".66" r=".55"');
      let s = R(0, 0, 540, 675, INK) + gd + R(0, 0, 540, 675, gu);
      s += sk('THE GULLY GANG BOX', 270, 60, 16, C.yellow, { a: 'middle' }) + hd('ALL FIVE.', 270, 190, 150, C.yellow, { a: 'middle', tl: 460 });
      s += sk('5 FLAVOURS / 5 CHARACTERS / 1 BOX', 270, 230, 14, C.cream, { a: 'middle' });
      s += fx('soft', `<ellipse cx="270" cy="590" rx="250" ry="26" fill="#000" opacity=".6"/>`);
      [['classic', 88, 480, -16], ['mint', 452, 480, 16], ['peri', 178, 460, -8], ['cheese', 362, 460, 8], ['cream', 270, 448, 0]].forEach(([id, x, y, r]) => (s += pk(id, x, y, 0.42, r)));
      s += put(`<path d="M0,0 H124 L154,32 L124,64 H0Z" fill="${C.yellow}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><circle cx="126" cy="32" r="6" fill="${INK}"/>` + hd('[PRICE]', 62, 45, 38, INK, { a: 'middle' }), 30, 588, 1, -6);
      s += tg('combo!', 420, 640, 48, C.pink, { a: 'middle', r: -8 }) + sk('ON [PLATFORM] / *[TERMS]', 270, 664, 11, C.cream, { a: 'middle' });
      return s;
    }],
    ['Free sticker sheet with orders', 'The sheet itself is the hero: five faces and three words people actually want on a laptop.', () => {
      let s = R(0, 0, 540, 675, C.pink) + ht('white', 0, 0, 540, 675, 0.16);
      s += sg('FREE', 30, 170, 140, C.yellow, { sc: INK, sw: 8, ex: 9 });
      s += hd('STICKER SHEET', 30, 252, 78, C.white, { sc: INK, sw: 6, ex: 5, tl: 440 }) + sk('WITH EVERY ORDER*', 30, 292, 18, INK);
      const dc = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r + 7}" fill="#fff" stroke="#C9C2CC" stroke-width="1.5" stroke-dasharray="4 3"/>`;
      let sh = R(10, 12, 400, 300, 'rgba(0,0,0,.28)', { rx: 18 }) + R(0, 0, 400, 300, '#FBF8F2', { rx: 18, sc: INK, sw: 3 });
      [['makku', 70, 74], ['tadka', 180, 68], ['chillu', 300, 80], ['dhamaka', 92, 212], ['jugaad', 322, 214]].forEach(([id, x, y]) => (sh += dc(x, y, 44) + GP.mascotBadge(id, x, y, 44, { sw: 4 })));
      sh += R(150, 142, 150, 44, C.yellow, { rx: 22, sc: INK, sw: 3 }) + sg('POP KARO!', 225, 172, 19, INK, { a: 'middle' });
      sh += R(166, 210, 100, 52, INK, { rx: 12 }) + ds('गली पॉप', 216, 245, 24, C.yellow, { a: 'middle' });
      sh += `<circle cx="372" cy="146" r="24" fill="${C.gold}" stroke="${INK}" stroke-width="3"/>` + sg('OG', 372, 155, 20, INK, { a: 'middle' });
      sh += `<path d="M400,250 V282 Q400,300 382,300 H350 Z" fill="${C.pink}"/><path d="M350,300 L400,250 L362,262Z" fill="#E7E1EA" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
      s += at(sh, 400, 300, 276, 470, 1, 5);
      return s + sk('*[TERMS] / WHILE SHEETS LAST: [QTY]', 30, 652, 12, INK);
    }],
    ['Find us at [Campus / Store]', 'A gully map with one route and one pin. Jugaad knows the shortcut; address, date and time stay in brackets.', () => {
      let s = R(0, 0, 540, 675, C.green);
      s += hd('FIND US AT', 30, 116, 104, INK, { tl: 420 });
      s += GP.sticker(36, 140, 380, 58, sg('[CAMPUS / STORE]', 226, 180, 26, C.yellow, { a: 'middle', tl: 340 }), { fill: INK, r: -2, rad: 10 });
      let mp = R(30, 236, 480, 354, '#FFF8E8');
      const xs = [[30, 170], [170, 330], [330, 510]], ys = [[236, 350], [350, 500], [500, 590]], cols = [C.yellow, C.pink, C.orange, '#B9A3FF', C.lime, C.sky, C.orange, C.yellow, C.pink];
      ys.forEach(([y0, y1], j) => xs.forEach(([x0, x1], i) => {
        const a = x0 + (i ? 18 : 14), b = y0 + (j ? 18 : 14), w = x1 - (i < 2 ? 18 : 14) - a, h = y1 - (j < 2 ? 18 : 14) - b;
        mp += R(a, b, w, h, cols[j * 3 + i], { rx: 8, sc: INK, sw: 3 });
      }));
      const road = 'M170,236 V590 M330,236 V590 M30,350 H510 M30,500 H510';
      mp += `<path d="${road}" stroke="${INK}" stroke-width="30" fill="none"/><path d="${road}" stroke="#fff" stroke-width="22" fill="none"/><path d="${road}" stroke="${C.yellow}" stroke-width="3" stroke-dasharray="10 10" fill="none"/>`;
      mp += `<path d="M246,500 H330 V350 H436" fill="none" stroke="${C.pink}" stroke-width="8" stroke-dasharray="1 14" stroke-linecap="round"/>`;
      mp += `<circle cx="246" cy="500" r="13" fill="${C.purple}" stroke="#fff" stroke-width="4"/>` + sk('YOU', 246, 478, 13, INK, { a: 'middle' });
      mp += vpin(440, 348, 0.62, C.orange) + pill(378, 250, 128, 28, INK, 'STALL HERE', C.yellow, 13);
      s += clip(30, 236, 480, 354, mp, 18) + R(30, 236, 480, 354, 'none', { rx: 18, sc: INK, sw: 5 });
      s += mas('jugaad', 96, 582, 0.86, { expr: 'smooth' });
      s += GP.bubble(130, 392, 210, 50, ['SHORTCUT PATA HAI.'], { tail: 'bl', s: 20, shadow: true });
      return s + sk('[ADDRESS] / [DATE] / [TIME]', 514, 640, 14, INK, { a: 'end' });
    }],
    ['Giveaway', 'Three steps you can read in two seconds; prize, end date and terms stay as placeholders.', () => {
      let s = R(0, 0, 540, 675, C.orange) + GP.halftone(0, 0, 540, 320, 16, C.red, { dir: 'down', max: 6.5, op: 0.45 });
      s += sg('GIVE', 30, 148, 128, C.yellow, { sc: INK, sw: 8, ex: 8 }) + sg('AWAY!', 30, 270, 128, C.white, { sc: INK, sw: 8, ex: 8, tl: 452 });
      s += GP.burst(462, 98, 70, 14, C.cream, { sc: INK, sw: 4, seed: 9, inner: 0.74 }) + sk('WIN', 462, 86, 14, INK, { a: 'middle' }) + hd('[PRIZE]', 462, 118, 30, INK, { a: 'middle' });
      [['01', 'FOLLOW @GULLYPOP.IN'], ['02', 'LIKE THIS POST'], ['03', 'TAG 2 FRIENDS']].forEach(([n, t], i) => {
        const y = 320 + i * 82;
        s += card(30, y, 284, 64, INK, { d: 6, shc: C.red, rx: 6 }) + sk(n, 50, y + 41, 20, C.yellow) + hd(t, 96, y + 44, 30, C.cream, { tl: Math.min(200, t.length * 13) });
      });
      s += mas('chillu', 438, 478, 1.0, { expr: 'gg' });
      return s + sk('ENDS [DATE] / WINNER DM\'D / *[TERMS]', 30, 640, 13, INK);
    }],
  ];

  /* ================= 11.6 NEW FLAVOUR UNLOCKED (1:1, game UI) ================= */
  const UNLOCK = [
    ['classic', 'Achievement pop-up', 'A console-style toast lands over a soft-focus scene: Classic Salted unlocked as an achievement.', () => {
      let s = R(0, 0, 540, 540, C.yellow);
      s += fx('blur12', ipuff(70, 160, 70, 4, { outline: 0 }) + ipuff(480, 250, 86, 7, { outline: 0 }) + ipuff(300, 120, 40, 9, { outline: 0 }), 0.9);
      s += `<g opacity=".22">${GP.checker(0, 440, 540, 60, 20, INK, C.yellow)}</g>`;
      s += pk('classic', 366, 318, 0.62, 5) + mas('makku', 148, 352, 1.0, { expr: 'cool' });
      s += card(28, 30, 484, 92, INK, { rx: 46, d: 6, shc: C.orange });
      s += `<circle cx="76" cy="76" r="32" fill="${C.gold}" stroke="${C.yellow}" stroke-width="3"/>` + icon('crown', 76, 78, 40, { '#': INK, w: C.yellow });
      s += sk('ACHIEVEMENT UNLOCKED', 124, 66, 14, C.yellow) + sk('+500 XP', 492, 66, 13, C.green, { a: 'end' });
      s += hd('NEW FLAVOUR: CLASSIC SALTED', 124, 106, 34, C.white, { tl: 368 });
      return s + R(0, 500, 540, 40, INK) + sk('NO.01 / THE OG CRUNCH. / ROASTED MAKHANA', 270, 526, 13, C.yellow, { a: 'middle' });
    }],
    ['peri', 'Level card', 'A stage-intro card: level number, difficulty in chillies, and Tadka as the boss.', () => {
      let s = R(0, 0, 540, 540, C.red), st = '';
      for (let i = -6; i < 12; i++) st += `M${i * 70},540 L${i * 70 + 300},0 h34 L${i * 70 + 34},540Z`;
      s += `<path d="${st}" fill="${C.orange}" opacity=".55"/>`;
      s += GP.pix('LEVEL 02', 36, 36, 7, C.yellow, { sh: INK, shd: 5 }) + sk('NEW FLAVOUR UNLOCKED', 36, 118, 15, C.yellow);
      s += hd('PERI PERI', 36, 212, 120, C.white, { sc: INK, sw: 8, ex: 7, tl: 290 });
      s += sk('DIFFICULTY', 36, 254, 14, INK);
      for (let i = 0; i < 5; i++) s += icon('chili', 52 + i * 36, 280, 28, { '#': C.yellow, g: C.green, sh: INK });
      s += sk('HEAT ON. BORING OFF.', 36, 330, 15, C.white);
      s += mas('tadka', 412, 330, 1.25, { expr: 'rage' }) + pk('peri', 140, 444, 0.4, -8);
      return s + pill(326, 486, 182, 34, INK, 'BOSS: TADKA', C.yellow, 15);
    }],
    ['cream', 'Loot drop', 'A beam of light, a glowing ring, a pack hovering above it: the rare drop moment.', () => {
      const [g1, u1] = grad('linear', [[0, C.green, 0.85], [1, C.green, 0]], 'x1="0" y1="0" x2="0" y2="1"');
      let s = R(0, 0, 540, 540, '#08261A'), fl = '';
      for (let i = -6; i <= 6; i++) fl += `M270,372 L${270 + i * 96},540 `;
      [384, 402, 428, 466, 520].forEach((y) => (fl += `M0,${y} H540 `));
      s += `<path d="${fl}" stroke="${C.green}" stroke-width="1.5" opacity=".35" fill="none"/>`;
      s += g1 + `<path d="M226,0 H314 L404,476 H136Z" fill="${u1}" opacity=".5"/>` + fx('blur12', `<path d="M252,0 H288 L344,470 H196Z" fill="${C.green}" opacity=".45"/>`);
      s += `<ellipse cx="270" cy="474" rx="140" ry="26" fill="none" stroke="${C.green}" stroke-width="5" filter="url(#gp-glow)"/>`;
      s += GP.scatter(60, 150, 420, 320, 16, 5, (x, y, r) => GP.sparkle(r1(x), r1(y), r1(4 + r() * 8), r() > 0.5 ? C.green : '#fff'));
      s += pk('cream', 270, 318, 0.56, 0);
      s += pill(184, 26, 172, 32, C.green, 'RARE DROP!', INK, 15) + hd('CREAM & ONION', 270, 124, 68, C.white, { a: 'middle', sc: INK, sw: 6, tl: 380 });
      s += sk('NEW FLAVOUR UNLOCKED', 270, 152, 13, C.green, { a: 'middle' });
      s += mas('chillu', 86, 452, 0.72, { expr: 'gg' });
      s += card(394, 336, 126, 92, INK, { sc: C.green, sw: 3, d: 0, rx: 6 }) + sk('NO.03', 408, 360, 12, C.green) + sk('VIBE: COOL', 408, 384, 12, C.cream) + sk('TYPE: MAKHANA', 408, 408, 10, C.cream);
      s += `<circle cx="196" cy="512" r="13" fill="${C.green}"/>` + sk('A', 196, 517, 13, INK, { a: 'middle' }) + sk('HOLD TO GRAB', 218, 518, 15, C.cream);
      return s;
    }],
    ['cheese', 'Unlock screen', 'Progress bar full, padlock open, confetti up: Cheese Blast unlocks at 100%.', () => {
      let s = R(0, 0, 540, 540, C.purple) + rays(270, 310, 18, 600, C.gold, 0.22);
      s += GP.scatter(20, 120, 500, 380, 30, 77, (x, y, r) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(6 + r() * 8)}" height="${r1(4 + r() * 5)}" fill="${[C.gold, C.pink, '#fff', C.yellow][Math.floor(r() * 4)]}" transform="rotate(${Math.round(r() * 90)} ${r1(x)} ${r1(y)})"/>`);
      s += sk('NEW FLAVOUR UNLOCKED', 270, 50, 16, C.gold, { a: 'middle' });
      s += R(60, 68, 372, 30, INK, { sc: C.gold, sw: 3 }) + segs(66, 74, 10, C.gold, C.gold, 33.4, 18, 2.4) + sk('100%', 446, 90, 16, C.white);
      s += padlock(400, 150, 1, 14);
      s += pk('cheese', 250, 304, 0.56, -4) + mas('dhamaka', 432, 424, 0.82, { expr: 'hype' });
      return s + hd('CHEESE BLAST', 30, 514, 66, C.gold, { sc: INK, sw: 6, ex: 5, tl: 296 });
    }],
    ['mint', 'Inventory: item acquired', 'An inventory screen with Mint Masala as the new item, rarity and flavour stats included.', () => {
      let s = R(0, 0, 540, 540, C.bottle) + ht('white', 0, 0, 540, 540, 0.06);
      s += R(0, 0, 540, 62, INK) + sk('INVENTORY', 28, 40, 18, C.lime) + sk('ITEM ACQUIRED!', 512, 40, 16, C.white, { a: 'end' });
      const items = [['coin', { '#': C.gold }], ['chili', { '#': C.red }], ['heart', { '#': C.pink }], ['star', { '#': C.yellow }], ['bolt', { '#': C.yellow }], ['cheese', { '#': C.gold }], ['leaf', { '#': C.lime, g: C.bottle }], ['note', { '#': C.cream }], ['sparkle', { '#': C.green }], ['fish', { '#': C.sky }], ['eye', {}], ['controller', { '#': C.cream, o: INK }]];
      items.forEach(([n, col], k) => {
        const x = 28 + (k % 3) * 72, y = 86 + Math.floor(k / 3) * 72, on = k === 6;
        s += R(x, y, 62, 62, on ? C.lime : '#073520', { sc: on ? INK : C.lime, sw: on ? 4 : 2, rx: 6 }) + icon(n, x + 31, y + 33, n === 'controller' ? 44 : 34, on ? { '#': C.bottle, g: C.lime } : col);
        if (on) s += R(x + 30, y - 8, 40, 18, C.pink, { rx: 4, sc: INK, sw: 2 }) + sk('NEW', x + 50, y + 5, 10, C.white, { a: 'middle' });
      });
      s += card(256, 86, 258, 420, '#073520', { sc: C.lime, sw: 3, d: 0, rx: 8 }) + pk('mint', 385, 204, 0.4, 0);
      s += hd('MINT MASALA', 385, 340, 52, C.lime, { a: 'middle', tl: 220 }) + sk('NO.05 / RARITY: EPIC', 385, 368, 12, C.white, { a: 'middle' });
      [['TANG', 9], ['MINT', 8], ['MASALA', 9]].forEach(([k, v], i) => (s += sk(k, 274, 404 + i * 24, 12, C.cream) + segs(360, 393 + i * 24, v, C.lime, 'rgba(255,255,255,.15)', 10, 11, 2)));
      s += sk('DESI WITH A TWIST.', 385, 490, 13, C.lime, { a: 'middle' });
      return s + mas('jugaad', 130, 470, 0.62, { expr: 'smooth' });
    }],
  ];

  /* ================= 11.7 character trading cards (540 x 675) ================= */
  const CARD = {
    makku: { st: [9, 3, 8, 6, 5], ex: 'cool', nc: C.yellow, sig: ['POP YELLOW', C.yellow], bar: INK },
    tadka: { st: [8, 10, 1, 8, 4], ex: 'spicy', nc: C.orange, sig: ['ELECTRIC ORANGE', C.orange], bar: C.orange },
    chillu: { st: [6, 2, 10, 3, 6], ex: 'chill', nc: C.green, sig: ['NEON GREEN', C.green], bar: '#1FB45E' },
    dhamaka: { st: [7, 5, 2, 10, 4], ex: 'hype', nc: C.gold, sig: ['DEEP PURPLE', C.purple], bar: C.purple },
    jugaad: { st: [7, 6, 7, 5, 10], ex: 'smooth', nc: C.lime, sig: ['BOTTLE GREEN', C.bottle], bar: C.bottle },
  };
  const motif = (id, x, y, w, h) => {
    const cx = x + w / 2;
    if (id === 'makku') return rays(cx, y + h, 18, 420, '#fff', 0.45) + ht('ink', x, y, w, h, 0.12);
    if (id === 'tadka') return GP.halftone(x, y, w, h, 16, C.red, { dir: 'up', max: 6.5, op: 0.6 }) + GP.burst(cx, y + h + 30, 200, 16, C.red, { seed: 3 }) + GP.burst(cx, y + h + 40, 150, 14, C.yellow, { seed: 5 });
    if (id === 'chillu') return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#gp-grid)"/>` + GP.sparkle(x + 60, y + 70, 16, '#fff') + GP.sparkle(x + w - 60, y + 110, 11, '#fff') + `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#gp-scan)"/>`;
    if (id === 'dhamaka') return GP.scatter(x, y, w, h, 12, 44, (sx, sy, r) => GP.star(r1(sx), r1(sy), r1(8 + r() * 12), C.gold, { rot: r() })) + ht('white', x, y, w, h, 0.12);
    return GP.scatter(x, y, w, h, 9, 52, (sx, sy, r) => icon('leaf', r1(sx), r1(sy), 30, { '#': C.lime, g: '#2FCB5F' })) + ht('white', x, y, w, h, 0.08);
  };
  const pcard = (id, i) => {
    const m = GP.M[id], fl = GP.flavour(id), k = CARD[id];
    const [fd, fu] = grad('linear', [[0, '#fff', 0], [0.45, '#fff', 0], [0.5, '#fff', 0.35], [0.55, '#fff', 0], [1, '#fff', 0]], 'x1="0" y1="0" x2="1" y2="1"');
    let s = R(0, 0, 540, 675, fl.bg) + ht(fl.id === 'cheese' || fl.id === 'mint' ? 'white' : 'ink', 0, 0, 540, 675, 0.14) + fd + R(0, 0, 540, 675, fu);
    s += card(26, 26, 488, 623, C.cream, { rx: 20, sw: 5, d: 8 });
    s += `<path d="M26,46 Q26,26 46,26 H494 Q514,26 514,46 V86 H26Z" fill="${INK}"/>`;
    s += sk(`PLAYER 0${i + 1}`, 48, 64, 16, k.nc) + R(396, 46, 22, 22, k.sig[1], { sc: C.cream, sw: 2 }) + sk(k.sig[1].toUpperCase(), 494, 63, 13, C.cream, { a: 'end' });
    s += clip(44, 100, 452, 272, R(44, 100, 452, 272, fl.bg) + motif(id, 44, 100, 452, 272)) + R(44, 100, 452, 272, 'none', { sc: INK, sw: 4 });
    s += clip(44, 30, 452, 342, mas(id, 270, 250, 1.18, { expr: k.ex }));
    s += `<path d="M44,372 H496" stroke="${INK}" stroke-width="4"/>`;
    s += card(56, 346, 290, 62, INK, { d: 5, shc: k.nc, rx: 8 }) + sg(m.name, 74, 394, 40, k.nc);
    s += R(360, 358, 136, 38, fl.bg, { rx: 19, sc: INK, sw: 3 }) + sk(`NO.${fl.no}`, 428, 383, 15, fl.fg, { a: 'middle' });
    s += hd(`${m.role.toUpperCase()} / ${fl.name.toUpperCase()}`, 44, 446, 28, INK);
    s += hd(`“${m.line}”`, 44, 488, 30, INK, { w: 70 }) + bd(m.lineEn, 44, 512, 15, '#5E5563', { ital: true });
    s += `<path d="M44,530 H496" stroke="${INK}" stroke-width="2" stroke-dasharray="5 4"/>`;
    ['CRUNCH', 'SPICE', 'CHILL', 'HYPE', 'JUGAAD'].forEach((lab, j) => (s += sk(lab, 44, 552 + j * 19, 13, INK) + segs(118, 541 + j * 19, k.st[j], k.bar, 'rgba(21,17,26,.12)', 14, 12, 3)));
    s += sk('GEAR', 316, 552, 13, INK);
    m.gear.slice(0, 4).forEach((g, j) => (s += sk('+', 316, 571 + j * 18, 12, INK) + bd(g, 332, 571 + j * 18, 14, INK, { w: 80 })));
    return s;
  };
  const cardBack = () => {
    let s = R(0, 0, 540, 675, INK) + R(26, 26, 488, 623, C.yellow, { rx: 20 }) + clip(26, 26, 488, 623, GP.checker(26, 26, 488, 623, 32, INK, C.yellow), 20);
    s += R(66, 70, 408, 535, C.yellow, { rx: 14 }) + clip(66, 70, 408, 535, rays(270, 300, 16, 420, '#fff', 0.35), 14) + R(66, 70, 408, 535, 'none', { rx: 14, sc: INK, sw: 5 });
    s += GP.logoAt('primary', 100, 150, 340);
    s += sk('PLAYER SELECT SERIES', 270, 432, 18, INK, { a: 'middle' }) + sk('COLLECT ALL 5', 270, 462, 15, INK, { a: 'middle' });
    GP.F.forEach((f, j) => (s += `<circle cx="${130 + j * 70}" cy="524" r="24" fill="${f.bg}" stroke="${INK}" stroke-width="4"/>` + sk(f.no, 130 + j * 70, 530, 14, f.fg, { a: 'middle' })));
    return s + sk('@GULLYPOP.IN', 270, 582, 13, INK, { a: 'middle' });
  };

  /* ================= 11.8 brand story posters ================= */
  const lane = () => {
    const VX = 270, VY = 500;
    const wall = (side) => {
      let s = '';
      const xs = [0, 80, 160, 220], cols = side < 0 ? [C.yellow, C.pink, C.orange] : [C.purple, C.green, C.yellow];
      const top = (x) => 430 + (x / 220) * (VY - 14 - 430), bot = (x) => 675 - (x / 220) * (675 - 576);
      const X = (x) => (side < 0 ? x : 540 - x);
      for (let i = 0; i < 3; i++) {
        const a = xs[i], b = xs[i + 1];
        s += `<path d="M${X(a)},${r1(top(a))} L${X(b)},${r1(top(b))} L${X(b)},${r1(bot(b))} L${X(a)},${r1(bot(a))}Z" fill="${cols[i]}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
        const m = (a + b) / 2, w = (b - a) * 0.5, t = top(m), bb = bot(m), hh = bb - t;
        s += `<path d="M${X(m - w / 2)},${r1(t + hh * 0.18)} L${X(m + w / 2)},${r1(t + hh * 0.2)} L${X(m + w / 2)},${r1(t + hh * 0.38)} L${X(m - w / 2)},${r1(t + hh * 0.38)}Z" fill="${INK}" opacity=".75"/>`;
        s += `<path d="M${X(a + 4)},${r1(bot(a) - (bot(a) - top(a)) * 0.34)} L${X(b - 4)},${r1(bot(b) - (bot(b) - top(b)) * 0.34)} L${X(b - 4)},${r1(bot(b) - 4)} L${X(a + 4)},${r1(bot(a) - 4)}Z" fill="#fff" opacity=".5"/>`;
      }
      return s;
    };
    let s = `<path d="M0,675 L220,576 L320,576 L540,675Z" fill="#D9CBB0"/><rect x="220" y="486" width="100" height="90" fill="${C.sky}"/>`;
    s += `<circle cx="270" cy="532" r="20" fill="${C.yellow}"/>` + wall(-1) + wall(1);
    s += `<path d="M0,452 Q135,500 270,470 Q405,500 540,452" fill="none" stroke="${INK}" stroke-width="2"/>`;
    for (let i = 0; i < 12; i++) {
      const x = 22 + i * 44, y = i < 6 ? 452 + (x / 270) * 30 : 482 - ((x - 270) / 270) * 30;
      s += `<path d="M${r1(x - 9)},${r1(y - 2)} L${r1(x + 9)},${r1(y - 2)} L${r1(x)},${r1(y + 16)}Z" fill="${[C.pink, C.yellow, C.green, C.orange][i % 4]}" stroke="${INK}" stroke-width="1.6"/>`;
    }
    s += R(30, 520, 120, 34, INK, { rx: 3 }) + sg('GULLY POP', 90, 543, 14, C.yellow, { a: 'middle' });
    return s + mas('makku', 270, 610, 0.36, { expr: 'cool' });
  };
  const STORY = [
    ['What “gully” means to us', 'A dictionary entry for our own word, over a lane drawn in one-point perspective.', () => {
      let s = R(0, 0, 540, 675, C.cream);
      s += sk('WHAT ‘GULLY’ MEANS TO US', 36, 52, 15, INK);
      s += hd('gul·ly', 34, 170, 150, INK, { w: 70 }) + bd('/gul-ee/', 362, 136, 20, INK, { wt: 700 }) + bd('noun, Hinglish', 362, 162, 18, '#5E5563', { ital: true });
      const defs = ['The lane outside your house, where everyone knows everyone.', 'Where cricket, chai and every new trend get started.', 'Us. A makhana brand that talks like the street it grew up on.'];
      let y = 236;
      defs.forEach((d, i) => {
        s += sk(`0${i + 1}`, 36, y, 16, C.orange);
        GP.wrap(d, 42).forEach((l, j) => (s += bd(l, 80, y + j * 25, 20, INK, { wt: i === 2 ? 700 : 500 })));
        y += GP.wrap(d, 42).length * 25 + 14;
      });
      return s + lane();
    }],
    ['Why makhana? Born in a pond.', 'The pond, the pop and the crunch, drawn with hand-painted folk-art fish and lotus. No health talk.', () => {
      let s = R(0, 0, 540, 675, C.forest), z = '';
      for (let x = 34; x < 500; x += 14) z += `M${x},34 l7,8 l7,-8 M${x},641 l7,-8 l7,8 `;
      s += R(20, 20, 500, 635, 'none', { sc: C.cream, sw: 2 }) + R(30, 30, 480, 615, 'none', { sc: C.cream, sw: 1 }) + `<path d="${z}" fill="none" stroke="${C.yellow}" stroke-width="1.6"/>`;
      s += sk('WHY MAKHANA?', 270, 80, 14, C.yellow, { a: 'middle' });
      s += hd('BORN IN', 270, 160, 84, C.cream, { a: 'middle', tl: 300 }) + hd('A POND.', 270, 240, 84, C.yellow, { a: 'middle', tl: 300 });
      let pond = R(40, 352, 460, 110, '#163A29') + `<path d="M40,352 Q140,342 270,352 T500,352" stroke="${C.cream}" stroke-width="2" fill="none" opacity=".6"/>`;
      pond += GP.makhanaLeaf(140, 392, 82, '#2F6B47') + GP.makhanaLeaf(400, 412, 66, '#2F6B47') + folkFish(110, 440, 0.8, -6, C.cream, C.forest) + folkFish(440, 446, 0.7, 186, C.cream, C.forest);
      s += pond + folkLotus(270, 344, 1.05, C.cream, '#D9668F');
      [[110, 300, 20], [168, 280, 16], [370, 282, 16], [430, 302, 20]].forEach(([x, y, r], i) => (s += GP.puff(x, y, r, { outline: 2.5, seed: 70 + i })));
      GP.wrap('Makhana grows in ponds, under giant lily pads. The seeds are gathered from the pond bed, sun-dried, then roasted till they pop into the crunch you know. Same seed. Way more attitude.', 50)
        .forEach((l, i) => (s += bd(l, 60, 500 + i * 24, 17, C.cream)));
      return s + sk('FROM THE GULLY. TO THE WORLD.', 270, 624, 13, C.yellow, { a: 'middle' });
    }],
    ['Loud on purpose', 'The manifesto: five lines, one giant word, signed off with the logo.', () => {
      let s = R(0, 0, 540, 675, INK) + ht('white', 0, 0, 540, 675, 0.06);
      s += hd('LOUD', 28, 204, 236, C.yellow, { tl: 484 }) + tg('on purpose.', 330, 266, 66, C.pink, { a: 'middle', r: -6, sc: INK, sw: 6 });
      const L = [['We don’t do beige snacks.', C.cream], ['We don’t whisper.', C.cream], ['We don’t do “just one”.', C.cream], ['We do flavour that talks back.', C.yellow], ['We do gully energy, worldwide.', C.yellow]];
      L.forEach(([l, c], i) => (s += sk(`0${i + 1}`, 30, 330 + i * 46, 14, C.pink) + hd(l, 72, 334 + i * 46, 36, c, { w: 70 })));
      s += `<path d="M30,560 H510" stroke="${C.cream}" stroke-width="2" opacity=".4"/>`;
      s += hd('POP DIFFERENT.', 30, 616, 54, C.yellow, { tl: 300 }) + GP.logoAt('compact', 336, 584, 176);
      return s;
    }],
  ];

  /* ================= 11.9 memes (1:1) ================= */
  const MEMES = [
    ['“Just one makhana”', 'Expectation vs reality, built from our own puffs and Makku. No borrowed meme template.', () => {
      let s = R(0, 0, 540, 540, '#fff');
      s += R(0, 0, 540, 84, INK) + hd('ME: “BAS EK MAKHANA.”', 270, 62, 50, C.yellow, { a: 'middle', tl: 460 });
      s += R(0, 84, 270, 456, C.cream) + R(270, 84, 270, 456, C.orange) + ht('ink', 270, 84, 270, 456, 0.12);
      s += pill(16, 100, 150, 30, INK, 'EXPECTATION', C.yellow, 13) + pill(286, 100, 112, 30, INK, 'REALITY', C.yellow, 13);
      s += `<ellipse cx="135" cy="368" rx="98" ry="26" fill="#fff" stroke="${INK}" stroke-width="4"/><ellipse cx="135" cy="364" rx="70" ry="15" fill="none" stroke="${INK}" stroke-width="2" opacity=".3"/>`;
      s += ipuff(135, 334, 34, 81) + GP.sparkle(82, 262, 12, C.yellow, { sc: INK, sw: 2.5 }) + GP.sparkle(196, 286, 9, C.pink, { sc: INK, sw: 2 });
      s += hd('SIRF EK. PROMISE.', 135, 470, 36, INK, { a: 'middle', tl: 220 });
      s += hd('*EMPTY PACK NOISES*', 405, 178, 30, INK, { a: 'middle', tl: 236 });
      s += mas('makku', 405, 404, 0.8, { expr: 'shook' });
      s += GP.puffs(46, 270, 430, 270, 120, 7, { rmin: 14, rmax: 26, outline: 2.5, roast: true });
      return s + R(268, 84, 4, 456, INK);
    }],
    ['Types of people opening a pack', 'A four-up character study: everyone tags the friend who does it.', () => {
      let s = R(0, 0, 540, 540, C.yellow);
      s += hd('TYPES OF PEOPLE OPENING A PACK', 270, 56, 44, INK, { a: 'middle', tl: 496 });
      const cells = [['tadka', 'rage', 'THE RIPPER', 'Puffs on the ceiling.', C.orange, INK], ['jugaad', 'smooth', 'THE SCISSORS GUY', 'Has scissors. Always.', C.lime, INK],
        ['dhamaka', 'hype', 'THE ANNOUNCER', '“GUYS. I OPENED IT.”', C.purple, C.white], ['chillu', 'afk', 'THE 2AM GHOST', 'Zero crinkle.', C.green, INK]];
      cells.forEach(([id, ex, t, sub, bg, fg], i) => {
        const x = 20 + (i % 2) * 256, y = 80 + Math.floor(i / 2) * 226;
        s += card(x, y, 240, 208, bg, { d: 5, rx: 6 });
        s += clip(x, y, 240, 208, (id === 'tadka' ? GP.puffs(6, x + 100, y + 60, 120, 120, 9, { rmin: 8, rmax: 13, outline: 2 }) : '') + mas(id, x + 172, y + 146, 0.6, { expr: ex }), 6);
        s += hd(t, x + 14, y + 36, 27, fg, { tl: Math.min(212, t.length * 11.6) }) + bd(sub, x + 14, y + 58, 14, fg, { wt: 700 });
      });
      return s;
    }],
    ['Makhana has entered the chat','A group chat with the gang; the system message is the punchline. Generic chat UI, no app branding.', () => {
      let s = R(0, 0, 540, 540, '#EEE8DC');
      s += R(0, 0, 540, 70, '#fff') + `<path d="M0,70 H540" stroke="#DDD6CA"/><circle cx="44" cy="35" r="21" fill="${C.yellow}" stroke="${INK}" stroke-width="3"/>` + icon('smiley', 44, 35, 26, { '#': C.yellow });
      s += bd('SNACK GANG', 78, 32, 18, INK, { wt: 800 }) + bd('Makku, Tadka, Chillu, Dhamaka, Jugaad', 78, 53, 13, '#7A7480');
      const msg = (id, txt, y) => {
        const w = Math.round(txt.length * 8.4 + 32), m = GP.M[id];
        return GP.mascotBadge(id, 40, y + 22, 19, { sw: 3 }) + R(70, y, w, 46, '#fff', { rx: 14 }) + bd(m.name, 84, y + 17, 11, { makku: '#9A8400', tadka: C.red, chillu: '#139A4C', dhamaka: C.purple, jugaad: C.bottle }[id], { wt: 800 }) + bd(txt, 84, y + 36, 16, INK, { wt: 600 });
      };
      s += msg('chillu', 'kya kha rahe ho sab?', 88);
      s += at(R(0, 0, 470, 62, INK, { rx: 31 }) + sk('MAKHANA HAS ENTERED THE CHAT', 235, 39, 19, C.yellow, { a: 'middle' }), 470, 62, 270, 184, 1, -3);
      s += msg('makku', 'Makhana. Seedha pond se.', 232) + msg('tadka', 'Peri peri. Obviously.', 290) + msg('dhamaka', 'VOLUME BADHAO!!!', 348) + msg('jugaad', 'Ek packet mere liye bhi rakhna.', 406);
      return s + R(16, 482, 508, 40, '#fff', { rx: 20 }) + bd('Pop karo...', 38, 508, 15, '#9A93A0') + `<circle cx="500" cy="502" r="14" fill="${INK}"/><path d="M494,502 h12 M501,497 l5,5 l-5,5" stroke="${C.yellow}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
    }],
  ];

  /* ================= 11.10 product photography (vector studio) ================= */
  const PHOTO = [
    ['Classic on a cream sweep', 'Soft top light, contact shadow, macro-textured puffs floating at three depths. Quiet type lets the pack sell.', () => {
      const [d1, u1] = grad('linear', [[0, '#FFF9EE'], [0.62, '#F7E8CB'], [1, '#E8D0A2']], 'x1="0" y1="0" x2="0" y2="1"');
      const [d2, u2] = grad('radial', [[0, '#fff', 0.9], [1, '#fff', 0]], 'cx=".5" cy=".42" r=".5"');
      let s = d1 + d2 + R(0, 0, 540, 675, u1) + R(0, 0, 540, 675, u2);
      s += fx('blur2', GP.puff(90, 270, 24, { seed: 31, roast: true }) + GP.puff(456, 236, 18, { seed: 33, roast: true }), 0.8);
      s += fx('blur12', `<ellipse cx="276" cy="572" rx="156" ry="20" fill="#7A5A2A" opacity=".45"/>`) + fx('blur2', `<ellipse cx="270" cy="566" rx="122" ry="8" fill="#5A3E18" opacity=".5"/>`);
      s += fx('blur2', `<ellipse cx="444" cy="588" rx="34" ry="5" fill="#7A5A2A" opacity=".3"/><ellipse cx="104" cy="592" rx="30" ry="5" fill="#7A5A2A" opacity=".3"/>`);
      s += pk('classic', 270, 362, 0.9, 0, { shadow: false });
      s += mpuff(444, 330, 46, 41) + mpuff(100, 440, 40, 43) + mpuff(474, 470, 30, 45) + mpuff(84, 230, 28, 47);
      s += mpuff(176, 566, 24, 49, { shadow: true }) + mpuff(374, 572, 28, 51, { shadow: true }) + mpuff(418, 586, 17, 53, { shadow: true });
      s += fx('blur12', GP.puff(36, 652, 92, { seed: 55, roast: true }) + GP.puff(530, 676, 74, { seed: 57, roast: true }));
      s += GP.logoAt('compact', 40, 30, 150) + hd('THE OG CRUNCH.', 40, 120, 58, INK) + sk('NO.01 CLASSIC SALTED', 40, 146, 13, INK);
      s += sk('ROASTED MAKHANA', 270, 642, 13, INK, { a: 'middle' });
      return s + `<rect width="540" height="675" filter="url(#gp-grain)" opacity=".16"/>`;
    }],
    ['Peri peri: rim light and embers', 'Hard orange rim light from behind, embers and seasoning in the air, dusted puffs falling through frame.', () => {
      const [d1, u1] = grad('radial', [[0, '#5A1508'], [0.55, '#240805'], [1, '#0B0302']], 'cx=".5" cy=".58" r=".75"');
      const [d2, u2] = grad('linear', [[0, C.orange, 0], [0.7, C.orange, 0], [1, '#FF8A2A', 0.55]], 'x1="0" y1="0" x2="1" y2="0"');
      let s = d1 + d2 + R(0, 0, 540, 675, u1);
      s += fx('blur12', `<ellipse cx="270" cy="380" rx="190" ry="250" fill="${C.orange}" opacity=".5"/>`);
      s += at(fx('blur12', `<path d="${GP.POUCH_D}" fill="#FF7A1F" transform="translate(-12 -10) scale(1.075)"/>`), 320, 456, 270, 380, 0.9);
      s += fx('blur12', `<ellipse cx="270" cy="588" rx="150" ry="16" fill="#000" opacity=".8"/>`);
      s += pk('peri', 270, 380, 0.9, 0, { shadow: false });
      s += at(`<g clip-path="url(#gp-pouch-clip)"><rect width="320" height="456" fill="${u2}"/></g>` + fx('blur2', `<path d="M310,60 Q320,240 314,404" stroke="#FFC27A" stroke-width="6" fill="none"/><path d="M10,60 Q2,240 6,404" stroke="#FF8A3A" stroke-width="4" fill="none" opacity=".7"/>`), 320, 456, 270, 380, 0.9);
      s += fx('blur2', GP.scatter(40, 120, 460, 520, 70, 21, (x, y, r) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(0.8 + r() * 1.6)}" fill="#D2321C"/>`), 0.8);
      s += fx('glow', GP.scatter(20, 60, 500, 600, 26, 12, (x, y, r) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(1.5 + r() * 3.5)}" fill="${r() > 0.5 ? '#FFB23A' : '#FF5A1F'}"/>`));
      s += mpuff(92, 330, 38, 61, { dust: '#C7231A' }) + mpuff(462, 268, 44, 63, { dust: '#C7231A' }) + mpuff(470, 520, 30, 65, { dust: '#C7231A' });
      s += fx('blur12', GP.puff(60, 640, 80, { seed: 67, roast: true, dust: '#C7231A' }));
      s += hd('HEAT ON.', 36, 96, 74, C.white) + hd('BORING OFF.', 36, 164, 74, C.orange);
      return s + sk('NO.02 PERI PERI / ROASTED MAKHANA', 504, 648, 12, C.cream, { a: 'end' }) + `<rect width="540" height="675" filter="url(#gp-grain)" opacity=".22"/>`;
    }],
    ['All five, top-down flat lay', 'Overhead set-up: packs laid flat with soft drop shadows, bowls of puffs and loose seasoning props.', () => {
      let s = R(0, 0, 540, 675, '#F4E6CF') + at(R(0, 0, 420, 520, C.yellow), 420, 520, 300, 330, 1, 12);
      const flat = (id, x, y, r) => `<g filter="url(#gp-shadow)">${pk(id, x, y, 0.44, r, { shadow: false })}</g>`;
      s += flat('cheese', 404, 300, 14) + flat('classic', 140, 176, -12) + flat('peri', 392, 128, 9) + flat('cream', 130, 440, 7) + flat('mint', 274, 346, -4);
      const bowl = (cx, cy, r, seed, dust) => `<g filter="url(#gp-shadow)"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff"/></g><circle cx="${cx}" cy="${cy}" r="${r - 8}" fill="#EFE7DA"/>` +
        fx('macro', GP.puffs(14, cx - r * 0.62, cy - r * 0.62, r * 1.24, r * 1.24, seed, { rmin: r * 0.2, rmax: r * 0.3, roast: true, dust }));
      s += bowl(320, 584, 70, 5, null) + bowl(470, 520, 50, 6, '#C7231A');
      s += `<g filter="url(#gp-shadow)"><path d="M60,600 q30,-40 70,-30 q-10,20 -70,30Z" fill="${C.red}"/><ellipse cx="490" cy="400" rx="16" ry="8" fill="#3DCC5A" transform="rotate(-30 490 400)"/><ellipse cx="504" cy="418" rx="14" ry="7" fill="#2FB24C" transform="rotate(20 504 418)"/><rect x="40" y="304" width="22" height="22" rx="3" fill="${C.gold}" transform="rotate(14 51 315)"/></g>`;
      [[40, 640, 16], [230, 470, 14], [210, 92, 18], [496, 210, 15], [20, 360, 13]].forEach(([x, y, r], i) => (s += mpuff(x, y, r, 90 + i, { shadow: true })));
      s += at(R(0, 0, 196, 40, '#fff', { sc: INK, sw: 2 }) + sk('THE FULL SPREAD.', 98, 26, 14, INK, { a: 'middle' }), 196, 40, 130, 640, 1, -4);
      return s + `<rect width="540" height="675" filter="url(#gp-grain)" opacity=".14"/>`;
    }],
  ];

  /* ================= section assembly ================= */
  const fig = (art, title, cap, o = {}) => `<figure class="art"${o.st ? ` style="${o.st}"` : ''}><div class="frame${o.fr ? ' ' + o.fr : ''}"${o.fst ? ` style="${o.fst}"` : ''}>${art}</div><figcaption><b>${title}</b>${cap}</figcaption></figure>`;
  const sub = (k, title, lede) => `<h3 class="sub"><span class="k">${k}</span>${title}</h3>${lede ? `<p class="lede">${lede}</p>` : ''}`;
  const block = (inner) => `<div class="block">${inner}</div>`;

  GP.sections.instagram = function (el) {
    const out = [defsSVG()];

    /* 11.1 */
    const avFig = (fn, name, title, cap) => {
      const sizes = [110, 64, 40].map((z) => `<div style="display:grid;gap:6px;justify-items:center"><div style="width:${z}px">${avatar(fn, `${name} at ${z}px`)}</div><span class="label">${z}px</span></div>`).join('');
      const feed = `<div style="display:flex;align-items:center;gap:10px;border-top:1px solid var(--line);padding-top:12px;margin-top:16px"><div style="width:40px;flex:none">${avatar(fn, `${name} in a feed header`)}</div><div style="font-size:14px;line-height:1.25"><b>gullypop</b><br><span class="muted" style="font-size:12px">Pop karo!</span></div></div>`;
      const art = `<div style="padding:20px"><div style="display:flex;gap:22px;align-items:flex-end;flex-wrap:wrap"><div style="width:min(220px,100%)">${upload(fn, `${name}: square upload with the circle crop marked`)}</div><div style="display:flex;gap:16px;align-items:flex-end;flex-wrap:wrap">${sizes}</div></div>${feed}</div>`;
      return fig(art, title, cap);
    };
    out.push(block(sub('11.1', 'Profile picture', 'The avatar has to survive at 40px beside a comment. Two candidates, each shown as the square you upload, the circle Instagram crops, and the sizes people actually see.') +
      `<div class="grid g2">${avFig(avA, 'Pixel coin monogram on POP YELLOW', 'Option A: pixel coin', 'The GP coin on flat POP YELLOW. Two letters, one shape, one colour: still a coin at 40px.')}${avFig(avB, 'Makku badge', 'Option B: Makku badge', 'The roundel with Makku and ring text. Full of character up close; the ring text and face detail blur below 64px.')}</div>` +
      `<div class="callout"><span class="label">Recommended</span><p><b>Option A, the pixel coin.</b> The avatar mostly appears at 32–40px in feeds, comments and DMs, where a bold two-letter mark and a solid yellow disc carry further than a face plus ring text. It also matches the yellow tiles in the grid, so the profile reads as one system. Keep the Makku badge for stickers, story frames, merch and anywhere it gets room to be seen.</p></div>`));

    /* 11.2 */
    const covers = COVERS.map((cv, i) => fig(GP.svg(200, 200, cover(i, 100, 100, 96), { label: `Highlight cover: ${cv[0]}` }), cv[4], cv[5], { fr: 'bare' })).join('');
    let row = R(0, 0, 640, 250, '#fff') + bd('GULLY POP', 24, 36, 16, INK, { wt: 800 }) + bd('Phool makhana. Full attitude.', 24, 58, 15, INK) + bd('Pond se packet tak. Pop karo!', 24, 78, 15, INK);
    COVERS.forEach((cv, i) => (row += `<circle cx="${70 + i * 100}" cy="160" r="45" fill="none" stroke="#DCD8DE" stroke-width="2"/>` + cover(i, 70 + i * 100, 160, 41) + bd(cv[4], 70 + i * 100, 228, 14, INK, { a: 'middle' })));
    out.push(block(sub('11.2', 'Highlight covers', 'Six covers, one recipe: ink disc, dashed ring in the topic’s colour, a pixel icon and a Silkscreen label. Under the bio they read like a row of game items.') +
      `<div class="grid g6">${covers}</div>` + fig(GP.svg(640, 250, row, { label: 'Six highlight covers in a row under the bio, with titles below' }), 'In place under the bio', 'Ink discs make a calm band between the loud avatar and the loud grid; only the ring colour and icon change.', { st: 'max-width:760px' })));

    /* 11.3 */
    const tiles = POSTS.map(([k, name], i) => GP.svg(540, 540, P[k](), { label: `Post ${String(i + 1).padStart(2, '0')}: ${name}` })).join('');
    const phone = `<div style="width:100%;max-width:400px;margin:0 auto"><div class="phone"><div style="border-radius:16px;overflow:hidden;background:#fff">${profileHead()}<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2px">${tiles}</div><div style="height:22px"></div></div></div></div>`;
    out.push(block(sub('11.3', 'Profile + grid preview', 'The profile at launch, at phone width. Twelve separate posts that read as one tapestry the moment someone lands on the page.') +
      `<div class="split">${phone}<div class="copy">
        <h4>How the grid works</h4>
        <ul>
          <li><b>Checkerboard.</b> Every other post is a POP YELLOW post; the ones between are deep colour (ink, orange, purple, bottle, pink). With three columns, simply alternating light and dark keeps the checker intact however many posts go up.</li>
          <li><b>Crossover.</b> Dhamaka is split across posts 11 and 12, one star eye in each. Publish the pair back to back, then post in threes while it sits in the top rows so the halves stay side by side.</li>
          <li><b>Order.</b> Instagram shows the newest post first, so publish from 12 down to 01. The tagline post lands last and sits top-left.</li>
          <li><b>Rhythm.</b> Each row mixes one character, one product and one type or game post, so no row feels like an ad block.</li>
          <li><b>Placeholders.</b> Counts and dates are placeholders. The handle is @gullypop.in; the website address gullypop.in is proposed.</li>
        </ul>
        <div class="chips"><span class="chip">1:1 feed tiles</span><span class="chip">4:5 exports</span><span class="chip">Light / dark alternate</span><span class="chip">1 crossover pair</span></div>
      </div></div>`));

    /* 11.4 */
    const big = POSTS.map(([k, name, job], i) => {
      const H = i >= 3 && i <= 5 ? 675 : 540, no = String(i + 1).padStart(2, '0');
      return fig(GP.svg(540, H, P[k](H), { label: `Post template ${no}: ${name}` }), `${no} · ${name}${H === 675 ? ' <span class="label">4:5</span>' : ''}`, job);
    }).join('');
    out.push(block(sub('11.4', 'The 12 post templates', 'The same twelve posts, larger, with the job each one does. Row two shows the 4:5 cut; every template also exports 1:1 for the grid.') + `<div class="grid g3">${big}</div>`));

    /* 11.5 */
    out.push(block(sub('11.5', 'Promotional posters', 'Six 4:5 layouts for offers and availability. Anything factual (price, dates, places, platform, terms) stays in brackets until it’s confirmed.') +
      `<div class="grid g3">${PROMO.map(([t, c, fn]) => fig(GP.svg(540, 675, fn(), { label: `Promo poster: ${t}` }), t, c)).join('')}</div>`));

    /* 11.6 */
    out.push(block(sub('11.6', 'Flavour announcements: NEW FLAVOUR UNLOCKED', 'One square creative per flavour, each a different game screen (achievement, level card, loot drop, unlock, inventory) in that flavour’s colours with its character and pack. UI-led and square, so it never gets mistaken for the 4:5 drop posters in Chapter 12.') +
      `<div class="grid g3">${UNLOCK.map(([id, t, c, fn]) => fig(GP.svg(540, 540, fn(), { label: `New flavour unlocked: ${GP.flavour(id).name}, ${t}` }), `${GP.flavour(id).name}: ${t}`, c)).join('')}</div>`));

    /* 11.7 */
    const cards = GP.MASCOT_IDS.map((id, i) => fig(GP.svg(540, 675, pcard(id, i), { label: `Character card: ${GP.M[id].name}, ${GP.M[id].role}` }), `${GP.M[id].name}: ${GP.M[id].role}`,
      `Catchphrase, signature colour, gear and personality stats. Stats are made up for fun and never describe nutrition.`)).join('');
    out.push(block(sub('11.7', 'Character introductions', 'A collectible card set: one player card per character with role, catchphrase in Hinglish and English, signature colour, gear and personality stats.') +
      `<div class="grid g3">${cards}${fig(GP.svg(540, 675, cardBack(), { label: 'Card back for the player select series' }), 'Card back', 'Shared reverse for the set: checker border, primary logo, “collect all 5”. Doubles as the carousel cover.')}</div>`));

    /* 11.8 */
    out.push(block(sub('11.8', 'Brand story posters', 'Three slower posts that explain who we are: the word, the pond and the attitude. Story only; no health talk.') +
      `<div class="grid g3">${STORY.map(([t, c, fn]) => fig(GP.svg(540, 675, fn(), { label: `Brand story poster: ${t}` }), t, c)).join('')}</div>`));

    /* 11.9 */
    out.push(block(sub('11.9', 'Meme formats', 'Original formats made from our characters and type, so the brand can join the joke without borrowing anyone’s template.') +
      `<div class="grid g3">${MEMES.map(([t, c, fn]) => fig(GP.svg(540, 540, fn(), { label: `Meme: ${t}` }), t, c)).join('')}</div>`));

    /* 11.10 */
    out.push(block(sub('11.10', 'Product photography ads', 'Vector “studio photography” for paid ads: real lighting logic, soft floor shadows, depth of field and macro texture on the hero puffs. Three set-ups, one per mood.') +
      `<div class="grid g3">${PHOTO.map(([t, c, fn]) => fig(GP.svg(540, 675, fn(), { label: `Product ad: ${t}` }), t, c)).join('')}</div>`));

    el.innerHTML = out.join('');
  };
})();
