/* GULLY POP — Chapter 15: Merch & Extensions.
   Flat-vector product mockups (garments, caps, tote, stickers, cards, wallpapers, mailer, card, tape)
   drawn here on top of the shared kit, so logo, gang, colour and type stay identical to the rest of the book. */
(function () {
  const GP = window.GP, C = GP.C, INK = C.ink;
  const T = GP.t, P = GP.put, r1 = GP.r1, r3 = (v) => Math.round(v * 1000) / 1000;

  /* ---------- small helpers ---------- */
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, t) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
  const dk = (c, t = 0.2) => mix(c, '#000000', t), lt = (c, t = 0.2) => mix(c, '#ffffff', t);
  const lum = (c) => { const [r, g, b] = rgb(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
  const fig = (svg, title, cap, o = {}) => `<figure class="art"${o.st ? ` style="${o.st}"` : ''}><div class="${o.phone ? 'phone' : 'frame' + (o.fr ? ' ' + o.fr : '')}">${svg}</div><figcaption><b>${title}</b>${cap}</figcaption></figure>`;
  const head = (k, t, lede) => `<h3 class="sub"><span class="k">${k}</span>${t}</h3>${lede ? `<p class="lede">${lede}</p>` : ''}`;
  const px = (s, x, y, o = {}) => T(s, x, y, { f: 'pixel', s: o.s || 10, c: o.c || INK, a: o.a, ls: o.ls ?? 1, op: o.op });
  const studio = (w, h, c1, c2, cy = 0.36) => { const id = GP.uid('sd'); return `<defs><radialGradient id="${id}" cx=".5" cy="${cy}" r=".85"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#${id})"/>`; };
  const floorSh = (cx, cy, rx, ry, op = 0.3) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#000" opacity="${op}" filter="url(#gp-soft)"/>`;
  const clipBox = (w, h, inner, rx = 0) => { const id = GP.uid('cb'); return `<defs><clipPath id="${id}"><rect width="${w}" height="${h}" rx="${rx}"/></clipPath></defs><g clip-path="url(#${id})">${inner}</g>`; };
  /* annotation: dot on the product, leader line, pixel caption */
  const note = (x1, y1, x2, y2, txt, c = INK, dir) => {
    const e = dir ? dir > 0 : x2 >= x1;
    x1 = r1(x1); y1 = r1(y1);
    return `<g class="mn"><circle cx="${x1}" cy="${y1}" r="3.4" fill="${c}"/><path d="M${x1},${y1} L${x2},${y2} H${x2 + (e ? 10 : -10)}" fill="none" stroke="${c}" stroke-width="1.4"/>${T(txt, x2 + (e ? 14 : -14), y2 + 3.5, { f: 'pixel', s: 9.5, c, a: e ? 'start' : 'end' })}</g>`;
  };
  const fold = (d, w, op, hi) => `<path d="${d}" fill="none" stroke="${hi ? '#fff' : '#000'}" stroke-opacity="${op}" stroke-width="${w}" stroke-linecap="round" filter="url(#${w >= 12 ? 'gp-soft' : 'gp-blur2'})"/>`;
  /* convex hull of 2D points (monotone chain) */
  const hull = (pts) => {
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (arr) => { const h = []; for (const q of arr) { while (h.length >= 2 && cr(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } return h.slice(0, -1); };
    return half(p).concat(half(p.reverse()));
  };
  const stitch = (d, c, o = {}) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${o.w ?? 1.1}" stroke-dasharray="${o.da || '3.2 2.4'}" stroke-opacity="${o.op ?? 0.8}" stroke-linecap="round"/>`;
  const ribs = (x, y, w, h, c, step = 3.2) => { let d = ''; for (let i = x + step / 2; i < x + w; i += step) d += `M${r1(i)},${y}v${h}`; return `<path d="${d}" stroke="${c}" stroke-width="1" stroke-opacity=".4"/>`; };
  const mx = (d, W = 400) => d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (m, a, b) => `${r1(W - +a)},${b}`);
  /* bitmap sprite: rows of chars, pal maps char -> colour (one path per colour) */
  function bmp(rows, x, y, p, pal) {
    const by = {};
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length;) {
        const ch = row[i];
        let k = i;
        while (k < row.length && row[k] === ch) k++;
        if (pal[ch]) (by[ch] = by[ch] || []).push(`M${r1(x + i * p)},${r1(y + j * p)}h${r1((k - i) * p)}v${r1(p)}h${r1(-(k - i) * p)}Z`);
        i = k;
      }
    });
    return `<g shape-rendering="crispEdges">${Object.keys(by).map((k) => `<path d="${by[k].join('')}" fill="${pal[k]}"/>`).join('')}</g>`;
  }
  /* 16 x 16 pixel Makku (shades + gold chain) */
  const MAKKU_PX = ['.....oooooo.....', '...oowwccccoo...', '..owwccccccbbo..', '.owccccccccbbco.', '.occbbcccccccco.', 'o' + 'k'.repeat(14) + 'o', 'okyykkkookyykkko', 'ockkkkkcckkkkkco', 'occcccccccccccco', 'occcccccccccbbco', 'occcccccccccocco', 'occcoccccccoccco', '.occcooooooccco.', '..occccccccbbo..', '...oocccccccoo..', '.....oooooo.....'];
  const SP_PAL = { o: INK, k: INK, c: '#FFF1D6', w: '#fff', b: C.patch, y: C.gold };

  /* garment panel: fill, clipped print + folds, cylinder shading, soft edge line */
  function cloth(d, col, inner = '', box = [0, 0, 400, 480]) {
    const cid = GP.uid('cl'), gid = GP.uid('cg');
    return `<defs><clipPath id="${cid}"><path d="${d}"/></clipPath><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".26"/><stop offset=".2" stop-color="#000" stop-opacity="0"/><stop offset=".4" stop-color="#fff" stop-opacity=".08"/><stop offset=".78" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient></defs>
      <path d="${d}" fill="${col}"/><g clip-path="url(#${cid})">${inner}<rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" fill="url(#${gid})"/></g><path d="${d}" fill="none" stroke="${dk(col, 0.5)}" stroke-opacity=".7" stroke-width="1.4" stroke-linejoin="round"/>`;
  }

  /* ================= 15.1 OVERSIZED TEES (400 x 380 box) ================= */
  const TEE = 'M156,22 Q108,30 62,46 L6,150 Q34,170 64,186 L76,158 Q72,250 74,352 Q200,360 326,352 Q328,250 324,158 L336,186 Q366,170 394,150 L338,46 Q292,30 244,22';
  const ribLine = (d, col, ed, w = 11) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}"/><path d="${d}" fill="none" stroke="${ed}" stroke-width="${w - 1}" stroke-opacity=".3" stroke-dasharray="1 2.2"/>`;
  function tee(col, front, print = '') {
    const dark = lum(col) < 0.35, ed = dark ? lt(col, 0.3) : dk(col, 0.3);
    const d = TEE + (front ? ' C236,72 164,72 156,22Z' : ' Q200,38 156,22Z');
    let g = print;
    const k = dark ? 1.2 : 0.55;
    g += fold('M82,168 Q116,200 132,252', 16, 0.22 * k) + fold('M318,168 Q284,200 268,252', 16, 0.22 * k);
    g += fold('M88,326 Q140,306 198,328 Q252,346 314,320', 12, 0.16 * k) + fold('M30,118 Q48,128 58,152', 7, 0.16 * k) + fold('M370,118 Q352,128 342,152', 7, 0.16 * k);
    g += fold('M118,84 Q108,150 120,214', 18, dark ? 0.08 : 0.3, 1) + fold('M256,236 Q278,290 262,332', 16, dark ? 0.06 : 0.25, 1);
    g += `<path d="M62,46 Q80,100 76,158 M338,46 Q320,100 324,158" fill="none" stroke="${ed}" stroke-width="1.2" stroke-opacity=".6"/>`;
    g += stitch('M78,339 Q200,347 322,339', ed) + stitch('M78,343.5 Q200,351.5 322,343.5', ed) + stitch('M13,139 Q41,158 69,173', ed) + stitch('M387,139 Q359,158 331,173', ed);
    const neck = front
      ? `<path d="M156,22 Q200,38 244,22 C236,72 164,72 156,22Z" fill="${dk(col, 0.42)}"/><path d="M159,24 Q200,38 241,24" fill="none" stroke="${dk(col, 0.18)}" stroke-width="7"/><rect x="190" y="32" width="20" height="10" rx="1" fill="${C.cream}"/>${GP.pix('GP', 200, 34.2, 0.8, INK, { a: 'middle' })}` +
        ribLine('M157,24 C165,70 235,70 243,24', col, ed) + `<path d="M150,27 C160,82 240,82 250,27" fill="none" stroke="${ed}" stroke-width="1.1" stroke-opacity=".6"/>`
      : ribLine('M157,23 Q200,38 243,23', col, ed, 10) + `<path d="M151,28 Q200,47 249,28" fill="none" stroke="${ed}" stroke-width="1.1" stroke-opacity=".6"/>`;
    return cloth(d, col, g, [0, 0, 400, 380]) + neck;
  }
  const tee1Front = () => GP.puffO(262, 98, 15) + GP.pix('PHOOL ATTITUDE', 262, 122, 1, C.yellow, { a: 'middle' });
  function tee1Back() {
    let s = GP.pix('@GULLYPOP.IN', 200, 44, 0.9, C.cream, { a: 'middle' });
    s += GP.pix('GULLY POP PRESENTS', 200, 74, 1.3, C.cream, { a: 'middle' });
    s += T('PHOOL', 200, 162, { f: 'head', s: 96, c: C.yellow, a: 'middle', tl: 226 });
    s += T('ATTITUDE.', 200, 214, { f: 'head', s: 58, c: C.cream, a: 'middle', tl: 226 });
    [['tadka', 122, 'smug', 0.25], ['jugaad', 278, 'deal', 0.25], ['chillu', 160, 'gg', 0.27], ['dhamaka', 240, 'cheesy', 0.27], ['makku', 200, 'hype', 0.31]]
      .forEach(([id, x, ex, k]) => (s += P(GP.mascot(id, { expr: ex }), x - 120 * k, 294 - 280 * k, k)));
    s += GP.pix('THE GULLY GANG', 200, 302, 1.6, C.yellow, { a: 'middle' }) + GP.pix('THE POND - THE GULLY - THE WORLD', 200, 318, 1, C.cream, { a: 'middle' });
    return s;
  }
  function tee2Front() {
    let s = GP.pix('PLAYER 1', 200, 80, 1.5, C.purple, { a: 'middle' }) + bmp(MAKKU_PX, 168, 94, 4, SP_PAL);
    for (let i = 0; i < 3; i++) s += GP.icon('heart', 176 + i * 17, 166, 1.6, { '#': C.pink });
    return s + GP.pix('GULLY POP', 200, 186, 1.5, INK, { a: 'middle' });
  }
  function tee2Back() {
    let s = `<rect x="98" y="66" width="204" height="250" rx="16" fill="${INK}"/><rect x="108" y="76" width="184" height="230" rx="10" fill="#26193F"/><rect x="108" y="76" width="184" height="230" rx="10" fill="url(#gp-scan)"/>`;
    s += GP.pix('CONTINUE?', 200, 92, 2.6, C.yellow, { a: 'middle', sh: C.pink, shd: 2 });
    s += GP.pix('9', 200, 120, 11, C.cream, { a: 'middle', sh: C.orange, shd: 5 });
    s += GP.pix('INSERT MAKHANA', 200, 212, 1.6, C.green, { a: 'middle' });
    for (let i = 0; i < 5; i++) s += GP.icon('coin', 134 + i * 28, 230, 2.4, { '#': C.gold, w: '#FFF6B0', h: '#C98A00' });
    s += GP.pix('POP KARO!', 200, 266, 2.6, C.orange, { a: 'middle', sh: INK, shd: 2 });
    return s + GP.pix('GULLY POP ARCADE', 200, 293, 1, C.cream, { a: 'middle' });
  }
  function teePair(col, fp, bp, bg) {
    let s = studio(920, 500, bg[0], bg[1]);
    s += floorSh(240, 452, 160, 12, 0.28) + floorSh(680, 452, 160, 12, 0.28);
    s += P(tee(col, true, fp), 40, 58) + P(tee(col, false, bp), 480, 58);
    return s;
  }
  function teeSolo(col, front, pr, bg, lab) {
    let s = studio(480, 500, bg[0], bg[1]) + floorSh(240, 452, 160, 12, 0.32) + P(tee(col, front, pr), 40, 58);
    return s + px(lab, 240, 482, { s: 11, c: bg[2], a: 'middle' });
  }

  /* ================= 15.2 HOODIE (400 x 450 box) ================= */
  function hoodie(col, front, o = {}) {
    const ed = dk(col, 0.34), lin = o.lining || INK;
    const slL = 'M72,104 C48,114 34,170 34,240 L35,370 L82,370 C84,300 90,240 102,190 Z', cuffL = 'M36,368 L81,368 L79,408 L38,408 Z';
    const torso = 'M146,84 Q104,92 70,108 L98,196 L92,398 L308,398 L302,196 L330,108 Q296,92 254,84 Z';
    let s = '';
    if (front) s += `<path d="M132,102 C116,44 150,10 200,10 C250,10 284,44 268,102 Z" fill="${dk(col, 0.14)}" stroke="${ed}" stroke-width="1.3"/>` + sprout(200, 12);
    let tg = o.print || '';
    tg += fold('M112,200 Q150,250 140,330', 14, 0.12) + fold('M288,200 Q250,250 262,330', 14, 0.12) + fold('M100,382 Q200,368 300,384', 8, 0.16) + fold('M160,120 Q150,200 168,280', 22, 0.08, 1);
    s += cloth(torso, col, tg, [60, 0, 280, 440]);
    if (front) {
      const pk = 'M138,298 L262,298 Q272,338 290,392 L110,392 Q128,338 138,298 Z';
      s += cloth(pk, col, stitch('M141,303 L259,303', ed) + fold('M150,330 Q200,348 250,330', 10, 0.08) + (o.pocket || ''), [100, 290, 200, 110]);
      s += `<path d="M138,298 Q128,338 110,392 M262,298 Q272,338 290,392" fill="none" stroke="${dk(col, 0.5)}" stroke-width="3"/>` + stitch('M144,302 Q134,342 117,390', ed) + stitch('M256,302 Q266,342 283,390', ed);
    }
    s += cloth('M92,396 L308,396 L304,436 L96,436 Z', dk(col, 0.05), ribs(92, 396, 216, 40, ed) + stitch('M94,400.5 L306,400.5', ed), [92, 396, 216, 40]);
    const sleeve = (d, cd, pr, fl) => cloth(d, col, (pr || '') + fl, [20, 100, 100, 320]) + cloth(cd, dk(col, 0.05), ribs(30, 366, 60, 44, ed) + stitch('M37,372 L80,372', ed), [30, 366, 60, 44]);
    s += sleeve(slL, cuffL, o.sleeveL, fold('M40,250 Q60,264 84,250', 7, 0.18) + fold('M38,300 Q58,314 86,298', 7, 0.16) + fold('M54,130 Q44,200 52,260', 10, 0.12, 1));
    s += sleeve(mx(slL), mx(cuffL), o.sleeveR, fold('M360,250 Q340,264 316,250', 7, 0.18) + fold('M362,300 Q342,314 314,298', 7, 0.16) + fold('M346,130 Q356,200 348,260', 10, 0.1, 1));
    if (front) {
      const op = 'M200,152 L155,108 C149,63 172,38 200,38 C228,38 251,63 245,108 Z', gid = GP.uid('hg');
      s += `<defs><radialGradient id="${gid}" cx=".5" cy=".9" r=".8"><stop offset="0" stop-color="#000" stop-opacity=".65"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs><path d="${op}" fill="${lin}"/><path d="${op}" fill="url(#${gid})"/>`;
      s += `<rect x="191" y="60" width="18" height="9" rx="1" fill="${C.cream}"/>${GP.pix('GP', 200, 62.2, 0.8, INK, { a: 'middle' })}`;
      const edge = 'M200,152 L154,108 C148,62 171,36 200,36 C229,36 252,62 246,108 L200,152';
      s += `<path d="${edge}" fill="none" stroke="${ed}" stroke-width="15" stroke-linejoin="round"/><path d="${edge}" fill="none" stroke="${col}" stroke-width="12" stroke-linejoin="round"/><g transform="translate(200 96) scale(.93) translate(-200 -96)">${stitch(edge, ed)}</g>`;
      const cord = (x, d) => `<path d="${d}" fill="none" stroke="${dk(o.cord || '#fff', 0.25)}" stroke-width="5.6" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${o.cord || '#fff'}" stroke-width="4" stroke-linecap="round"/><circle cx="${x}" cy="138" r="3.8" fill="${lt(col, 0.55)}" stroke="${ed}" stroke-width="1.5"/>`;
      s += cord(186, 'M186,138 C182,170 188,200 182,236') + cord(214, 'M214,138 C220,176 212,206 218,244');
      s += `<rect x="178" y="232" width="8" height="17" rx="2" fill="${o.aglet || INK}" transform="rotate(8 182 240)"/><rect x="214" y="240" width="8" height="17" rx="2" fill="${o.aglet || INK}" transform="rotate(-6 218 248)"/>`;
    } else {
      const hb = 'M130,88 C116,156 152,198 200,202 C248,198 284,156 270,88 C250,70 150,70 130,88 Z';
      s += fold('M138,150 Q200,236 262,150', 20, 0.32);
      s += cloth(hb, lt(col, 0.05), stitch('M200,76 L200,200', ed) + fold('M150,104 Q160,150 188,186', 12, 0.12, 1) + fold('M250,104 Q240,150 212,186', 12, 0.14), [110, 66, 180, 140]) + sprout(200, 72);
    }
    return s + (o.top || '');
  }
  /* spring-onion antenna embroidered on the hood (Chillu's signature) */
  const sprout = (x, y) => `<path d="M${x},${y + 4} Q${x - 4},${y - 10} ${x - 12},${y - 18} M${x},${y + 4} Q${x + 1},${y - 12} ${x + 8},${y - 22} M${x},${y + 4} Q${x + 6},${y - 6} ${x + 18},${y - 12}" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M${x},${y + 4} Q${x - 4},${y - 10} ${x - 12},${y - 18} M${x},${y + 4} Q${x + 1},${y - 12} ${x + 8},${y - 22} M${x},${y + 4} Q${x + 6},${y - 6} ${x + 18},${y - 12}" fill="none" stroke="#5FD068" stroke-width="3.4" stroke-linecap="round"/>`;
  /* embroidered patch: satin border + badge */
  const patch = (id, cx, cy, r, o = {}) => `<circle cx="${cx + 1.5}" cy="${cy + 2.5}" r="${r + 5}" fill="#000" opacity=".28" filter="url(#gp-blur2)"/><circle cx="${cx}" cy="${cy}" r="${r + 5}" fill="${o.ring || INK}"/><circle cx="${cx}" cy="${cy}" r="${r + 2.6}" fill="none" stroke="${o.thread || C.cream}" stroke-width="3.4" stroke-dasharray=".7 .9"/>` +
    GP.mascotBadge(id, cx, cy, r, { bg: o.bg || C.purple, pattern: 'gp-ht-ink', sw: 1.5, expr: o.expr, dy: o.dy ?? 128 });
  const hoodSleeve = (x, rot) => `<g transform="translate(${x} 150) rotate(${rot})">${GP.pix('LAG MAT KAR', 0, 0, 2.4, INK)}</g>`;
  function hoodBack() {
    let s = GP.pix('STATUS:', 200, 220, 1.6, INK, { a: 'middle' });
    s += GP.pix('AFK', 200, 238, 9, INK, { a: 'middle', sh: C.purple, shd: 4 });
    s += `<rect x="118" y="316" width="164" height="20" fill="none" stroke="${INK}" stroke-width="3"/>`;
    for (let i = 0; i < 9; i++) s += `<rect x="${123 + i * 17.4}" y="321" width="14" height="10" fill="${i < 8 ? INK : C.purple}"/>`;
    s += T('SNACKING... 99%', 200, 356, { f: 'pixel', s: 12, c: INK, a: 'middle', ls: 1 });
    s += GP.icon('controller', 178, 364, 4, { o: INK, w: C.green, a: C.purple });
    return s;
  }

  /* ================= 15.3 CAPS (projected dome) ================= */
  const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm3 = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function cap(o) {
    const S = o.s, yw = (o.yaw * Math.PI) / 180, pt = (o.pitch * Math.PI) / 180;
    const cy = Math.cos(yw), sy = Math.sin(yw), cp = Math.cos(pt), sp = Math.sin(pt);
    const rot = ([x, y, z]) => { const Z = -x * sy + z * cy; return [x * cy + z * sy, y * cp - Z * sp, y * sp + Z * cp]; };
    const pr = (p) => { const v = rot(p); return [o.x + v[0] * S, o.y - v[1] * S]; };
    const path = (pts, close = true) => 'M' + pts.map((p) => pr(p).map(r1).join(',')).join(' L') + (close ? 'Z' : '');
    const RZ = 1.14, H = o.h, k = o.k;
    const at = (deg, t) => { const a = (deg * Math.PI) / 180, r = Math.pow(Math.max(0, 1 - Math.pow(Math.min(t, 1), k)), 1 / k); return [r * Math.sin(a), H * t, RZ * r * Math.cos(a)]; };
    const TS = [0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.72, 0.81, 0.88, 0.94, 0.98, 1];
    const LG = norm3([-0.5, 0.66, 0.56]);
    const bright = (n) => Math.max(0, Math.min(1, 0.42 + 0.62 * dot3(rot(n), LG)));
    const tone = (c, b) => mix(dk(c, o.lo ?? 0.5), lt(c, o.hi ?? 0.16), b);
    const brimPt = (deg, f) => { const a = (deg * Math.PI) / 180, c = Math.max(Math.cos(a), 0), s = Math.sin(a); return [s * (1 + 0.05 * f), -o.droop * s * s * f * Math.sqrt(c) - 0.07 * f * c - 0.015, RZ * c + o.brimL * Math.pow(c, 0.7) * f]; };
    const arc = (f, a0 = -90, a1 = 90, n = 32) => Array.from({ length: n + 1 }, (_, i) => brimPt(a0 + ((a1 - a0) * i) / n, f));
    const brimPoly = arc(0).concat(arc(1).reverse());
    let s = floorSh(o.x + (o.shx || 0), o.y + S * 0.42, S * 1.25, S * 0.16, 0.3);
    s += `<path d="${path(brimPoly.map(([x, y, z]) => [x, y - 0.06, z]))}" fill="${o.under}"/>`;
    s += `<path d="${path(brimPoly)}" fill="${tone(o.col, bright([0, 1, 0.15]))}" stroke="${dk(o.col, 0.55)}" stroke-width="1.2" stroke-opacity=".6"/>`;
    for (let f = 0.9; f > 0.45; f -= 0.085) s += stitch(path(arc(f, -82, 82), false), o.thread, { w: 1, op: 0.6, da: '2.6 2' });
    const panels = o.panels.map(([a, b]) => {
      const m = (a + b) / 2, n = norm3(cross3(sub3(at(m + 1, 0.4), at(m - 1, 0.4)), sub3(at(m, 0.45), at(m, 0.35))));
      const pts = TS.map((t) => at(a, t)).concat(TS.slice().reverse().map((t) => at(b, t)));
      for (let g = b - 6; g > a; g -= 6) pts.push(at(g, 0));
      const seams = stitch(path(TS.slice(0, -2).map((t) => at(a + 2.6, t)), false), o.thread, { op: 0.45, da: '2.2 1.8' }) + stitch(path(TS.slice(0, -2).map((t) => at(b - 2.6, t)), false), o.thread, { op: 0.45, da: '2.2 1.8' });
      const vis = rot(n)[2];
      const eye = a !== o.panels[0][0] && vis > 0.2 ? (() => { const q = pr(at(m, 0.64)); return `<ellipse cx="${r1(q[0])}" cy="${r1(q[1])}" rx="${r1(S * 0.032 * Math.max(0.4, vis))}" ry="${r1(S * 0.032)}" fill="${dk(o.col, 0.6)}" stroke="${o.thread}" stroke-width="1.6"/>`; })() : '';
      return { depth: rot(at(m, 0.4))[2], g: `<path d="${path(pts)}" fill="${tone(o.col, bright(n))}" stroke="${dk(o.col, 0.6)}" stroke-width="1" stroke-opacity=".5" stroke-linejoin="round"/>${seams}${eye}` };
    }).sort((p, q) => p.depth - q.depth);
    const hp = [];
    for (let g = 0; g < 360; g += 8) TS.forEach((t) => hp.push(pr(at(g, t))));
    s += `<path d="M${hull(hp).map((q) => q.map(r1).join(',')).join(' L')}Z" fill="${tone(o.col, 0.42)}" stroke="${dk(o.col, 0.6)}" stroke-width="1" stroke-opacity=".5"/>`;
    s += panels.map((p) => p.g).join('');
    const tb = pr(at(0, 1));
    s += `<ellipse cx="${r1(tb[0])}" cy="${r1(tb[1])}" rx="${r1(S * 0.075)}" ry="${r1(S * 0.05)}" fill="${tone(o.col, 0.7)}" stroke="${dk(o.col, 0.6)}" stroke-width="1.2"/>`;
    /* affine frame on the crown surface: inner (lw x lh) centred at (deg, t), wWorld wide */
    const F = (inner, lw, lh, deg, t, wW) => {
      const c = pr(at(deg, t)), du = rot(norm3(sub3(at(deg + 2, t), at(deg - 2, t)))), dv = rot(norm3(sub3(at(deg, t - 0.03), at(deg, t + 0.03)))), kk = (wW / lw) * S;
      return `<g transform="matrix(${r3(du[0] * kk)} ${r3(-du[1] * kk)} ${r3(dv[0] * kk)} ${r3(-dv[1] * kk)} ${r1(c[0])} ${r1(c[1])})"><g transform="translate(${-lw / 2} ${-lh / 2})">${inner}</g></g>`;
    };
    return s + (o.front ? o.front(F) : '') + (o.notes ? o.notes((d, t) => pr(at(d, t)), (d, f) => pr(brimPt(d, f))) : '');
  }
  const satin = (id, c = '#fff', op = 0.35) => `<pattern id="${id}" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="3.2" height="1.1" fill="${c}" opacity="${op}"/></pattern>`;
  /* embroidered word: thread shadow, satin texture, edge */
  const embroider = (str, x, y, o) => {
    const id = GP.uid('sat'), b = { f: o.f || 'sign', s: o.s, a: 'middle', tl: o.tl, w: o.w };
    return `<defs>${satin(id)}</defs>${T(str, x + 1.2, y + 2, { ...b, c: '#000', op: 0.35 })}${T(str, x, y, { ...b, c: o.c, sc: dk(o.c, 0.35), sw: 1.6 })}${T(str, x, y, { ...b, c: `url(#${id})` })}`;
  };
  function cap5() {
    const patchArt = `<rect x="2" y="3" width="156" height="98" rx="8" fill="#000" opacity=".35"/><rect width="156" height="98" rx="8" fill="${C.cream}"/><rect x="5" y="5" width="146" height="88" rx="5" fill="none" stroke="${INK}" stroke-width="1.6" stroke-dasharray="3 2"/>` +
      GP.logoAt('monogram', 10, 13, 72) + GP.pix('GULLY', 118, 24, 1.9, INK, { a: 'middle', font: 'bold' }) + GP.pix('POP', 118, 46, 2.4, C.orange, { a: 'middle', font: 'bold' }) + GP.pix('POP KARO!', 118, 75, 1, INK, { a: 'middle' });
    let s = studio(520, 420, '#FFF6E3', '#F2DFC2');
    s += cap({ x: 286, y: 236, s: 122, yaw: -40, pitch: 20, h: 0.92, k: 2.6, brimL: 0.98, droop: 0.04, col: '#2A2430', lo: 0.45, hi: 0.3, under: C.yellow, thread: '#8C8394', shx: -30,
      panels: [[-62, 62], [62, 121], [121, 180], [180, 239], [239, 298]], front: (F) => F(patchArt, 156, 98, 14, 0.44, 0.84),
      notes: (pc, pb) => { const a = pc(14, 0.6), b = pb(-30, 0.98), e = pc(91, 0.64); return note(a[0], a[1], 40, 44, 'WOVEN PATCH - PIXEL COIN', INK, 1) + note(b[0], b[1] + 4, 40, 392, 'YELLOW UNDERBRIM', INK, 1) + note(e[0], e[1], 496, 70, 'LASER-CUT EYELETS', INK, -1); } });
    return GP.svg(520, 420, s, { label: '5-panel camp cap in Gully Ink, three-quarter view, with a woven cream patch showing the pixel coin monogram and GULLY POP in pixel letters, yellow underbrim.' });
  }
  function capDad() {
    const word = embroider('POP KARO', 120, 46, { s: 44, c: C.yellow, tl: 230 }) + `<g transform="translate(232 6)">${GP.icon('sparkle', 0, 0, 2.2, { '#': C.pink })}</g>`;
    const side = embroider('गली पॉप', 60, 30, { f: 'desi', s: 30, c: C.pink });
    let s = studio(520, 420, '#FFE9DD', '#FFC7A8');
    s += cap({ x: 270, y: 236, s: 124, yaw: -34, pitch: 22, h: 0.74, k: 2, brimL: 0.92, droop: 0.34, col: '#5A32C8', lo: 0.4, hi: 0.18, under: '#2F1680', thread: '#B9A5F2', shx: -20,
      panels: [[-60, 0], [0, 60], [60, 120], [120, 180], [180, 240], [240, 300]], front: (F) => F(word, 240, 64, 6, 0.36, 1.12) + F(side, 120, 44, 76, 0.34, 0.5),
      notes: (pc, pb) => { const a = pc(-4, 0.6), b = pb(-36, 0.9), e = pc(80, 0.46); return note(a[0], a[1], 40, 44, '3D PUFF EMBROIDERY', INK, 1) + note(b[0], b[1] + 3, 40, 392, 'PRE-CURVED BRIM', INK, 1) + note(e[0], e[1], 496, 70, 'DEVANAGARI SIDE HIT', INK, -1); } });
    return GP.svg(520, 420, s, { label: 'Unstructured six-panel dad cap in deep purple, three-quarter view, with POP KARO embroidered in yellow across the front and गली पॉप embroidered in pink on the side panel.' });
  }

  /* ================= 15.4 TOTE ================= */
  const strap = (x1, y1, x2, y2, w, col) => {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = (-dy / L) * w / 2, ny = (dx / L) * w / 2, k = (w / 2 - 3.5) / (w / 2), q = (a, b) => `${r1(a)},${r1(b)}`;
    return `<path d="M${q(x1 + nx, y1 + ny)} L${q(x2 + nx, y2 + ny)} L${q(x2 - nx, y2 - ny)} L${q(x1 - nx, y1 - ny)}Z" fill="${col}" stroke="${dk(col, 0.35)}" stroke-width="1.2"/>` +
      stitch(`M${q(x1 + nx * k, y1 + ny * k)} L${q(x2 + nx * k, y2 + ny * k)}`, dk(col, 0.42)) + stitch(`M${q(x1 - nx * k, y1 - ny * k)} L${q(x2 - nx * k, y2 - ny * k)}`, dk(col, 0.42));
  };
  const boxX = (x, y, w, h, c) => `<path d="M${x},${y}h${w}v${h}h${-w}Z M${x},${y} l${w},${h} M${x + w},${y} l${-w},${h}" fill="none" stroke="${c}" stroke-width="1.2" stroke-dasharray="2.4 1.6"/>`;
  function shoutPuff(cx, cy, r) {
    const d = GP.blob(cx, cy, r, 11, 0.07, 9), id = GP.uid('sp');
    let s = `<defs><clipPath id="${id}"><path d="${d}"/></clipPath></defs><path d="${d}" fill="#FFF8EA"/><g clip-path="url(#${id})">${GP.halftone(cx - r, cy - r, r * 2, r * 2, 8, C.orange, { dir: 'right', max: 3.6, min: 0 })}`;
    [[0.56, -0.52, 0.18, 3], [-0.62, 0.32, 0.15, 4], [0.6, 0.5, 0.12, 6]].forEach(([dx, dy, rr, sd]) => (s += `<path d="${GP.blob(cx + dx * r, cy + dy * r, rr * r, sd, 0.35, 6)}" fill="${INK}"/>`));
    s += `</g><path d="${d}" fill="none" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>`;
    s += GP.eyes(cx - 4, cy - 28, 1.4, { look: [2, -3] });
    s += `<path d="M${cx - 46},${cy - 64} L${cx - 14},${cy - 54} M${cx + 8},${cy - 54} L${cx + 38},${cy - 66}" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`;
    s += `<ellipse cx="${cx + 2}" cy="${cy + 32}" rx="28" ry="30" fill="${INK}"/><ellipse cx="${cx + 2}" cy="${cy + 47}" rx="16" ry="10" fill="${C.orange}"/><path d="M${cx - 17},${cy + 11} Q${cx + 2},${cy + 5} ${cx + 21},${cy + 11}" stroke="#FFF8EA" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    s += `<path d="M${cx - r - 8},${cy + 8} l-24,-8 M${cx - r - 4},${cy + 32} l-26,6 M${cx + r + 8},${cy + 8} l24,-8 M${cx + r + 4},${cy + 32} l26,6" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
    return s;
  }
  function tote() {
    const cv = '#EEE3CB', ed = dk(cv, 0.32), wv = GP.uid('wv');
    let s = studio(520, 660, '#FFF9EE', '#E4D8C3', 0.3) + `<defs><pattern id="${wv}" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0,1H4M1,0V4" stroke="#6E5C3E" stroke-width=".6" opacity=".22"/></pattern></defs>`;
    s += `<path d="M86,196 L172,184 Q262,210 350,184 L436,196 Q444,400 440,604 Q262,616 82,604 Q78,400 86,196 Z" fill="#000" opacity=".2" filter="url(#gp-soft)" transform="translate(14 12)"/>`;
    s += `<ellipse cx="270" cy="96" rx="22" ry="9" fill="#000" opacity=".2" filter="url(#gp-soft)"/>`;
    s += strap(186, 200, 255, 90, 22, dk(cv, 0.18)) + strap(338, 200, 267, 90, 22, dk(cv, 0.18));
    const bag = 'M86,196 L172,184 Q262,210 350,184 L436,196 Q444,400 440,604 Q262,616 82,604 Q78,400 86,196 Z';
    let g = `<rect x="70" y="170" width="380" height="450" fill="url(#${wv})"/>`;
    g += GP.pix('GULLY POP - POP KARO!', 262, 252, 1.4, INK, { a: 'middle' });
    g += T('SMALL SEED.', 262, 318, { f: 'head', s: 62, c: INK, a: 'middle', tl: 272 });
    g += shoutPuff(262, 424, 82);
    g += T('BIG MOUTH.', 262, 578, { f: 'head', s: 78, c: C.orange, a: 'middle', tl: 292, sc: INK, sw: 6 });
    g += `<path d="M86,222 L172,210 Q262,236 350,210 L436,222" fill="none" stroke="#000" stroke-opacity=".1" stroke-width="3"/>` + stitch('M88,218 L172,206 Q262,232 350,206 L436,218', ed);
    g += fold('M176,214 Q200,300 230,360', 20, 0.14) + fold('M346,214 Q320,300 296,360', 20, 0.14) + fold('M200,230 Q230,250 262,240', 14, 0.12) + fold('M104,240 Q96,420 108,590', 26, 0.08) + fold('M418,240 Q428,420 414,590', 26, 0.1) + fold('M150,580 Q262,560 380,584', 16, 0.08);
    s += cloth(bag, cv, g, [80, 180, 364, 440]);
    s += strap(172, 196, 253, 84, 24, cv) + strap(350, 196, 269, 84, 24, cv);
    s += `<path d="M247,88 Q261,64 275,88" fill="none" stroke="${dk(cv, 0.35)}" stroke-width="25"/><path d="M247,88 Q261,64 275,88" fill="none" stroke="${cv}" stroke-width="22"/>`;
    s += `<circle cx="261" cy="84" r="11" fill="#A86E3C" stroke="${dk('#A86E3C', 0.4)}" stroke-width="1.5"/><circle cx="258" cy="81" r="4" fill="#fff" opacity=".35"/>`;
    s += boxX(160, 196, 24, 22, ed) + boxX(338, 196, 24, 22, ed);
    s += note(424, 300, 496, 150, '12 OZ CANVAS', INK, -1) + note(166, 206, 40, 140, 'BOX-X STITCH', INK, 1);
    return GP.svg(520, 660, s, { label: 'Natural canvas tote hanging from a wooden peg, screen printed in ink and orange: SMALL SEED. above a giant shouting makhana face, BIG MOUTH. below.' });
  }

  /* ================= 15.5 STICKER SHEET ================= */
  function dieFilter(id) {
    return `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB"><feMorphology in="SourceAlpha" operator="dilate" radius="3" result="m"/><feGaussianBlur in="m" stdDeviation="3.2" result="mb"/>
      <feComponentTransfer in="mb" result="w"><feFuncA type="linear" slope="14" intercept="-1.6"/></feComponentTransfer><feComponentTransfer in="mb" result="cut"><feFuncA type="linear" slope="14" intercept="-0.3"/></feComponentTransfer>
      <feGaussianBlur in="cut" stdDeviation="2" result="cb"/><feOffset in="cb" dx="1" dy="2.5" result="so"/><feFlood flood-color="#2C2418" flood-opacity=".22"/><feComposite in2="so" operator="in" result="sh"/>
      <feFlood flood-color="#D6CDBF"/><feComposite in2="cut" operator="in" result="cl"/><feFlood flood-color="#fff"/><feComposite in2="w" operator="in" result="wf"/>
      <feMerge><feMergeNode in="sh"/><feMergeNode in="cl"/><feMergeNode in="wf"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  }
  function stickerSheet() {
    const W = 1000, H = 700, dc = GP.uid('dc'), st = (x, y, r, inner) => `<g transform="translate(${x} ${y}) rotate(${r})"><g filter="url(#${dc})">${inner}</g></g>`;
    let s = `<defs>${dieFilter(dc)}</defs><rect width="${W}" height="${H}" fill="#1E5A3E"/>`;
    let grid = '';
    for (let i = 0; i <= W; i += 20) grid += `M${i},0V${H}`;
    for (let j = 0; j <= H; j += 20) grid += `M0,${j}H${W}`;
    s += `<path d="${grid}" stroke="#fff" stroke-opacity=".12" stroke-width="1"/>`;
    for (let i = 0; i <= W; i += 100) s += px(String(i / 10), i + 3, 12, { s: 8, c: '#CDE7D6', op: 0.7 });
    s += `<rect x="46" y="44" width="908" height="618" rx="16" fill="#000" opacity=".3" filter="url(#gp-soft)" transform="translate(6 10)"/><rect x="40" y="36" width="908" height="618" rx="16" fill="#FBF8F2"/>`;
    s += `<rect x="40" y="36" width="908" height="50" rx="16" fill="${C.yellow}"/><rect x="40" y="70" width="908" height="16" fill="${C.yellow}"/>` + GP.checker(40, 86, 908, 6, 6, INK, C.yellow);
    s += GP.logoAt('compact', 58, 46, 136, { spark: false }) + px('STICKER SHEET VOL.01', 214, 66, { s: 13 }) + px('PEEL - STICK - POP KARO!', 932, 66, { s: 11, a: 'end' });
    s += px('DIE-CUT VINYL - SHEET [SIZE] - [PRICE]', 46, 686, { s: 9, c: '#CDE7D6' });
    // row 1
    s += st(74, 108, -6, P(GP.mascot('makku', { expr: 'cool' }), 0, 0, 0.56));
    s += st(236, 118, 4, GP.logoAt('primary', 0, 0, 214, { spark: false }));
    s += st(476, 124, -5, GP.bubble(0, 0, 196, 80, 'POP KARO!', { f: 'sign', s: 30, fill: C.orange, c: INK, tail: 'bl', sw: 4 }));
    s += st(706, 112, 9, GP.logoAt('monogram', 0, 0, 104));
    s += st(876, 184, -8, GP.burst(0, 0, 58, 14, C.red, { sc: INK, sw: 4, seed: 5 }) + GP.mascotBadge('tadka', 0, 2, 40, { expr: 'rage', bg: C.yellow, dy: 112, sw: 4 }));
    // row 2
    s += st(84, 340, -7, ribbon(0, 0, 262, 'PHOOL ATTITUDE.'));
    s += st(384, 272, 3, P(GP.mascot('chillu', { expr: 'afk' }), 0, 0, 0.5) + `<rect x="2" y="104" width="54" height="26" rx="5" fill="${INK}"/>` + GP.pix('AFK', 29, 110, 2, C.green, { a: 'middle' }));
    s += st(530, 320, -4, T('पॉप करो!', 0, 50, { f: 'desi', s: 62, c: C.pink, sc: INK, sw: 7, ex: 5, exc: INK }));
    s += st(808, 266, 10, GP.icon('heart', 0, 0, 7, { '#': C.red, sh: INK }));
    s += st(876, 420, 6, GP.burst(0, 0, 56, 10, C.gold, { sc: INK, sw: 4, seed: 9, inner: 0.78 }) + GP.mascotBadge('dhamaka', 0, 0, 38, { expr: 'hype', bg: C.purple, dy: 120, sw: 4 }));
    // row 3
    s += st(70, 470, 5, `<rect width="230" height="74" rx="16" fill="${INK}"/><rect x="5" y="5" width="220" height="56" rx="12" fill="#2C2533"/>` + T('SNACK LOUD.', 115, 46, { f: 'head', s: 44, c: C.yellow, a: 'middle', tl: 180 }) + GP.icon('note', 194, 14, 2.2, { '#': C.pink }));
    s += st(70, 568, -12, `<circle cx="36" cy="36" r="36" fill="${C.bottle}"/>${GP.ring(36, 36, 27, 'PHOOL MAKHANA - ', { s: 9, c: C.lime, ls: 1.6 })}` + GP.icon('lotus', 22, 27, 2.6, { '#': C.pink }));
    s += st(180, 584, 4, `<rect width="96" height="44" rx="10" fill="${C.cream}" stroke="${INK}" stroke-width="3"/>` + GP.icon('chili', 8, 6, 3.4, { '#': C.red, g: '#2FB24C' }) + GP.pix('MILD?', 64, 10, 1.6, INK, { a: 'middle' }) + GP.pix('NAH.', 64, 25, 1.6, C.red, { a: 'middle' }));
    s += st(330, 512, -10, GP.puffO(56, 56, 52, { sh: INK }));
    s += st(474, 432, -3, P(GP.mascot('jugaad', { expr: 'deal' }), 0, 0, 0.5));
    s += st(628, 548, 7, `<rect width="140" height="76" rx="38" fill="${C.purple}"/>` + GP.icon('controller', 16, 22, 4.4, { o: INK, w: C.green, a: C.yellow }) + GP.pix('GG', 108, 28, 3.2, C.yellow, { a: 'middle' }));
    s += st(640, 428, -3, GP.bubble(0, 0, 168, 64, ['BRO, LAG', 'MAT KAR.'], { f: 'pixel', s: 14, lh: 17, fill: C.green, tail: 'br', sw: 3.5 }));
    s += st(786, 548, -6, shopSign(0, 0, 146, 74));
    return GP.svg(W, H, s, { label: 'Die-cut sticker sheet on a green cutting mat: the five Gully Gang characters with different expressions, the primary logo, the pixel coin monogram, POP KARO speech bubble, पॉप करो! in Devanagari, PHOOL ATTITUDE ribbon, SNACK LOUD key, a pixel heart, GG controller, BRO LAG MAT KAR bubble, गली पॉप shop sign, MILD? NAH chili tag and a PHOOL MAKHANA lotus seal.' });
  }
  function ribbon(x, y, w, txt) {
    const h = 54;
    return `<path d="M${x - 26},${y + 10} L${x + 8},${y + 10} L${x + 8},${y + h + 10} L${x - 26},${y + h + 10} L${x - 14},${y + h / 2 + 10}Z M${x + w + 26},${y + 10} L${x + w - 8},${y + 10} L${x + w - 8},${y + h + 10} L${x + w + 26},${y + h + 10} L${x + w + 14},${y + h / 2 + 10}Z" fill="${C.orange}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${C.yellow}" stroke="${INK}" stroke-width="4"/>` + T(txt, x + w / 2, y + 42, { f: 'head', s: 40, c: INK, a: 'middle', tl: w - 30 });
  }
  function shopSign(x, y, w, h) {
    let b = '';
    for (let i = 0; i < 7; i++) b += `<path d="M${x + 8 + i * ((w - 16) / 7)},${y} l${(w - 16) / 14},12 l${(w - 16) / 14},-12Z" fill="${[C.green, C.pink, C.purple, C.orange][i % 4]}" stroke="${INK}" stroke-width="1.6"/>`;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${C.yellow}" stroke="${INK}" stroke-width="4"/>${b}` + T('गली पॉप', x + w / 2, y + h - 18, { f: 'desi', s: 36, c: C.red, a: 'middle' });
  }

  /* ================= 15.6 COLLECTIBLE CARDS (250 x 350) ================= */
  const CARDX = {
    makku: { expr: 'cool', st: [['SWAG', 99], ['CALM', 92], ['AURA', 99]], fin: 'OG HOLO', nc: C.yellow },
    tadka: { expr: 'rage', st: [['HEAT', 99], ['VOLUME', 87], ['PATIENCE', 4]], fin: 'FIRE FOIL', nc: C.orange },
    chillu: { expr: 'chill', st: [['CHILL', 99], ['PING', 12], ['SKILL', 94]], fin: 'NEON HOLO', nc: C.green },
    dhamaka: { expr: 'hype', st: [['HYPE', 99], ['VOLUME', 98], ['INDOOR VOICE', 0]], fin: 'GOLD FOIL', nc: C.gold },
    jugaad: { expr: 'smooth', st: [['CONTACTS', 99], ['SMOOTH', 95], ['PROBLEMS', 0]], fin: 'MIRROR FOIL', nc: C.lime },
  };
  const holoDefs = (hg, sg) => `<linearGradient id="${hg}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF3E8F"/><stop offset=".2" stop-color="#FFE81A"/><stop offset=".4" stop-color="#37F483"/><stop offset=".6" stop-color="#5BC8FF"/><stop offset=".8" stop-color="#8B5CFF"/><stop offset="1" stop-color="#FF3E8F"/></linearGradient>
    <linearGradient id="${sg}" x1="0" y1="0" x2="1" y2="1"><stop offset=".28" stop-color="#fff" stop-opacity="0"/><stop offset=".4" stop-color="#fff" stop-opacity=".7"/><stop offset=".47" stop-color="#fff" stop-opacity="0"/><stop offset=".55" stop-color="#fff" stop-opacity=".35"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient>`;
  const rays = (cx, cy, n, R, col, op) => { let d = ''; for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI * 2, a1 = a0 + Math.PI / n; d += `M${cx},${cy} L${r1(cx + Math.cos(a0) * R)},${r1(cy + Math.sin(a0) * R)} L${r1(cx + Math.cos(a1) * R)},${r1(cy + Math.sin(a1) * R)}Z`; } return `<path d="${d}" fill="${col}" opacity="${op}"/>`; };
  function card(id) {
    const m = GP.M[id], fl = GP.flavour(id), x = CARDX[id], hg = GP.uid('holo'), sg = GP.uid('shine'), cw = GP.uid('cw');
    let s = `<defs>${holoDefs(hg, sg)}<clipPath id="${cw}"><rect x="14" y="52" width="222" height="150" rx="4"/></clipPath></defs>`;
    s += `<rect x="7" y="7" width="250" height="350" rx="14" fill="${INK}"/><rect width="250" height="350" rx="14" fill="${fl.bg}" stroke="${INK}" stroke-width="3"/>`;
    s += `<rect width="250" height="350" rx="14" fill="url(#${hg})" opacity=".55" style="mix-blend-mode:overlay"/><rect width="250" height="350" rx="14" fill="url(#gp-ht-white)" opacity=".22"/>`;
    s += `<rect x="7" y="7" width="236" height="336" rx="9" fill="none" stroke="${INK}" stroke-width="2.4"/>`;
    s += `<rect x="14" y="14" width="222" height="32" rx="6" fill="${INK}"/>` + T(m.name, 24, 40, { f: 'head', s: 28, c: x.nc, w: 70 }) + px(`${fl.no}/05`, 228, 35, { s: 11, c: C.cream, a: 'end' });
    let w = `<rect x="14" y="52" width="222" height="150" fill="${fl.bg2 === C.cream ? lt(fl.bg, 0.55) : fl.bg2}"/>` + rays(125, 150, 16, 260, '#fff', 0.28);
    w += `<rect x="14" y="52" width="222" height="150" fill="url(#${hg})" opacity=".45" style="mix-blend-mode:overlay"/><rect x="14" y="128" width="222" height="74" fill="url(#gp-ht-ink)" opacity=".14"/>`;
    w += P(GP.mascot(id, { expr: x.expr }), 125 - 120 * 0.66, 62, 0.66);
    w += GP.sparkle(40, 74, 9, '#fff') + GP.sparkle(212, 92, 6, '#fff') + GP.sparkle(206, 176, 8, '#fff');
    w += `<rect x="20" y="182" width="${GP.pixW(fl.name.toUpperCase(), 1.2) + 12}" height="14" rx="3" fill="${INK}"/>` + GP.pix(fl.name.toUpperCase(), 26, 185.8, 1.2, fl.bg === C.bottle ? C.lime : fl.bg === C.purple ? C.gold : fl.bg);
    s += `<g clip-path="url(#${cw})">${w}</g><rect x="14" y="52" width="222" height="150" rx="4" fill="none" stroke="${INK}" stroke-width="3"/>`;
    s += `<rect x="14" y="207" width="222" height="17" rx="3" fill="${INK}"/>` + px(m.role.toUpperCase(), 125, 219.5, { s: 8.2, c: C.cream, a: 'middle', ls: 0.6 });
    s += `<rect x="14" y="229" width="222" height="60" rx="4" fill="${C.cream}" stroke="${INK}" stroke-width="2"/>`;
    x.st.forEach(([lab, v], i) => {
      const y = 244 + i * 17;
      s += px(lab, 22, y, { s: 7.6, ls: 0.4 }) + px(String(v).padStart(2, '0'), 228, y, { s: 9, a: 'end' });
      for (let j = 0; j < 10; j++) s += `<rect x="${112 + j * 9.2}" y="${y - 8}" width="7.6" height="8" fill="${j < Math.round(v / 10) ? fl.id === 'classic' ? C.orange : fl.bg : INK}" opacity="${j < Math.round(v / 10) ? 1 : 0.12}"/>`;
    });
    s += T(`“${m.line}”`, 125, 308, { f: 'body', s: 11.5, wt: 700, ital: true, c: fl.fg, a: 'middle' }) + T(m.lineEn, 125, 322, { f: 'body', s: 8.5, c: fl.fg, a: 'middle', op: 0.8 });
    s += px('GULLY GANG - SERIES 01', 20, 337, { s: 6.6, c: fl.fg, ls: 0.4 }) + px(x.fin, 230, 337, { s: 6.6, c: fl.fg, a: 'end', ls: 0.4 });
    s += `<rect width="250" height="350" rx="14" fill="url(#${sg})" opacity=".6" style="mix-blend-mode:screen"/>`;
    return GP.svg(262, 362, s, { label: `Collectible trading card ${fl.no} of 05: ${m.name}, ${m.role}, ${x.fin} finish, with stats ${x.st.map((a) => a.join(' ')).join(', ')} and the line "${m.line}"` });
  }
  function cardBack() {
    const hg = GP.uid('holo'), sg = GP.uid('shine');
    let s = `<defs>${holoDefs(hg, sg)}</defs><rect x="7" y="7" width="250" height="350" rx="14" fill="${INK}"/><rect width="250" height="350" rx="14" fill="${C.purple}" stroke="${INK}" stroke-width="3"/>`;
    s += clipBox(250, 350, rays(125, 150, 20, 300, C.violet, 0.55), 14) + `<rect width="250" height="350" rx="14" fill="url(#${hg})" opacity=".5" style="mix-blend-mode:overlay"/>`;
    s += `<rect x="12" y="12" width="226" height="326" rx="10" fill="none" stroke="${C.yellow}" stroke-width="3" stroke-dasharray="6 4"/>`;
    s += GP.logoAt('monogram', 60, 50, 130);
    s += T('GULLY GANG', 125, 238, { f: 'head', s: 52, c: C.yellow, a: 'middle', tl: 200, sc: INK, sw: 6, ex: 4, exc: INK });
    s += px('TRADING CARDS - SERIES 01', 125, 258, { s: 8.4, c: C.cream, a: 'middle' });
    s += `<rect x="62" y="268" width="126" height="20" rx="10" fill="${C.yellow}" stroke="${INK}" stroke-width="2"/>` + px('COLLECT ALL 5', 125, 282, { s: 9, a: 'middle' });
    GP.MASCOT_IDS.forEach((id, i) => (s += GP.mascotBadge(id, 61 + i * 32, 312, 13, { sw: 2, dy: 126 })));
    s += GP.icon('star', 22, 22, 1.7, { '#': C.yellow }) + GP.icon('star', 213, 22, 1.7, { '#': C.yellow });
    s += `<rect width="250" height="350" rx="14" fill="url(#${sg})" style="mix-blend-mode:screen"/>`;
    return GP.svg(262, 362, s, { label: 'Shared card back: deep purple with violet sunburst and holo foil, pixel coin monogram, GULLY GANG, Trading Cards Series 01, COLLECT ALL 5 with five tiny character badges.' });
  }

  /* ================= 15.7 PHONE WALLPAPERS (360 x 640) ================= */
  const island = `<rect x="128" y="12" width="104" height="28" rx="14" fill="#000"/>`;
  function wpChar() {
    let s = `<rect width="360" height="640" fill="${C.purple}"/>` + rays(180, 500, 22, 760, C.violet, 0.35) + `<rect width="360" height="640" fill="url(#gp-ht-white)" opacity=".1"/>`;
    s += `<rect width="360" height="30" fill="${C.gold}"/>` + GP.drips(0, 30, 360, C.gold, 7, { len: 70, dw: 11, n: 8 });
    s += T('VOLUME', 180, 304, { f: 'head', s: 120, c: C.yellow, a: 'middle', tl: 318, sc: INK, sw: 8, ex: 6, exc: INK });
    s += T('BADHAO!', 180, 408, { f: 'head', s: 120, c: C.cream, a: 'middle', tl: 318, sc: INK, sw: 8, ex: 6, exc: INK });
    s += P(GP.mascot('dhamaka', { expr: 'hype' }), 180 - 150, 360, 1.25);
    for (let i = 0; i < 10; i++) s += `<rect x="${86 + i * 19}" y="${190 - i * 3.2}" width="13" height="${10 + i * 3.2}" fill="${i < 9 ? C.gold : C.pink}" stroke="${INK}" stroke-width="2"/>`;
    s += px('VOL', 50, 190, { s: 11, c: C.cream }) + px('MAX', 290, 190, { s: 11, c: C.cream });
    return GP.svg(360, 640, s + island, { label: 'Phone wallpaper, character mood: Dhamaka shouting on a purple sunburst under cheese drips, VOLUME BADHAO! in huge stacked type, pixel volume meter at max.' });
  }
  function wpPattern() {
    const id = GP.uid('wpp');
    const tile = GP.puffO(28, 30, 17) + GP.sparkle(82, 84, 8, C.orange, { sc: INK, sw: 2 }) + GP.icon('star', 70, 14, 1.6, { '#': INK }) + GP.icon('bolt', 16, 70, 1.8, { '#': C.purple });
    let s = `<defs><pattern id="${id}" width="110" height="110" patternUnits="userSpaceOnUse" patternTransform="rotate(-12)">${tile}</pattern></defs><rect width="360" height="640" fill="${C.yellow}"/><rect width="360" height="640" fill="url(#${id})"/>`;
    s += `<circle cx="180" cy="520" r="70" fill="${INK}"/>` + GP.logoAt('monogram', 124, 464, 112) + `<rect x="112" y="600" width="136" height="20" rx="10" fill="${INK}"/>` + px('@GULLYPOP.IN', 180, 614, { s: 10, c: C.yellow, a: 'middle' });
    return GP.svg(360, 640, s + island, { label: 'Phone wallpaper, pattern mood: tilted repeat of makhana faces, orange sparkles, pixel stars and bolts on Pop Yellow, with the coin monogram near the bottom.' });
  }
  function wpType() {
    let s = `<rect width="360" height="640" fill="${INK}"/>` + GP.halftone(0, 380, 360, 260, 10, C.purple, { dir: 'up', max: 4, op: 0.6 });
    s += T('फूल', 334, 168, { f: 'desi', s: 58, c: C.pink, a: 'end' });
    s += T('PHOOL', 180, 330, { f: 'head', s: 196, c: C.yellow, a: 'middle', tl: 330 });
    s += T('ATTI-', 180, 478, { f: 'head', s: 196, c: 'none', a: 'middle', tl: 330, sc: C.cream, sw: 3 });
    s += T('TUDE.', 180, 626, { f: 'head', s: 196, c: C.orange, a: 'middle', tl: 330 });
    s += P(GP.puffO(0, 0, 40, { sh: '#000' }), 300, 430, 1, -14);
    s += px('POP DIFFERENT.', 26, 168, { s: 10, c: C.cream });
    return GP.svg(360, 640, s + island, { label: 'Phone wallpaper, type mood: PHOOL / ATTI- / TUDE. stacked in giant compressed type on Gully Ink, outline middle line, Devanagari फूल in pink and a makhana face peeking in.' });
  }
  function wpPixel() {
    const g = GP.uid('sky');
    let s = `<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#120A2E"/><stop offset=".7" stop-color="${C.purple}"/><stop offset="1" stop-color="#7A4CFF"/></linearGradient></defs><rect width="360" height="640" fill="url(#${g})"/>`;
    s += GP.scatter(0, 60, 360, 380, 40, 12, (x, y, rnd) => `<rect x="${r1(x)}" y="${r1(y)}" width="${rnd() > 0.7 ? 4 : 2}" height="${rnd() > 0.7 ? 4 : 2}" fill="#fff" opacity="${r1(0.4 + rnd() * 0.6)}"/>`);
    s += GP.icon('coin', 238, 92, 10, { '#': C.gold, w: '#FFF6B0', h: '#C98A00' });
    s += GP.pix('1UP', 24, 60, 2.4, C.green) + GP.icon('coin', 268, 228, 2.6, { '#': C.gold }) + GP.pix('X99', 294, 232, 2.2, C.cream);
    s += GP.pix('LEVEL 05', 180, 268, 4, C.yellow, { a: 'middle', sh: C.pink, shd: 3 }) + GP.pix('THE POND', 180, 312, 2.4, C.cream, { a: 'middle' });
    s += `<rect y="470" width="360" height="80" fill="#2A8BE0"/>` + `<g fill="#9FD8FF" shape-rendering="crispEdges">${[[20, 486], [110, 500], [230, 490], [300, 520], [60, 530]].map(([x, y]) => `<rect x="${x}" y="${y}" width="28" height="4"/>`).join('')}</g>`;
    s += GP.icon('lotus', 34, 446, 3.4, { '#': C.pink }) + GP.icon('lotus', 290, 452, 3, { '#': C.pink });
    s += bmp(MAKKU_PX, 124, 352, 7, SP_PAL) + `<g shape-rendering="crispEdges"><rect x="100" y="464" width="160" height="22" fill="${INK}"/><rect x="104" y="468" width="152" height="14" fill="${C.gold}"/><path d="M104,475h152M142,468v7M180,475v7M218,468v7" stroke="${INK}" stroke-width="2"/></g>`;
    let br = '';
    for (let j = 0; j < 5; j++) for (let i = -1; i < 12; i++) br += `<rect x="${i * 32 + (j % 2) * 16}" y="${550 + j * 18}" width="30" height="16"/>`;
    s += `<rect y="548" width="360" height="92" fill="#7A2A10"/><g fill="${C.orange}" shape-rendering="crispEdges">${br}</g>`;
    s += `<rect x="96" y="586" width="168" height="30" fill="${INK}"/>` + GP.pix('PRESS POP', 180, 595, 2, C.yellow, { a: 'middle' });
    s += `<rect width="360" height="640" fill="url(#gp-scan)"/>`;
    return GP.svg(360, 640, s + island, { label: 'Phone wallpaper, pixel mood: an 8-bit night level with a pixel Makku sprite on a pond bank, coin moon, lotus icons, LEVEL 05 THE POND and PRESS POP, CRT scanlines.' });
  }

  /* ================= 15.8 MAILER BOX ================= */
  const BW = 320, BD = 240, BH = 90, FLP = 52;
  const pbox = (w, h, bg, inner) => clipBox(w, h, `<rect width="${w}" height="${h}" fill="${bg}"/>${inner}`);
  function boxPats() {
    const a = GP.uid('bo'), b = GP.uid('bi');
    return {
      defs: `<defs><pattern id="${a}" width="64" height="64" patternUnits="userSpaceOnUse">${GP.icon('sparkle', 6, 6, 1.6, { '#': INK })}${GP.icon('bolt', 38, 34, 1.6, { '#': C.orange })}<circle cx="46" cy="12" r="2.2" fill="${INK}"/><circle cx="14" cy="48" r="2.2" fill="${INK}"/></pattern>
        <pattern id="${b}" width="48" height="48" patternUnits="userSpaceOnUse">${GP.icon('star', 4, 4, 1.4, { '#': C.violet })}<circle cx="34" cy="34" r="2" fill="${C.yellow}" opacity=".6"/></pattern></defs>`,
      out: `url(#${a})`, inn: `url(#${b})`,
    };
  }
  const BX = {
    lidOut: (p) => pbox(BW, BD, C.yellow, `<rect width="${BW}" height="${BD}" fill="${p.out}" opacity=".55"/>` + GP.logoAt('primary', 55, 26, 210, { face: '#fff' }) + GP.pix('PHOOL ATTITUDE.', 160, 182, 2, INK, { a: 'middle' }) + GP.checker(0, BD - 16, BW, 16, 8, INK, C.yellow)),
    flap: () => pbox(BW, FLP, C.yellow, GP.checker(0, 0, BW, 8, 8, INK, C.yellow) + GP.pix('PULL GENTLY - CRUNCH INSIDE', 160, 24, 1.6, INK, { a: 'middle' })),
    front: (p) => pbox(BW, BH, C.yellow, `<rect width="${BW}" height="${BH}" fill="${p.out}" opacity=".35"/>` + T('FROM THE GULLY.', 18, 42, { f: 'head', s: 36, c: INK, tl: 196 }) + T('TO YOUR DOOR.', 18, 78, { f: 'head', s: 36, c: C.orange, sc: INK, sw: 4, tl: 176 }) + GP.mascotBadge('makku', 268, 46, 33, { bg: C.orange, dy: 128, sw: 3.5, expr: 'hype' })),
    side: () => pbox(BD, BH, C.yellow, [24, 196].map((x) => `<g transform="translate(${x} 66) rotate(-90)">${GP.icon('arrow', 0, 0, 3.2, { '#': C.orange })}</g>`).join('') + T('HANDLE WITH SWAG', 120, 46, { f: 'head', s: 28, c: INK, a: 'middle', tl: 130 }) + GP.pix('THIS WAY UP', 120, 58, 1.4, INK, { a: 'middle' })),
    back: (p) => pbox(BW, BH, C.yellow, `<rect width="${BW}" height="${BH}" fill="${p.out}" opacity=".6"/><rect x="70" y="32" width="180" height="26" rx="13" fill="${INK}"/>` + GP.pix('@GULLYPOP.IN', 160, 40, 1.6, C.yellow, { a: 'middle' })),
    baseOut: (p) => pbox(BW, BD, C.yellow, `<rect width="${BW}" height="${BD}" fill="${p.out}" opacity=".5"/><rect x="60" y="56" width="200" height="128" rx="6" fill="#fff" stroke="${INK}" stroke-width="2" stroke-dasharray="6 4"/>` + T('[Shipping label area]', 160, 118, { f: 'body', s: 14, wt: 700, a: 'middle' }) + T('[Recycling info]', 160, 140, { f: 'body', s: 11, a: 'middle' })),
    lidIn: (p) => pbox(BW, BD, C.purple, `<rect width="${BW}" height="${BD}" fill="${p.inn}"/>` + GP.halftone(0, 120, 320, 120, 9, '#000', { dir: 'up', max: 3, op: 0.25 }) +
      T('OYE!', 22, 60, { f: 'tag', s: 44, c: C.yellow }) + T('TERA ORDER', 22, 108, { f: 'head', s: 54, c: C.cream, tl: 190 }) + T('AA GAYA.', 22, 156, { f: 'head', s: 54, c: C.yellow, tl: 150 }) +
      T('Ab bas ek kaam baaki hai:', 22, 178, { f: 'body', s: 12, c: C.cream, wt: 600 }) + `<rect x="22" y="186" width="134" height="28" rx="14" fill="${C.orange}" stroke="${INK}" stroke-width="2.5"/>` + T('POP KARO!', 89, 206, { f: 'sign', s: 16, c: INK, a: 'middle' }) +
      P(GP.mascot('makku', { expr: 'hype' }), 196, 54, 0.62) + GP.sparkle(196, 50, 8, C.yellow) + GP.sparkle(296, 40, 6, C.pink)),
    baseIn: (p) => pbox(BW, BD, C.purple, `<rect width="${BW}" height="${BD}" fill="${p.inn}"/>` + T('CRUNCH ZONE', 160, 136, { f: 'head', s: 58, c: lt(C.purple, 0.18), a: 'middle', tl: 260 })),
    wallIn: (p, w) => pbox(w, BH, C.purple, `<rect width="${w}" height="${BH}" fill="${p.inn}"/>` + GP.checker(0, 0, w, 8, 8, C.yellow, INK) + GP.pix('SHHH... SNACKS INSIDE', w / 2, 44, 1.4, lt(C.purple, 0.3), { a: 'middle' })),
  };
  function boxMock() {
    const p = boxPats(), ax = 0.84, ay = 0.34, bx = 0.62, by = 0.5, cz = 0.82, ox = 330, oy = 356, th = (112 * Math.PI) / 180;
    const pv = ([x, y, z]) => [x * ax - y * bx, x * ay + y * by - z * cz];
    const pp = (q) => { const v = pv(q); return [ox + v[0], oy + v[1]]; };
    const poly = (arr) => 'M' + arr.map((q) => pp(q).map(r1).join(',')).join(' L') + 'Z';
    const face = (O, U, V, art, w, h, sh = 0) => { const o = pp(O), u = pv(U), v = pv(V); return `<g transform="matrix(${r3(u[0])} ${r3(u[1])} ${r3(v[0])} ${r3(v[1])} ${r1(o[0])} ${r1(o[1])})">${art}${sh ? `<rect width="${w}" height="${h}" fill="#000" opacity="${sh}"/>` : ''}</g>`; };
    const cth = Math.cos(th), sth = Math.sin(th), E0 = [0, BD * cth, BH + BD * sth];
    const edge = 'fill="none" stroke="#000" stroke-opacity=".3" stroke-width="1.2" stroke-linejoin="round"';
    let s = studio(920, 640, '#FFFBF2', '#EADFCC', 0.4) + p.defs;
    s += `<path d="${poly([[0, 0, 0], [BW, 0, 0], [BW, BD, 0], [0, BD, 0]])}" fill="#000" opacity=".35" filter="url(#gp-blur12)" transform="translate(16 12)"/>`;
    s += face(E0, [1, 0, 0], [0, -cth, -sth], BX.lidIn(p), BW, BD, 0.06) + `<path d="${poly([E0, [BW, E0[1], E0[2]], [BW, 0, BH], [0, 0, BH]])}" ${edge}/>`;
    s += face(E0, [1, 0, 0], [0, sth, -cth], BX.flap(p), BW, FLP, 0.04) + `<path d="${poly([E0, [BW, E0[1], E0[2]], [BW, E0[1] + FLP * sth, E0[2] - FLP * cth], [0, E0[1] + FLP * sth, E0[2] - FLP * cth]])}" ${edge}/>`;
    s += face([0, 0, BH], [1, 0, 0], [0, 0, -1], BX.wallIn(p, BW), BW, BH, 0.3) + face([0, BD, BH], [0, -1, 0], [0, 0, -1], BX.wallIn(p, BD), BD, BH, 0.2);
    s += face([0, 0, 0], [1, 0, 0], [0, 1, 0], BX.baseIn(p), BW, BD, 0.34);
    s += `<path d="${poly([[0, 0, BH], [BW, 0, BH], [BW, 7, BH], [0, 7, BH]])}" fill="${lt(C.yellow, 0.3)}"/><path d="${poly([[0, 0, BH], [7, 0, BH], [7, BD, BH], [0, BD, BH]])}" fill="${lt(C.yellow, 0.2)}"/>`;
    // contents: crinkle fill, thank-you card, two pouches
    const op = [[7, 7, BH], [BW - 7, 7, BH], [BW - 7, BD - 7, BH], [7, BD - 7, BH]], cid = GP.uid('bxo'), rnd = GP.rng(42);
    let cr = `<path d="${poly([[0, 0, 0], [BW, 0, 0], [BW, BD, 0], [0, BD, 0]])}" fill="#000" opacity=".2"/>`;
    for (let i = 0; i < 110; i++) {
      const a = pp([8 + rnd() * 300, 8 + rnd() * 224, 4 + rnd() * 30]);
      cr += `<path d="M${r1(a[0])},${r1(a[1])} q${r1(5 + rnd() * 8)},${r1(-8 + rnd() * 16)} ${r1(13 + rnd() * 9)},${r1(-6 + rnd() * 12)} t${r1(10 + rnd() * 8)},${r1(-6 + rnd() * 12)}" fill="none" stroke="${[C.yellow, C.pink, C.cream, C.orange, C.yellow][i % 5]}" stroke-width="3.2" stroke-linecap="round"/>`;
    }
    s += `<defs><clipPath id="${cid}"><path d="${poly(op)}"/></clipPath></defs><g clip-path="url(#${cid})">${cr}</g>`;
    s += face([196, 12, 132], [1, 0, 0], [0, 0.16, -0.98], `<g transform="scale(.34)">${tyFront()}</g>`, 0, 0);
    const stand = (art, q, k, r) => { const a = pp(q); return `<g transform="translate(${r1(a[0])} ${r1(a[1])}) rotate(${r}) scale(${k}) translate(-160 -446)">${art}</g>`; };
    s += stand(GP.pouchFlavour(GP.F[1], { shadow: false }), [118, 132, 0], 0.37, -7) + stand(GP.pouchFlavour(GP.F[3], { shadow: false }), [238, 150, 0], 0.37, 6);
    s += face([0, BD, BH], [1, 0, 0], [0, 0, -1], BX.front(p), BW, BH, 0) + face([BW, BD, BH], [0, -1, 0], [0, 0, -1], BX.side(p), BD, BH, 0.16);
    s += `<path d="${poly([[0, BD, BH], [BW, BD, BH], [BW, BD - 7, BH], [0, BD - 7, BH]])}" fill="${lt(C.yellow, 0.45)}"/><path d="${poly([[BW, BD, BH], [BW, 0, BH], [BW - 7, 0, BH], [BW - 7, BD, BH]])}" fill="${lt(C.yellow, 0.3)}"/>`;
    s += `<path d="${poly([[0, BD, BH], [BW, BD, BH], [BW, 0, BH], [BW, 0, 0], [BW, BD, 0], [0, BD, 0]])}" ${edge}/><path d="M${pp([BW, BD, BH]).map(r1).join(',')} L${pp([BW, BD, 0]).map(r1).join(',')}" ${edge}/>`;
    const L = pp([BW * 0.5, E0[1] * 0.5, BH + (E0[2] - BH) * 0.6]), Fl = pp([BW * 0.8, E0[1] + 26 * sth, E0[2] - 26 * cth]), Fr = pp([BW * 0.4, BD, BH * 0.5]), Sd = pp([BW, BD * 0.4, BH * 0.4]), Ct = pp([60, 40, 40]);
    s += note(r1(Fl[0]), r1(Fl[1]), 640, 64, 'TUCK FLAP: PULL GENTLY') + note(r1(L[0] + 40), r1(L[1]), 640, 150, 'INSIDE LID: THE WELCOME') + note(r1(Sd[0]), r1(Sd[1]), 720, 420, 'SIDE: HANDLE WITH SWAG') + note(r1(Fr[0]), r1(Fr[1] + 20), 340, 600, 'FRONT: FROM THE GULLY. TO YOUR DOOR.') + note(r1(Ct[0]), r1(Ct[1]), 40, 330, 'CRINKLE FILL', INK, 1);
    return GP.svg(920, 640, s, { label: 'Mailer box mockup in three-quarter view with the lid open: Pop Yellow outside print, deep purple inside with the message OYE! TERA ORDER AA GAYA. POP KARO!, crinkle fill, a thank-you card and two pouches inside.' });
  }
  function dieline(inside) {
    const p = boxPats(), k = 0.66, W = BW, D = BD, H = BH, X = 2 * H;
    const yF = H, yB = 2 * H, yBk = 2 * H + D, yL = 3 * H + D, yFl = 3 * H + 2 * D;
    const bg = inside ? C.purple : C.yellow, fill = inside ? p.inn : p.out;
    const at = (x, y, art, r = 0, w = 0, h = 0) => `<g transform="translate(${x} ${y})${r ? ` rotate(${r})` : ''}${r === 180 ? ` translate(${-w} ${-h})` : ''}">${art}</g>`;
    const shapes = [
      `M${X},0 h${W} v${H} h${-W}Z`, `M${X},${yF} h${W} v${H} h${-W}Z`, `M${X},${yB} h${W} v${D} h${-W}Z`, `M${X},${yBk} h${W} v${H} h${-W}Z`, `M${X},${yL} h${W} v${D} h${-W}Z`,
      `M${X},${yFl} h${W} l-14,${FLP} h${-W + 28}Z`, `M${X - H},${yB} h${H} v${D} h${-H}Z`, `M${X + W},${yB} h${H} v${D} h${-H}Z`,
      `M${X - 2 * H},${yB + 8} h${H} v${D - 16} h${-H}Z`, `M${X + W + H},${yB + 8} h${H} v${D - 16} h${-H}Z`,
      `M${X},${yBk} L${X - H + 10},${yBk + 12} L${X - H + 10},${yL - 4} L${X},${yL}Z`, `M${X + W},${yBk} L${X + W + H - 10},${yBk + 12} L${X + W + H - 10},${yL - 4} L${X + W},${yL}Z`,
      `M${X},${yL + 8} L${X - 60},${yL + 36} L${X - 60},${yFl - 36} L${X},${yFl - 8}Z`, `M${X + W},${yL + 8} L${X + W + 60},${yL + 36} L${X + W + 60},${yFl - 36} L${X + W},${yFl - 8}Z`,
      `M${X - 2 * H},${yB + 50} h-12 v40 h12Z M${X - 2 * H},${yB + D - 90} h-12 v40 h12Z M${X + W + 2 * H},${yB + 50} h12 v40 h-12Z M${X + W + 2 * H},${yB + D - 90} h12 v40 h-12Z`,
    ];
    const cid = GP.uid('dl');
    let s = `${p.defs}<defs><clipPath id="${cid}"><path d="${shapes.join(' ')}"/></clipPath></defs><g clip-path="url(#${cid})"><rect x="-20" y="-20" width="${W + 4 * H + 40}" height="${yFl + FLP + 40}" fill="${bg}"/><rect x="-20" y="-20" width="${W + 4 * H + 40}" height="${yFl + FLP + 40}" fill="${fill}" opacity=".5"/>`;
    if (!inside) {
      s += at(X, yF, BX.front(p)) + at(X, yB, BX.baseOut(p)) + at(X, yBk, BX.back(p), 180, W, H) + at(X, yL, BX.lidOut(p)) + at(X, yFl, BX.flap(p));
      s += at(X - H, yB + D, BX.side(p), -90) + at(X + W + H, yB, BX.side(p), 90);
    } else {
      s += at(X, yL, BX.lidIn(p), 180, W, D) + at(X, yB, BX.baseIn(p), 180, W, D) + at(X, yBk, BX.wallIn(p, W), 180, W, H) + at(X, yF, BX.wallIn(p, W)) + at(X - H, yB + D, BX.wallIn(p, D), -90) + at(X + W + H, yB, BX.wallIn(p, D), 90);
    }
    s += `</g><path d="${shapes.join(' ')}" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`;
    const folds = `M${X},${yF}h${W} M${X},${yB}h${W} M${X},${yBk}h${W} M${X},${yL}h${W} M${X},${yFl}h${W} M${X},${yB}v${D} M${X + W},${yB}v${D} M${X - H},${yB + 8}v${D - 16} M${X + W + H},${yB + 8}v${D - 16} M${X},${yBk}v${H} M${X + W},${yBk}v${H} M${X},${yL + 8}v${D - 16} M${X + W},${yL + 8}v${D - 16}`;
    s += `<path d="${folds}" stroke="#fff" stroke-width="3.4"/><path d="${folds}" stroke="${C.pink}" stroke-width="2.4" stroke-dasharray="9 6"/>`;
    const tag = (t, x, y, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="0" y="0" width="${GP.pixW(t, 2) + 10}" height="19" fill="${INK}"/>${GP.pix(t, 5, 3, 2, '#fff')}</g>`;
    const tagL = (t, y) => tag(t, X - GP.pixW(t, 2) - 16, y);
    s += tagL('INNER FRONT', 4) + tagL('FRONT', yF + 4) + tag('BASE', X + 4, yB + 4) + tag('BACK', X + 4, yBk + 4) + tag(inside ? 'INSIDE LID' : 'LID', X + 4, yL + 4);
    s += tag('INNER', X - 2 * H + 4, yB + D - 12, -90) + tag('SIDE', X - H + 4, yB + D - 12, -90) + tag('SIDE', X + W + H - 4, yB + 12, 90) + tag('INNER', X + W + 2 * H - 4, yB + 12, 90);
    s += GP.pix('FLAP', X + W / 2, yFl + FLP + 10, 2, INK, { a: 'middle' });
    let out = studio(520, 640, '#FFFFFF', '#EFE7DA', 0.5);
    out += px(inside ? 'INSIDE PRINT - PURPLE FLOOD' : 'OUTSIDE PRINT - POP YELLOW FLOOD', 24, 32, { s: 12 }) + px('ARTWORK SHOWN AS PRINTED', 24, 50, { s: 9, c: '#8A8073' });
    out += P(s, 36, 64, k);
    out += `<path d="M24,620h30" stroke="${INK}" stroke-width="2.2"/>` + px('CUT', 60, 624, { s: 9 }) + `<path d="M110,620h30" stroke="${C.pink}" stroke-width="2.4" stroke-dasharray="9 6"/>` + px('FOLD', 146, 624, { s: 9 }) + px(inside ? 'LID + BASE ART READ UPRIGHT ONCE OPENED' : '[DIMENSIONS] - 3 MM BLEED', 496, 624, { s: 9, a: 'end' });
    return GP.svg(520, 640, out, { label: inside ? 'Flat dieline of the mailer, inside print: deep purple flood with star pattern, the inside-lid welcome message and CRUNCH ZONE on the base, rotated so they read upright when the box is opened.' : 'Flat dieline of the mailer, outside print: Pop Yellow flood with ink sparkle pattern, primary logo on the lid, FROM THE GULLY. TO YOUR DOOR. on the front, HANDLE WITH SWAG on the sides, shipping-label area on the base.' });
  }

  /* ================= 15.9 THANK-YOU CARD (300 x 420) ================= */
  function tyFront() {
    let s = `<rect width="300" height="420" fill="${C.yellow}"/>` + GP.halftone(0, 220, 300, 200, 10, C.orange, { dir: 'up', max: 4.2, op: 0.55 });
    s += GP.logoAt('compact', 22, 22, 150, { face: '#fff', spark: false });
    s += GP.burst(220, 330, 104, 14, C.pink, { sc: INK, sw: 4, seed: 4, inner: 0.78 });
    s += T('THANKS', 22, 142, { f: 'head', s: 100, c: INK, tl: 256 });
    s += P(GP.mascot('makku', { expr: 'cool', arms: ['hip', 'wave'] }), 118, 116, 0.76);
    s += T('FOR', 22, 222, { f: 'head', s: 82, c: INK });
    s += T('POPPING', 22, 306, { f: 'head', s: 92, c: '#fff', tl: 256, sc: INK, sw: 7, ex: 5, exc: INK });
    s += T('BY!', 22, 394, { f: 'head', s: 92, c: INK });
    return s;
  }
  function tyBack() {
    let s = `<rect width="300" height="420" fill="${C.cream}"/><rect width="300" height="44" fill="${INK}"/>` + GP.logoAt('compact', 20, 10, 112, { face: C.yellow, spark: false }) + px('@GULLYPOP.IN', 282, 28, { s: 9, c: C.yellow, a: 'end' });
    s += T('Oye!', 22, 98, { f: 'tag', s: 44, c: C.orange });
    s += GP.lines(['Your makhana just landed. Hope', 'it crunches as loud as you do.'], 22, 124, 17, { f: 'body', s: 13.5, c: INK, wt: 500 });
    s += `<rect x="20" y="164" width="260" height="128" rx="12" fill="#fff" stroke="${INK}" stroke-width="2.4" stroke-dasharray="7 5"/>`;
    s += T("NEXT ROUND'S ON US", 150, 194, { f: 'head', s: 26, c: INK, a: 'middle', tl: 210 });
    s += `<rect x="44" y="206" width="212" height="44" rx="8" fill="${INK}"/>` + T('[CODE]', 150, 237, { f: 'pixel', s: 24, c: C.yellow, a: 'middle', ls: 2 });
    s += px('[X]% OFF YOUR NEXT ORDER', 150, 268, { s: 9.5, a: 'middle' }) + px('VALID TILL [DATE] - [T&C]', 150, 282, { s: 8, a: 'middle', c: '#6E6474' });
    s += `<g transform="rotate(8 240 156)"><rect x="200" y="143" width="84" height="24" rx="4" fill="${C.lime}" stroke="${INK}" stroke-width="2"/>${GP.pix('JUGAAD', 242, 147, 1.1, INK, { a: 'middle' })}${GP.pix('KA DEAL', 242, 157, 1.1, INK, { a: 'middle' })}</g>`;
    s += P(GP.mascot('jugaad', { expr: 'deal' }), 200, 296, 0.36);
    s += T('Tag your pop moment', 22, 322, { f: 'body', s: 12, c: INK, wt: 700 }) + T('@gullypop.in', 22, 338, { f: 'body', s: 12, c: C.purple, wt: 800 });
    s += T('POP DIFFERENT.', 22, 380, { f: 'head', s: 34, c: INK, tl: 170 }) + T('— Team Gully Pop', 22, 398, { f: 'body', s: 10.5, c: INK, ital: true });
    return s + GP.checker(0, 408, 300, 12, 6, INK, C.yellow);
  }
  function tyArt(back) {
    let s = studio(400, 520, back ? '#FFD3E6' : '#FFB3D2', back ? '#FF8DBE' : '#FF6FAA', 0.4);
    s += `<g transform="rotate(${back ? 2.2 : -2.4} 200 260)"><rect x="56" y="58" width="300" height="420" fill="#000" opacity=".3" filter="url(#gp-soft)"/>${P(clipBox(300, 420, back ? tyBack() : tyFront()), 50, 50)}</g>`;
    return GP.svg(400, 520, s, { label: back ? 'Thank-you card back on cream: Oye!, a short note, a dashed coupon with [CODE] placeholder for [X]% off, Jugaad offering the deal, @gullypop.in and POP DIFFERENT sign-off.' : 'Thank-you card front: THANKS FOR POPPING BY! stacked in big compressed type on Pop Yellow, with Makku waving in front of a pink comic burst.' });
  }

  /* ================= 15.10 SHIPPING TAPE ================= */
  function tapeTile() {
    let s = `<rect width="400" height="64" fill="${C.yellow}"/>` + GP.checker(0, 0, 400, 6, 6, INK, C.yellow) + GP.checker(0, 58, 400, 6, 6, INK, C.yellow);
    s += GP.logoAt('compact', 12, 17, 128, { spark: false });
    s += GP.icon('bolt', 150, 22, 2.4, { '#': C.orange });
    s += T('HANDLE WITH SWAG', 176, 41, { f: 'head', s: 26, c: INK, tl: 110 });
    s += GP.icon('star', 294, 23, 2, { '#': C.purple });
    s += T('ध्यान से!', 318, 42, { f: 'desi', s: 20, c: C.purple });
    return s;
  }
  function tapeRoll() {
    const pid = GP.uid('tp'), gid = GP.uid('tg'), cx = 230, cy = 196, R = 142, rx = 112, A = [58, -40];
    let s = studio(920, 460, '#FFF4DE', '#E7CFA6', 0.3) + `<defs><pattern id="${pid}" width="400" height="64" patternUnits="userSpaceOnUse">${tapeTile()}</pattern>
      <linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".2" stop-color="#fff" stop-opacity=".3"/><stop offset=".38" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity=".14"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient></defs>`;
    // unrolled strip on the floor: length runs right (perpendicular to the roll axis), width along the axis
    const sx = cx + A[0], sy = cy + R + A[1], U = [1, 0.075];
    let zz = 'M0,0 L600,0';
    for (let i = 0; i < 8; i++) zz += ` L${i % 2 ? 600 : 592},${(i + 1) * 8}`;
    zz += ' L0,64Z';
    s += `<path d="M${cx},${cy + R} L${sx},${sy} L${sx + 600},${sy + 45} L${cx + 600},${cy + R + 45}Z" fill="#000" opacity=".22" filter="url(#gp-blur2)" transform="translate(4 5)"/>`;
    s += `<g transform="matrix(${U[0]} ${U[1]} ${r3(-A[0] / 64)} ${r3(-A[1] / 64)} ${sx} ${sy})"><path d="${zz}" fill="url(#${pid})"/><path d="${zz}" fill="#fff" opacity=".1"/></g>`;
    s += floorSh(cx + 30, cy + R - 6, 120, 18, 0.4);
    // outer band (hull of both faces); print wraps around it, sliced so it follows the curved face edge
    const ell = (ox, oy) => Array.from({ length: 48 }, (_, i) => [ox + rx * Math.cos((i / 48) * Math.PI * 2), oy + R * Math.sin((i / 48) * Math.PI * 2)]);
    const band = 'M' + hull(ell(cx, cy).concat(ell(cx + A[0], cy + A[1]))).map((q) => q.map(r1).join(',')).join(' L') + 'Z', bc = GP.uid('bc');
    s += `<defs><clipPath id="${bc}"><path d="${band}"/></clipPath></defs><g clip-path="url(#${bc})"><path d="${band}" fill="${C.yellow}"/>`;
    // slices along the visible arc: each is the affine image of one strip of the flat repeat (length u, width w)
    const E = (ph) => [cx + rx * Math.cos(ph) + A[0], cy - R * Math.sin(ph) + A[1]], ph0 = (119 * Math.PI) / 180, ph1 = (-62 * Math.PI) / 180, n = 40;
    for (let i = 0; i < n; i++) {
      const pa = ph0 + ((ph1 - ph0) * i) / n, pb = ph0 + ((ph1 - ph0) * (i + 1)) / n, ua = R * (ph0 - pa), du = R * (pa - pb), a = E(pa), b = E(pb);
      const ux = (b[0] - a[0]) / du, uy = (b[1] - a[1]) / du;
      s += `<g transform="matrix(${r3(ux)} ${r3(uy)} ${r3(-A[0] / 64)} ${r3(-A[1] / 64)} ${r1(a[0] - ux * ua)} ${r1(a[1] - uy * ua)})"><rect x="${r1(ua - 0.6)}" width="${r1(du + 1.2)}" height="64" fill="url(#${pid})"/></g>`;
    }
    s += `<rect x="${cx - 20}" y="${cy - R - 50}" width="${rx + A[0] + 40}" height="${2 * R + 60}" fill="url(#${gid})"/></g>`;
    // front face: glossy tape edges, kraft core, hole
    let rings = '';
    for (let r = R - 6; r > 74; r -= 7) rings += `<ellipse cx="${cx}" cy="${cy}" rx="${r1((rx * r) / R)}" ry="${r}" fill="none" stroke="#B89A00" stroke-opacity=".28" stroke-width="1.2"/>`;
    s += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${R}" fill="#F5D800" stroke="${dk(C.yellow, 0.4)}" stroke-width="1.5"/>${rings}`;
    s += `<ellipse cx="${cx}" cy="${cy}" rx="${r1((rx * 72) / R)}" ry="72" fill="#C99B5E" stroke="${dk('#C99B5E', 0.35)}" stroke-width="1.5"/><ellipse cx="${cx + 3}" cy="${cy}" rx="${r1((rx * 60) / R)}" ry="60" fill="#3A2A1A"/><path d="M${cx + 3},${cy - 60} A${r1((rx * 60) / R)},60 0 0 1 ${cx + 3},${cy + 60} A${r1((rx * 48) / R)},60 0 0 0 ${cx + 3},${cy - 60}Z" fill="#A27A45"/>`;
    s += `<path d="M${cx - rx * 0.55},${cy - R * 0.6} A${rx * 0.86},${R * 0.86} 0 0 1 ${cx - rx * 0.1},${cy - R * 0.86}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="5" stroke-linecap="round"/>`;
    s += note(cx + rx + 30, cy - 30, 520, 70, '48 MM PRINTED TAPE', INK, 1) + note(679, 349, 880, 250, 'REPEAT EVERY [X] MM', INK, -1);
    return GP.svg(920, 460, s, { label: 'Roll of Pop Yellow shipping tape standing on its edge, with a length unrolled across the floor showing the repeat: compact logo, HANDLE WITH SWAG, ध्यान से! and checkerboard edges.' });
  }
  function tapeStrip() {
    const pid = GP.uid('tp');
    let s = `<rect width="1240" height="150" fill="#EDE3D2"/><defs><pattern id="${pid}" width="400" height="64" patternUnits="userSpaceOnUse" x="20" y="44">${tapeTile()}</pattern></defs>`;
    s += `<rect x="20" y="44" width="1200" height="64" fill="url(#${pid})"/><rect x="20" y="44" width="1200" height="64" fill="none" stroke="#000" stroke-opacity=".2"/>`;
    s += `<path d="M20,30 H420 M20,24 V36 M420,24 V36" stroke="${INK}" stroke-width="1.6"/>` + px('1 REPEAT', 220, 22, { s: 9, a: 'middle' });
    s += `<path d="M1228,44 V108 M1222,44 H1234 M1222,108 H1234" stroke="${INK}" stroke-width="1.6"/>`;
    s += px('48 MM', 1212, 132, { s: 9, a: 'end' }) + px('TAPE ARTWORK - FLAT REPEAT', 20, 132, { s: 9 });
    return GP.svg(1240, 150, s, { label: 'Flat repeating shipping-tape strip, three repeats of: compact GULLY POP logo, orange pixel bolt, HANDLE WITH SWAG, purple pixel star, ध्यान से! between checkerboard edges.' });
  }

  /* ================= merch rules diagram ================= */
  function rulesArt() {
    const k = 0.56, line = (front) => `<path d="${TEE + (front ? ' C236,72 164,72 156,22Z' : ' Q200,38 156,22Z')}" fill="#fff" stroke="${INK}" stroke-width="${2.2 / k}"/>`;
    const zone = (x, y, w, h, l, c) => { const fs = Math.min(34, h * 0.8); return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" fill-opacity=".25" stroke="${c}" stroke-width="${2 / k}" stroke-dasharray="${8 / k} ${5 / k}"/>${T(l, x + w / 2, y + h / 2 + fs * 0.36, { f: 'sign', s: fs, c, a: 'middle' })}`; };
    let s = `<rect width="560" height="420" fill="#fff"/>`;
    s += P(line(true) + zone(150, 86, 100, 116, 'B', C.purple) + zone(248, 70, 48, 44, 'A', C.orange) + `<g transform="rotate(-62 34 120)">${zone(4, 104, 74, 30, 'E', '#1FA34A')}</g>`, 20, 50, k);
    s += P(line(false) + zone(176, 34, 48, 22, 'C', C.pink) + zone(96, 70, 208, 240, 'D', C.purple), 290, 50, k);
    s += px('FRONT', 132, 280, { s: 10, a: 'middle' }) + px('BACK', 402, 280, { s: 10, a: 'middle' });
    [['A', 'LEFT-CHEST HIT', '8-10 CM WIDE', C.orange], ['B', 'CENTRE CHEST', '25 CM MAX', C.purple], ['C', 'BACK-NECK PRINT', '4 CM', C.pink], ['D', 'FULL BACK', '30 CM MAX WIDE', C.purple], ['E', 'SLEEVE', '3 X 28 CM MAX', '#1FA34A']]
      .forEach(([l, a, b, c], i) => { const x = 20 + (i % 3) * 182, y = 318 + Math.floor(i / 3) * 52; s += `<rect x="${x}" y="${y - 18}" width="26" height="26" rx="5" fill="${c}"/>` + T(l, x + 13, y + 1, { f: 'sign', s: 16, c: '#fff', a: 'middle' }) + px(a, x + 34, y - 5, { s: 10, ls: 0.4 }) + px(b, x + 34, y + 9, { s: 9.5, c: '#6E6474', ls: 0.4 }); });
    return GP.svg(560, 420, s, { label: 'Merch placement diagram on line-drawn tees: A left-chest hit, B centre chest, C back-neck print, D full back, E sleeve, with maximum sizes.' });
  }

  /* ================= chapter ================= */
  GP.sections.merch = function (el) {
    const intro = `<div class="block"><p class="pull">Merch that feels like a drop,<br>not a freebie.</p><p class="lede">GULLY POP extends off the pack and into wardrobes, phones and doorsteps. Every item carries one clear graphic idea built from the same kit: the logo, the Gully Gang, compressed headlines, pixel type and the comic graphic language. Mockups are flat-vector studio shots; prices, codes and dates are placeholders.</p></div>`;
    const s1 = `<div class="block">${head('15.1', 'Oversized T-shirts', 'Boxy 240 GSM fits with dropped shoulders and wide sleeves. Two tees, two ideas: a tour-tee for the gang, and an 8-bit arcade tee with a pixel-art chest hit.')}
      ${fig(GP.svg(920, 500, teePair('#1F1B24', tee1Front(), tee1Back(), ['#FFF59A', '#FFD60A']) + px('FRONT', 240, 484, { s: 11, a: 'middle' }) + px('BACK', 680, 484, { s: 11, a: 'middle' }) + note(306, 154, 330, 34, 'PUFF-PRINT CHEST HIT') + note(680, 104, 736, 34, 'BACK-NECK PRINT'), { label: 'Washed-ink oversized tee. Front: small makhana-face chest hit with PHOOL ATTITUDE in pixel type. Back: tour-tee print with PHOOL in yellow, ATTITUDE. in cream and the five Gully Gang characters lined up in front.' }), 'Tee 01 / Gang Tee', 'A tour-tee back print: PHOOL ATTITUDE. headlining with the whole gang on stage, kept quiet on the front with one small chest hit.')}
      <div class="grid g2">${fig(GP.svg(480, 500, teeSolo('#F4ECDC', true, tee2Front(), ['#8E6CF0', '#4A1FB8', C.cream], 'TEE 02 / FRONT') + note(272, 168, 300, 34, 'PIXEL MAKKU SPRITE', C.cream, -1), { label: 'Cream oversized tee front with a pixel-art chest hit: PLAYER 1, a 16-by-16 pixel Makku sprite with shades and gold chain, three pixel hearts and GULLY POP.' }), 'Tee 02 / Arcade, front', 'Pixel-art chest hit: Makku as a 16 x 16 sprite with three lives. Reads at a glance, rewards a closer look.')}
      ${fig(GP.svg(480, 500, teeSolo('#F4ECDC', false, tee2Back(), ['#8E6CF0', '#4A1FB8', C.cream], 'TEE 02 / BACK'), { label: 'Cream oversized tee back with an arcade continue screen: CONTINUE? 9, INSERT MAKHANA with five pixel coins, POP KARO!, inside a dark CRT bezel.' }), 'Tee 02 / Arcade, back', 'The back is a game screen: CONTINUE? 9 ... INSERT MAKHANA. The cream body keeps the print looking like a glowing monitor.')}</div></div>`;
    const hf = hoodie(C.green, true, { lining: C.purple, sleeveL: hoodSleeve(72, 90), top: patch('chillu', 262, 172, 24, { expr: 'chill' }) });
    const hb = hoodie(C.green, false, { print: hoodBack(), sleeveR: hoodSleeve(346, 90) });
    const hoodArt = GP.svg(920, 580, studio(920, 580, '#3E3647', '#15111A', 0.4) + `<rect width="920" height="580" fill="url(#gp-grid)" opacity=".5"/>` + floorSh(240, 524, 150, 12, 0.6) + floorSh(680, 524, 150, 12, 0.6) + P(hf, 40, 70) + P(hb, 480, 70) +
      px('FRONT', 240, 562, { s: 11, c: C.cream, a: 'middle' }) + px('BACK', 680, 562, { s: 11, c: C.cream, a: 'middle' }) +
      note(302, 242, 330, 28, 'EMBROIDERED PATCH', C.cream) + note(110, 330, 60, 548, 'SLEEVE PRINT', C.cream, 1) + note(240, 76, 150, 28, 'ONION ANTENNA', C.cream) + note(680, 340, 860, 28, 'PIXEL BACK PRINT', C.cream, -1), { label: 'Neon green Chillu-edition hoodie, front and back. Front: purple hood lining, white drawcords, embroidered spring-onion antenna on the hood, Chillu embroidered patch on the chest, LAG MAT KAR printed down the sleeve. Back: STATUS: AFK in big pixel letters, a loading bar at 99 percent, SNACKING... and a pixel controller.' });
    const lc = GP.uid('lp');
    const loupe = GP.svg(400, 400, `<rect width="400" height="400" fill="${INK}"/><defs><clipPath id="${lc}"><circle cx="200" cy="192" r="170"/></clipPath></defs><g clip-path="url(#${lc})"><rect width="400" height="400" fill="${C.green}"/>${ribs(0, 0, 400, 400, dk(C.green, 0.3), 5)}` + patch('chillu', 200, 188, 112, { expr: 'chill' }) + `</g><circle cx="200" cy="192" r="170" fill="none" stroke="${C.cream}" stroke-width="6"/>` + px('DETAIL / PATCH 1:1', 200, 386, { s: 11, c: C.cream, a: 'middle' }), { label: 'Close-up of the embroidered Chillu patch: chill expression with headphones and controller on a purple halftone ground, cream satin-stitch border, on green fabric.' });
    const s2 = `<div class="block">${head('15.2', 'Hoodie / Chillu edition', 'One bold idea: wear the character. Neon green body, purple-lined hood with Chillu’s spring-onion antenna embroidered on top, his patch on the chest, his catchphrase down the sleeve and his status on the back.')}
      ${fig(hoodArt, 'Chillu hoodie, front + back', 'Heavyweight brushed fleece. The hood, sleeve and back each carry one Chillu cue, so the piece works as a character without a giant face on it.')}
      <div class="split">${fig(loupe, 'Patch detail', 'Woven-edge embroidered patch, satin-stitch border in Makhana Cream. The badge crop is the same one used on packs and avatars.', { st: 'max-width:460px' })}
      <div class="copy"><h4>Spec</h4><dl class="spec"><dt>BODY</dt><dd>Neon green (match to brand green #37F483 as close as dye allows)</dd><dt>LINING</dt><dd>Deep Purple jersey, white flat drawcords, ink aglets</dd><dt>FRONT</dt><dd>Embroidered Chillu patch, left chest, 7 cm</dd><dt>SLEEVE</dt><dd>LAG MAT KAR, pixel type, screen print in ink, 3 x 22 cm</dd><dt>BACK</dt><dd>STATUS: AFK pixel print in ink + purple, 26 cm wide</dd><dt>HOOD</dt><dd>Spring-onion antenna, 3D embroidery</dd><dt>PRICE</dt><dd>[Price]</dd></dl></div></div></div>`;
    const s3 = `<div class="block">${head('15.3', 'Caps', 'Two caps, two crowns. The structured 5-panel carries the pixel coin as a woven patch; the soft dad cap just says POP KARO.')}
      <div class="grid g2">${fig(cap5(), '5-panel camp cap', 'Gully Ink nylon, flat brim with a Pop Yellow underbrim. The woven coin patch is the smallest complete version of the brand.')}${fig(capDad(), 'Dad cap / POP KARO', 'Washed Deep Purple cotton twill, curved brim, POP KARO in raised yellow embroidery and गली पॉप on the side panel.')}</div></div>`;
    const s4 = `<div class="block">${head('15.4', 'Tote bag')}<div class="split">${fig(tote(), 'Canvas tote / SMALL SEED. BIG MOUTH.', 'Two-colour screen print (ink + orange) on natural canvas, so the makhana face reads as unprinted canvas with halftone shading.')}
      <div class="copy"><p class="pull" style="font-size:clamp(30px,4vw,52px)">Small seed.<br>Big mouth.</p><p>The campaign line becomes a carry-everywhere poster. A single giant makhana shouts mid-crunch, built like a screen print: canvas as the highlight, an orange halftone for the shade, ink for everything else.</p>
      <dl class="spec"><dt>BAG</dt><dd>Natural 12 oz cotton canvas, 38 x 42 cm, long shoulder handles</dd><dt>PRINT</dt><dd>2-colour screen print: Gully Ink + Electric Orange, 28 x 32 cm</dd><dt>DETAILS</dt><dd>Box-X stitched handles, folded top hem, printed woven label inside</dd><dt>PRICE</dt><dd>[Price]</dd></dl></div></div></div>`;
    const s5 = `<div class="block">${head('15.5', 'Sticker sheet', 'One die-cut sheet, eighteen stickers: the whole gang in different moods, logo and coin, slogans in English, Hinglish and Devanagari, and pixel icons. Built for laptops, bottles and the inside of the mailer.')}
      ${fig(stickerSheet(), 'Sticker sheet / Vol. 01', 'Kiss-cut vinyl with a white border on every shape. Mix sizes and tilt so the sheet itself looks like a collage, not a grid.')}</div>`;
    const cards = GP.MASCOT_IDS.map((id) => fig(card(id), `${GP.M[id].name} / ${GP.flavour(id).no} of 05`, `${CARDX[id].fin} finish. ${GP.M[id].role}, ${GP.flavour(id).name}.`, { fr: 'bare' })).join('');
    const s6 = `<div class="block">${head('15.6', 'Collectible character cards', 'Five trading cards, one per character, one tucked into each order. Each gets a different foil finish instead of a rarity ranking, so nobody in the gang is "common". Stats are pure fiction.')}
      <div class="grid g3">${cards}${fig(cardBack(), 'Shared card back', 'Purple sunburst, holo foil and the coin monogram. COLLECT ALL 5 with the full gang in a row.', { fr: 'bare' })}</div></div>`;
    const wps = [[wpChar(), 'Character / Dhamaka', 'VOLUME BADHAO! on a sunburst, clock-safe top.'], [wpPattern(), 'Pattern / Puff repeat', 'Tilted repeat of makhana faces, quiet enough for app icons.'], [wpType(), 'Type / Phool Attitude', 'Three lines, one word. Built for the lock screen.'], [wpPixel(), 'Pixel / Level 05', 'An 8-bit night level at the pond, Makku as the sprite.']];
    const s7 = `<div class="block">${head('15.7', 'Phone wallpapers', 'Four 9:16 wallpapers, one per mood: character, pattern, type and pixel. Top third kept calm for the clock; nothing important under the camera cut-out.')}
      <div class="grid g4 keep2">${wps.map(([svg, t, c]) => fig(svg, t, c, { phone: true })).join('')}</div></div>`;
    const s8 = `<div class="block">${head('15.8', 'Delivery box', 'A roll-end tuck-front mailer. Outside it is a Pop Yellow billboard on the doorstep; inside, the purple lid says hello before the snacks do.')}
      ${fig(boxMock(), 'Mailer box, lid open', 'Opening is the first brand moment: yellow outside, purple inside, crinkle fill in brand colours, the thank-you card standing up behind the pouches.')}
      <div class="grid g2">${fig(dieline(false), 'Flat layout / outside', 'Lid logo, front line, HANDLE WITH SWAG sides and a label zone on the base. Cut in ink, folds in pink.')}${fig(dieline(true), 'Flat layout / inside', 'Purple flood with star pattern; the lid welcome and CRUNCH ZONE are printed upside down so they read upright when opened.')}</div></div>`;
    const s9 = `<div class="block">${head('15.9', 'Thank-you card', 'A6 card, one in every order. Front shouts, back talks like a friend and hands over a code.')}
      <div class="grid g2">${fig(tyArt(false), 'Front / Thanks for popping by!', 'Big, loud and on yellow, with Makku saying hi.')}${fig(tyArt(true), 'Back / Next round’s on us', 'Short note in the brand voice, a coupon box for [CODE], [X]% and [DATE], and the handle.')}</div></div>`;
    const s10 = `<div class="block">${head('15.10', 'Branded shipping tape', 'The cheapest billboard we own. 48 mm Pop Yellow tape with a straight-line repeat so it reads from any length of tear.')}
      ${fig(tapeRoll(), 'Tape roll', 'Checkerboard edges make even a short strip look on-brand; the logo is never more than one repeat away.')}
      <figure class="art"><div class="hscroll" style="padding:0 0 10px"><div class="frame" style="width:calc(100% - 8px);min-width:760px">${tapeStrip()}</div></div><figcaption><b>Tape repeat</b>Compact logo, bolt, HANDLE WITH SWAG, star, ध्यान से! (handle with care). One repeat, tiled. Scrolls sideways on small screens.</figcaption></figure></div>`;
    const s11 = `<div class="block">${head('15.11', 'Merch rules')}<div class="split">${fig(rulesArt(), 'Placement map', 'Five print zones. Use one hero zone per side; small hits (A, C, E) can join any hero.')}
      <div class="copy"><h4>Where the logo goes</h4><ul><li>Every piece carries the brand once, clearly: primary or compact lockup, coin monogram or puff face. Never repeat the full logo on the same side.</li><li>Back-neck print (C) on every garment: coin monogram + @gullypop.in.</li><li>Keep logos off seams, pockets and folds. Characters can cross a seam; the logo cannot.</li></ul>
      <h4>Minimum sizes</h4><ul><li>Primary lockup: 30 mm wide in print, 45 mm in embroidery.</li><li>Compact lockup: 35 mm wide (print only).</li><li>Coin monogram: 12 mm print, 18 mm embroidery or woven.</li><li>Pixel type: keep one pixel at 0.6 mm or bigger; below that, switch to Silkscreen.</li></ul>
      <h4>Colourways</h4><ul><li>Core bodies: Gully Ink, Makhana Cream, Pop Yellow, Deep Purple, natural canvas.</li><li>Prints from the primary palette; one accent (pink, neon green or lime) per item, max.</li><li>Character drops take their flavour colours (Chillu = neon green + purple). Characters are never recoloured.</li><li>On yellow grounds the logo switches to a white GULLY.</li></ul></div></div></div>`;
    const css = '<style>@media (max-width:560px){#merch .mn{display:none}}</style>';
    el.innerHTML = [css, intro, s1, s2, s3, s4, s5, s6, s7, s8, s9, s10, s11].join('');
  };
})();
