/* GULLY POP — Chapter 14: Poster Collection.
   Ten one-sheets, ten different ideas. Logo, gang, palette and type roles stay fixed; everything else moves. */
(function () {
  const GP = window.GP, C = GP.C, INK = C.ink;
  const T = GP.t, put = GP.put, r1 = GP.r1, PX = GP.pix;
  /* folk-art fish + lotus line art (packs.js; prefers GP.folkFish / GP.folkLotus if renamed there) */
  const folk = (k) => (...a) => (GP['folk' + k] || GP['mithi' + 'la' + k])(...a);
  const folkFish = folk('Fish'), folkLotus = folk('Lotus');

  /* ---------- helpers ---------- */
  const grain = (w, h, op = 0.2) => `<rect width="${w}" height="${h}" filter="url(#gp-grain)" opacity="${op}"/>`;
  /* sunburst wedges from cx,cy; k = wedge width ratio */
  const rays = (cx, cy, n, R, col, o = {}) => {
    let d = '';
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 + (o.rot || 0), a1 = a0 + (Math.PI / n) * (o.k ?? 1);
      d += `M${cx},${cy}L${r1(cx + Math.cos(a0) * R)},${r1(cy + Math.sin(a0) * R)}L${r1(cx + Math.cos(a1) * R)},${r1(cy + Math.sin(a1) * R)}Z`;
    }
    return `<path d="${d}" fill="${col}"${o.op != null ? ` opacity="${o.op}"` : ''}/>`;
  };
  const poly = (p) => p.map((q) => q.join(',')).join(' ');

  /* 8-bit makhana sprite: n x n cells of size px, top-left x,y. Run-length merged rects. */
  function pixPuff(x, y, n, px, seed = 1, o = {}) {
    const rnd = GP.rng(seed), c = (n - 1) / 2, R = n / 2 - 0.15;
    const wob = Array.from({ length: 8 }, () => 0.84 + rnd() * 0.16);
    const inside = (i, j) => {
      if (i < 0 || j < 0 || i >= n || j >= n) return false;
      const dx = i - c, dy = j - c, a = Math.atan2(dy, dx);
      return Math.hypot(dx, dy) <= R * wob[Math.round(((a + Math.PI) / (Math.PI * 2)) * 8) % 8];
    };
    const spots = [[0.68, 0.34, 0.13], [0.3, 0.66, 0.11], [0.62, 0.8, 0.07]].map(([a, b, r]) => [a * (n - 1), b * (n - 1), r * n]);
    const pal = { o: o.ink || INK, w: '#fff', c: '#FFF1D6', s: '#E0B878', b: C.patch };
    const grid = [];
    for (let j = 0; j < n; j++) {
      grid[j] = [];
      for (let i = 0; i < n; i++) {
        let k = null;
        if (inside(i, j)) {
          if (!inside(i - 1, j) || !inside(i + 1, j) || !inside(i, j - 1) || !inside(i, j + 1)) k = 'o';
          else if (spots.some(([sx, sy, sr]) => Math.hypot(i - sx, j - sy) <= sr)) k = 'b';
          else { const t = (i + j - 2 * c) / n; k = t < -0.38 ? 'w' : t > 0.3 ? 's' : 'c'; }
        }
        grid[j][i] = k;
      }
    }
    const runs = (test) => {
      let out = '';
      grid.forEach((row, j) => {
        let i = 0;
        while (i < n) {
          if (!test(row[i])) { i++; continue; }
          let e = i;
          while (e + 1 < n && test(row[e + 1]) && (test === any || row[e + 1] === row[i])) e++;
          out += `<rect x="${r1(x + i * px)}" y="${r1(y + j * px)}" width="${r1((e - i + 1) * px + 0.05)}" height="${r1(px + 0.05)}"/>`;
          i = e + 1;
        }
      });
      return out;
    };
    const any = (k) => !!k;
    let s = o.sh ? `<g fill="${o.sh}" transform="translate(${px} ${px})">${runs(any)}</g>` : '';
    for (const k of ['o', 'c', 'w', 's', 'b']) s += `<g fill="${pal[k]}">${runs((v) => v === k)}</g>`;
    return `<g shape-rendering="crispEdges">${s}</g>`;
  }

  /* gallery figure */
  const fig = (svg, no, fmt, title, concept, head, cls = '') =>
    `<figure class="art${cls ? ' ' + cls : ''}"><div class="frame">${svg}</div><figcaption><span class="label">P.${no} &middot; ${fmt}</span><b>${title}</b>${concept}<span class="label" style="display:block;margin-top:8px">Headline: ${head}</span></figcaption></figure>`;

  /* ================= P01 RETRO ARCADE (2:3) ================= */
  function pArcade() {
    const W = 800, H = 1200, id = GP.uid('arc');
    const SX = 78, SY = 250, SW = 644, SH = 580;
    let s = `<defs>
      <linearGradient id="${id}bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#12062E"/><stop offset=".55" stop-color="#2A0F78"/><stop offset="1" stop-color="${C.purple}"/></linearGradient>
      <radialGradient id="${id}sc" cx=".5" cy=".4" r=".78"><stop offset="0" stop-color="#2B1360"/><stop offset=".62" stop-color="#110732"/><stop offset="1" stop-color="#05020D"/></radialGradient>
      <radialGradient id="${id}vg" cx=".5" cy=".5" r=".72"><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
      <clipPath id="${id}c"><rect x="${SX}" y="${SY}" width="${SW}" height="${SH}" rx="34"/></clipPath></defs>`;
    s += `<rect width="${W}" height="${H}" fill="url(#${id}bg)"/><rect width="${W}" height="${H}" fill="url(#gp-ht-pink)" opacity=".16"/>`;
    // marquee with chase lights
    s += `<rect x="30" y="26" width="740" height="180" rx="16" fill="${INK}"/><rect x="48" y="44" width="704" height="144" rx="8" fill="#1A0A44"/>`;
    s += GP.halftone(48, 44, 704, 144, 10, C.pink, { dir: 'radial', max: 3, op: 0.4 });
    const bulb = (x, y) => `M${x - 4.2},${y}a4.2,4.2 0 1,0 8.4,0a4.2,4.2 0 1,0 -8.4,0`;
    let bY = '', bW = '';
    for (let i = 0; i < 25; i++) { const x = r1(56 + i * 28.7); if (i % 2) { bY += bulb(x, 35); bW += bulb(x, 197); } else { bW += bulb(x, 35); bY += bulb(x, 197); } }
    s += `<path d="${bY}" fill="${C.yellow}"/><path d="${bW}" fill="#fff"/>`;
    s += GP.logoAt('compact', 144, 49, 540);
    // screen bezel
    s += `<rect x="30" y="218" width="740" height="652" rx="24" fill="#0C0818" stroke="${INK}" stroke-width="6"/>`;
    s += `<rect x="54" y="234" width="692" height="616" rx="44" fill="#22212B" stroke="#3A3846" stroke-width="3"/>`;
    s += `<rect x="${SX}" y="${SY}" width="${SW}" height="${SH}" rx="34" fill="url(#${id}sc)"/>`;
    let st1 = '', st2 = '';
    GP.scatter(SX, SY, SW, SH, 64, 4, (x, y, r) => { const d = `M${r1(x)},${r1(y)}h3v3h-3z`; if (r() > 0.5) st1 += d; else st2 += d; return ''; });
    let sc = `<path d="${st1}" fill="#fff" opacity=".55"/><path d="${st2}" fill="#fff" opacity=".25"/>`;
    // HUD (Silkscreen keeps the element count down; bitmap GP.pix for the big lettering)
    const hud = (str, x, y, c, a) => T(str, x, y, { f: 'pixel', s: 22, c, a, wt: 400 });
    sc += hud('1UP', 104, 284, C.pink) + hud('00420', 104, 308, '#fff');
    sc += hud('HI-SCORE', 400, 284, C.pink, 'middle') + hud('99999', 400, 308, C.yellow, 'middle');
    sc += hud('2UP', 696, 284, C.pink, 'end') + hud('00000', 696, 308, '#fff', 'end');
    // title
    sc += T('GULLY POP PRESENTS', 400, 354, { f: 'pixel', s: 18, c: C.green, a: 'middle', wt: 400, ls: 2 });
    sc += PX('MAKHANA', 400, 372, 11, C.yellow, { a: 'middle', sh: C.orange, shd: 7 });
    sc += PX('MAYHEM', 400, 464, 11, '#fff', { a: 'middle', sh: C.pink, shd: 7 });
    // sprites, coins, jump arc
    sc += pixPuff(88, 378, 14, 5, 3, { sh: '#000' }) + pixPuff(646, 462, 14, 5, 8, { sh: '#000' });
    sc += pixPuff(140, 494, 9, 4, 5) + pixPuff(640, 326, 9, 4, 9);
    for (let i = 0; i < 6; i++) sc += `<rect x="${r1(162 + i * 14)}" y="${r1(470 - Math.sin((i / 5) * Math.PI) * 40)}" width="5" height="5" fill="${C.yellow}" opacity="${r1(0.3 + i * 0.12)}"/>`;
    sc += GP.icon('coin', 112, 566, 3.4, { '#': C.gold }) + GP.icon('coin', 660, 572, 3.4, { '#': C.gold }) + GP.icon('star', 664, 404, 2.6, { '#': C.yellow });
    // press start
    sc += PX('PRESS START', 400, 566, 5, '#fff', { a: 'middle', sh: C.pink, shd: 3 }) + GP.icon('play', 202, 569, 4, { '#': C.green });
    // high scores: the gang
    sc += PX('HIGH SCORES', 400, 624, 3, C.yellow, { a: 'middle' });
    sc += `<path d="M150,654 H650" stroke="${C.pink}" stroke-width="3" stroke-dasharray="6 6"/>`;
    const rows = [['1ST', 'makku', '99999', 'crown', { '#': C.gold }], ['2ND', 'tadka', '88420', 'flame', { '#': C.red, a: C.yellow }], ['3RD', 'dhamaka', '77700', 'star', { '#': C.gold }],
      ['4TH', 'jugaad', '65535', 'leaf', { '#': C.lime, g: '#2FCB5F' }], ['5TH', 'chillu', 'AFK', 'controller', { o: C.green, w: INK, a: C.pink }]];
    const cols = [C.yellow, C.orange, C.violet, C.lime, C.green];
    rows.forEach(([rk, who, pts, ic, icc], i) => {
      const y = 668 + i * 31, fl = GP.flavour(who), nm = GP.M[who].name;
      const ty = y + 19, ro = { f: 'pixel', s: 24, wt: 400 };
      sc += T(rk, 120, ty, { ...ro, c: i ? '#fff' : C.yellow });
      sc += GP.mascotBadge(who, 208, y + 10, 14, { bg: fl.bg === C.bottle ? C.lime : fl.bg, dy: 128, sw: 2.5 });
      sc += T(nm, 234, ty, { ...ro, c: cols[i] });
      sc += `<path d="M${234 + nm.length * 19 + 8},${y + 18} H${614 - pts.length * 19 - 10}" stroke="#fff" stroke-width="3" stroke-dasharray="3 6" opacity=".45"/>`;
      sc += T(pts, 614, ty, { ...ro, c: pts === 'AFK' ? C.green : '#fff', a: 'end' });
      sc += GP.icon(ic, 632, y - 1, 2.4, icc);
    });
    sc += `<rect x="${SX}" y="${SY}" width="${SW}" height="${SH}" fill="url(#gp-scan)"/><rect x="${SX}" y="${SY}" width="${SW}" height="${SH}" fill="url(#${id}vg)"/>`;
    sc += `<path d="M${SX + 20},${SY + 34} Q${SX + 200},${SY + 4} ${SX + 430},${SY + 20} L${SX + 380},${SY + 96} Q${SX + 180},${SY + 74} ${SX + 26},${SY + 118}Z" fill="#fff" opacity=".05"/>`;
    s += `<g clip-path="url(#${id}c)">${sc}</g>`;
    // control deck: joystick + five flavour buttons
    s += `<path d="M40,888 H760 L786,1060 H14Z" fill="#2B0F73" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M44,892 H756 L759,908 H41Z" fill="${C.pink}" opacity=".55"/>`;
    s += `<ellipse cx="128" cy="1004" rx="58" ry="18" fill="${INK}"/><rect x="122" y="944" width="12" height="60" fill="#9AA0AE" stroke="${INK}" stroke-width="3"/><circle cx="128" cy="936" r="30" fill="${C.red}" stroke="${INK}" stroke-width="5"/><ellipse cx="117" cy="925" rx="10" ry="6" fill="#fff" opacity=".7"/>`;
    s += T('SELECT YOUR FLAVOUR', 490, 936, { f: 'pixel', s: 14, c: C.cream, a: 'middle', ls: 1 });
    const btn = [C.yellow, C.orange, C.green, C.violet, C.lime], lab = ['SALTED', 'PERI', 'ONION', 'CHEESE', 'MINT'];
    btn.forEach((col, i) => {
      const x = 290 + i * 100;
      s += `<ellipse cx="${x}" cy="990" rx="32" ry="20" fill="${INK}"/><ellipse cx="${x}" cy="982" rx="32" ry="20" fill="${col}" stroke="${INK}" stroke-width="5"/><ellipse cx="${x - 9}" cy="975" rx="10" ry="5" fill="#fff" opacity=".6"/>`;
      s += T(lab[i], x, 1036, { f: 'pixel', s: 11, c: '#fff', a: 'middle' });
    });
    // headline band
    s += T('INSERT CRUNCH TO CONTINUE.', 400, 1142, { f: 'head', s: 82, c: C.yellow, a: 'middle', sc: INK, sw: 8, ex: 5, exc: INK, tl: 716 });
    s += T('1 BAG = 1 CREDIT  ·  [VENUE]  ·  [DATE]  ·  @gullypop.in', 400, 1180, { f: 'pixel', s: 14, c: C.cream, a: 'middle' });
    return GP.svg(W, H, s, { label: 'Retro arcade poster: a GULLY POP arcade cabinet with the logo on a lit marquee, a CRT title screen for "Makhana Mayhem" with PRESS START, pixel makhana sprites and a high-score table of the five characters, a control deck with five flavour buttons, and the headline INSERT CRUNCH TO CONTINUE.' });
  }

  /* ================= P02 UNDERGROUND STREETWEAR / XEROX (2:3) ================= */
  function pXerox() {
    const W = 800, H = 1200, id = GP.uid('xr');
    const X0 = 60, Y0 = 176, PW = 680, PH = 600;
    const PAPER = '#EFEBE3';
    let s = `<defs><filter id="${id}" filterUnits="userSpaceOnUse" x="${X0}" y="${Y0}" width="${PW}" height="${PH}" color-interpolation-filters="sRGB">
      <feColorMatrix in="SourceGraphic" type="matrix" values=".3 .59 .11 0 0  .3 .59 .11 0 0  .3 .59 .11 0 0  0 0 0 1 0" result="g"/>
      <feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="11" result="n"/>
      <feColorMatrix in="n" type="matrix" values="1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 1" result="nn"/>
      <feComposite in="g" in2="nn" operator="arithmetic" k1="0" k2="1" k3=".55" k4="-.28"/>
      <feComponentTransfer><feFuncR type="discrete" tableValues=".08 .94"/><feFuncG type="discrete" tableValues=".07 .92"/><feFuncB type="discrete" tableValues=".1 .89"/></feComponentTransfer>
    </filter>
    <radialGradient id="${id}v" cx=".52" cy=".4" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#EDEDED"/><stop offset=".82" stop-color="#8C8C8C"/><stop offset="1" stop-color="#1A1A1A"/></radialGradient></defs>`;
    s += `<rect width="${W}" height="${H}" fill="${PAPER}"/>`;
    // header: mono logo + issue copy
    s += GP.logoAt('mono', 40, 22, 132, { ink: INK, knock: PAPER });
    s += T('ISSUE 00 / THE UNIFORM DROP', 760, 56, { f: 'pixel', s: 15, c: INK, a: 'end' });
    s += T('ONE SIZE. FITS ALL MOODS.', 760, 80, { f: 'pixel', s: 13, c: INK, a: 'end' });
    s += T('ROASTED MAKHANA FROM THE POND', 760, 102, { f: 'pixel', s: 13, c: INK, a: 'end' });
    // the photocopied photo: Jugaad + a pouch, run through a threshold + toner noise filter
    let ph = `<rect x="${X0}" y="${Y0}" width="${PW}" height="${PH}" fill="url(#${id}v)"/>`;
    ph += put(GP.pouchFlavour(GP.flavour('mint')), 70, 520, 0.6, -14);
    ph += put(GP.mascot('jugaad', { expr: 'sideeye' }), 150, 120, 2.45);
    ph += GP.puff(640, 700, 34, { outline: 4, seed: 7 }) + GP.puff(700, 650, 24, { outline: 4, seed: 9 }) + GP.puff(596, 748, 22, { outline: 4, seed: 12 });
    s += `<g filter="url(#${id})">${ph}</g>`;
    // copier drum streaks
    s += `<rect x="232" y="${Y0}" width="2" height="${PH}" fill="${INK}" opacity=".25"/><rect x="611" y="${Y0}" width="1.4" height="${PH}" fill="${INK}" opacity=".18"/>`;
    // tape holding the photo
    s += GP.tape(28, 470, 90, 74, 'rgba(225,220,205,.78)') + GP.tape(686, 420, 90, -70, 'rgba(225,220,205,.78)');
    // ransom-note letters cut from the brand type kit
    const FONTS = ['sign', 'head', 'pixel', 'body', 'sign', 'tag', 'head'];
    const scrap = (ch, x, y, w, h, i, o = {}) => {
      const rnd = GP.rng(i * 37 + 5), rot = r1((rnd() - 0.5) * 12);
      const bg = o.bg || (i % 3 === 1 ? INK : '#fff'), fg = o.fg || (bg === INK ? '#fff' : INK);
      const f = o.f || FONTS[i % FONTS.length];
      const d = `M${r1(x + rnd() * 5)},${r1(y + rnd() * 5)} L${r1(x + w - rnd() * 5)},${r1(y + rnd() * 6)} L${r1(x + w - rnd() * 4)},${r1(y + h - rnd() * 5)} L${r1(x + rnd() * 6)},${r1(y + h - rnd() * 4)}Z`;
      const sz = h * (f === 'pixel' ? 0.62 : f === 'tag' ? 0.78 : 0.8);
      const to = { f, s: r1(sz), c: fg, a: 'middle', tl: r1(w * 0.7) };
      if (f === 'body') { to.wt = 900; to.w = 125; }
      return `<g transform="rotate(${rot} ${x + w / 2} ${y + h / 2})"><path d="${d}" fill="rgba(0,0,0,.28)" transform="translate(4 5)"/><path d="${d}" fill="${bg}"${bg === '#fff' ? ` stroke="${INK}" stroke-width="1"` : ''}/>${T(ch, x + w / 2, r1(y + h / 2 + sz * 0.36), to)}</g>`;
    };
    let x = 66;
    [['C', 104, 132], ['R', 96, 142], ['U', 108, 124], ['N', 100, 138], ['C', 104, 128], ['H', 112, 140]].forEach(([ch, w, h], i) => {
      s += scrap(ch, x, 124 + ((i * 17) % 21), w, h, i);
      x += w + 6;
    });
    // dymo label (the one colour)
    s += `<g transform="rotate(-4 560 718)"><rect x="452" y="692" width="236" height="54" rx="4" fill="${C.yellow}" stroke="${INK}" stroke-width="2"/>${T('IS THE', 570, 732, { f: 'pixel', s: 32, c: INK, a: 'middle', ls: 6 })}<circle cx="468" cy="719" r="4" fill="${INK}" opacity=".5"/></g>`;
    x = 64;
    [['U', 82], ['N', 84], ['I', 62], ['F', 82], ['O', 92], ['R', 84], ['M', 96], ['.', 44]].forEach(([ch, w], i) => {
      s += scrap(ch, x, 772 + ((i * 13) % 19), w, 116, i + 3, ch === 'O' ? { bg: C.yellow, fg: INK, f: 'sign' } : ch === 'M' ? { f: 'head' } : {});
      x += w + 4;
    });
    // body copy
    s += T('NO DRESS CODE. JUST MAKHANA.', 64, 958, { f: 'head', s: 46, c: INK, tl: 470 });
    s += GP.lines(['Five flavours, one fit. Pick up a bag at', '[Store name], [City] — [Date].'], 64, 990, 22, { f: 'body', s: 17, c: INK });
    // yellow sticker
    s += `<g transform="rotate(12 668 976)"><circle cx="668" cy="976" r="74" fill="${C.yellow}" stroke="${INK}" stroke-width="4"/>${T('POP', 668, 968, { f: 'head', s: 62, c: INK, a: 'middle' })}${T('KARO!', 668, 1016, { f: 'head', s: 46, c: INK, a: 'middle' })}</g>`;
    // tear-off tabs
    s += `<path d="M0,1062 H800" stroke="${INK}" stroke-width="2" stroke-dasharray="10 6"/>`;
    for (let i = 0; i < 10; i++) {
      const tx = i * 80;
      if (i === 6) { s += `<path d="M${tx},1062 L${tx + 80},1062 L${tx + 80},1072 L${tx + 64},1068 L${tx + 50},1074 L${tx + 34},1067 L${tx + 16},1073 L${tx},1068Z" fill="${PAPER}"/><rect x="${tx}" y="1072" width="80" height="128" fill="#BDB5A6"/>`; continue; }
      if (i) s += `<path d="M${tx},1062 V1200" stroke="${INK}" stroke-width="1.5" stroke-dasharray="6 5"/>`;
      s += `<g transform="rotate(-90 ${tx + 40} 1131)">${T('@gullypop.in', tx + 40, 1128, { f: 'pixel', s: 13, c: INK, a: 'middle' })}${T('POP KARO', tx + 40, 1146, { f: 'pixel', s: 10, c: INK, a: 'middle' })}</g>`;
    }
    // staples
    [[52, 22], [748, 22]].forEach(([sx, sy]) => (s += `<path d="M${sx - 14},${sy} H${sx + 14}" stroke="#6F6F78" stroke-width="4" stroke-linecap="round"/><path d="M${sx - 14},${sy - 1.5} H${sx + 14}" stroke="#DADAE2" stroke-width="1.2"/>`));
    s += grain(W, H, 0.3);
    return GP.svg(W, H, s, { label: 'Underground streetwear poster in photocopy style: Jugaad and a Mint Masala pouch xeroxed to harsh black and white, ransom-note letters cut from the brand fonts spelling CRUNCH IS THE UNIFORM, a yellow label and POP KARO sticker as the only colour, tape, staples and tear-off @gullypop.in tabs.' });
  }

  /* ================= P03 POP-ART COMIC (4:5) ================= */
  function pComic() {
    const W = 800, H = 1000, id = GP.uid('cm'), fl = GP.flavour('cheese');
    const A = [[24, 168], [392, 168], [392, 440], [24, 452]];
    const B = [[408, 168], [776, 168], [776, 428], [408, 439]];
    const Cc = [[24, 468], [776, 444], [776, 976], [24, 976]];
    let s = `<defs>${[A, B, Cc].map((p, i) => `<clipPath id="${id}${i}"><polygon points="${poly(p)}"/></clipPath>`).join('')}</defs>`;
    s += `<rect width="${W}" height="${H}" fill="#FFFBF0"/>`;
    // masthead
    s += `<rect x="24" y="20" width="752" height="132" fill="${C.yellow}"/>` + GP.halftone(24, 20, 752, 132, 12, C.orange, { dir: 'right', max: 4.2, op: 0.55 });
    s += `<rect x="24" y="20" width="752" height="132" fill="none" stroke="${INK}" stroke-width="5"/>`;
    s += GP.logoAt('compact', 34, 28, 360);
    s += T('COMICS', 384, 104, { f: 'head', s: 80, c: C.red, sc: INK, sw: 7, ex: 4, exc: INK });
    s += T('THE CRUNCH THAT CHANGED EVERYTHING!', 46, 138, { f: 'pixel', s: 13, c: INK });
    s += `<rect x="646" y="32" width="116" height="108" fill="#fff" stroke="${INK}" stroke-width="4"/>${T('NO.', 704, 56, { f: 'pixel', s: 13, c: INK, a: 'middle' })}${T('04', 704, 108, { f: 'sign', s: 50, c: C.purple, a: 'middle' })}${T('[PRICE]', 704, 130, { f: 'pixel', s: 11, c: INK, a: 'middle' })}`;
    // panel A — the pack arrives
    let a = `<rect x="24" y="168" width="368" height="284" fill="${C.sky}"/>` + GP.halftone(24, 168, 368, 284, 14, '#fff', { dir: 'radial', max: 5.5, op: 0.75 });
    let fl1 = '';
    for (let i = 0; i < 44; i++) { const g = (i / 44) * Math.PI * 2; fl1 += `M${r1(258 + Math.cos(g) * 130)},${r1(318 + Math.sin(g) * 150)}L${r1(258 + Math.cos(g) * 460)},${r1(318 + Math.sin(g) * 460)}`; }
    a += `<path d="${fl1}" stroke="${INK}" stroke-width="2.4" opacity=".55"/>`;
    a += put(GP.pouchFlavour(fl), 168, 206, 0.55, -7);
    a += `<rect x="36" y="180" width="200" height="38" fill="${C.yellow}" stroke="${INK}" stroke-width="3"/>${T('MEANWHILE, IN THE GULLY...', 136, 206, { f: 'head', s: 21, c: INK, a: 'middle', w: 75, tl: 180 })}`;
    s += `<g clip-path="url(#${id}0)">${a}</g><polygon points="${poly(A)}" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`;
    // panel B — love at first sight
    let b = `<rect x="408" y="168" width="368" height="272" fill="${C.pink}"/>` + GP.halftone(408, 168, 368, 272, 12, C.red, { dir: 'down', max: 4.6, op: 0.5 });
    b += put(GP.mascot('dhamaka', { expr: 'wow' }), 476, 150, 1.5);
    b += GP.icon('heart', 724, 190, 3, { '#': C.red, sh: INK }) + GP.icon('heart', 742, 240, 2.2, { '#': '#fff', sh: INK });
    b += GP.bubble(420, 182, 188, 62, ['IS THAT...', 'CHEESE BLAST?!'], { tail: 'br', s: 21, lh: 22 });
    s += `<g clip-path="url(#${id}1)">${b}</g><polygon points="${poly(B)}" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`;
    // panel C — the bite
    let c = `<rect x="24" y="444" width="752" height="532" fill="${C.purple}"/>` + rays(290, 760, 22, 900, C.violet, { op: 0.75 });
    c += GP.halftone(24, 444, 752, 532, 16, C.pink, { dir: 'up', max: 6, op: 0.45 });
    c += put(GP.mascot('dhamaka', { expr: 'hype' }), 50, 470, 2.0);
    // crunch debris from the mouth
    let ml = '';
    [[-0.5, 120], [-0.25, 170], [0, 190], [0.22, 160], [0.45, 120]].forEach(([g, len]) => (ml += `M${r1(330 + Math.cos(g) * 40)},${r1(810 + Math.sin(g) * 40)}L${r1(330 + Math.cos(g) * len)},${r1(810 + Math.sin(g) * len)}`));
    c += `<path d="${ml}" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`;
    const pc = { outline: 4, roast: true, dust: fl.dust };
    c += GP.puff(408, 760, 26, { ...pc, seed: 31 }) + GP.puff(468, 836, 20, { ...pc, seed: 33 }) + GP.puff(392, 880, 15, { ...pc, seed: 35 }) + GP.puff(452, 712, 14, { ...pc, seed: 37 });
    [[500, 770, 7], [520, 870, 6], [430, 680, 5], [380, 830, 6], [540, 820, 5]].forEach(([x, y, r], i) => (c += `<path d="${GP.blob(x, y, r, i + 3, 0.45, 5)}" fill="#FFF1D6" stroke="${INK}" stroke-width="2.5"/>`));
    c += GP.bubble(492, 818, 264, 64, ['VOLUME BADHAO!'], { tail: 'l', s: 36, shadow: true });
    s += `<g clip-path="url(#${id}2)">${c}</g><polygon points="${poly(Cc)}" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`;
    // CRUNCH! breaks the panel border
    s += GP.burst(594, 590, 168, 14, C.red, { sc: INK, sw: 6, seed: 5, inner: 0.7 }) + GP.burst(594, 590, 126, 14, C.yellow, { seed: 9, inner: 0.74, rot: 0.2 });
    s += T('CRUNCH!', 594, 612, { f: 'sign', s: 64, c: C.red, a: 'middle', sc: INK, sw: 6, ex: 5, exc: INK, tl: 262, r: -9 });
    // narration box = headline
    s += `<rect x="46" y="900" width="452" height="62" fill="${INK}" transform="translate(5 5)"/><rect x="46" y="900" width="452" height="62" fill="${C.yellow}" stroke="${INK}" stroke-width="4"/>`;
    s += T('ONE BITE. WHOLE PLOT TWIST.', 272, 946, { f: 'head', s: 44, c: INK, a: 'middle', tl: 416 });
    s += grain(W, H, 0.1);
    return GP.svg(W, H, s, { label: 'Pop-art comic poster: a GULLY POP COMICS masthead, a panel of the Cheese Blast pack on Ben-Day dots, Dhamaka with heart eyes asking "Is that... Cheese Blast?!", and a big panel where Dhamaka bites, makhana flies, a CRUNCH! burst breaks the border and the caption reads ONE BITE. WHOLE PLOT TWIST.' });
  }

  /* ================= P04 MINIMAL LUXURY (2:3) ================= */
  function pLux() {
    const W = 800, H = 1200, R = GP.RAW, F = R.forest, id = GP.uid('lx');
    let s = `<defs><radialGradient id="${id}" cx=".5" cy=".36" r=".85"><stop offset="0" stop-color="#FBF6EC"/><stop offset="1" stop-color="#EADFC9"/></radialGradient></defs>`;
    s += `<rect width="${W}" height="${H}" fill="url(#${id})"/>` + grain(W, H, 0.1);
    s += `<rect x="36" y="36" width="728" height="1128" fill="none" stroke="${F}" stroke-width="1" opacity=".55"/>`;
    [[36, 36], [764, 36], [36, 1164], [764, 1164]].forEach(([x, y]) => (s += `<path d="M${x - 12},${y} H${x + 12} M${x},${y - 12} V${y + 12}" stroke="${F}" stroke-width=".8"/>`));
    // top: mono logo + index
    s += GP.logoAt('mono', 66, 66, 84, { ink: F, knock: R.cream });
    s += T('No.00 — THE SOURCE', 734, 84, { f: 'pixel', s: 10, c: F, a: 'end', ls: 1.5 });
    s += T('Raw Makhana', 734, 106, { f: 'reserve', s: 16, c: F, a: 'end', ital: true });
    // the single perfect makhana, hung like a moon
    s += `<circle cx="400" cy="430" r="156" fill="none" stroke="${F}" stroke-width=".8" opacity=".5"/>`;
    s += `<ellipse cx="404" cy="540" rx="62" ry="8" fill="${F}" opacity=".14" filter="url(#gp-blur2)"/>`;
    const hero = GP.puff(400, 430, 82, { seed: 21, patches: 3 });
    s += hero + `<g filter="url(#gp-macro)" opacity=".4">${hero}</g>`;
    s += `<path d="M560,430 H604" stroke="${F}" stroke-width=".8"/>` + T('Fig. 1', 612, 426, { f: 'reserve', s: 15, c: F, ital: true }) + T('one makhana,', 612, 444, { f: 'reserve', s: 13, c: F, ital: true }) + T('as found.', 612, 460, { f: 'reserve', s: 13, c: F, ital: true });
    // floor + pack
    s += `<path d="M150,912 H650" stroke="${F}" stroke-width="1"/>`;
    s += put(GP.pouch(GP.rawFront(), { shadow: false }), 320, 912 - 438 * 0.5, 0.5);
    s += `<ellipse cx="400" cy="912" rx="76" ry="4" fill="${F}" opacity=".25" filter="url(#gp-blur2)"/>`;
    // type
    s += T('Say less.', 400, 1004, { f: 'reserve', s: 62, c: F, a: 'middle' });
    s += T('RAW MAKHANA  ·  FROM THE POND', 400, 1044, { f: 'body', s: 12, c: F, a: 'middle', ls: 4, wt: 600 });
    s += T('Phool makhana, as it comes.  [Price]  ·  [Store name]', 400, 1070, { f: 'reserve', s: 13, c: F, a: 'middle', ital: true });
    s += T('GULLY POP  ·  PHOOL ATTITUDE, QUIETLY.', 400, 1132, { f: 'pixel', s: 9, c: F, a: 'middle', ls: 2 });
    return GP.svg(W, H, s, { label: 'Minimal luxury poster on warm cream: a single makhana floating like a moon inside a hairline circle, a small Raw Makhana pouch standing on a fine floor line far below, and the small serif headline Say less.' });
  }

  /* ================= P05 GRAFFITI WALL (3:2) ================= */
  function pWall() {
    const W = 1200, H = 800, id = GP.uid('wl');
    let s = `<defs><pattern id="${id}" width="64" height="56" patternUnits="userSpaceOnUse"><rect width="64" height="56" fill="#93695B"/><path d="M0,1 H64 M0,29 H64 M1,0 V28 M33,28 V56" stroke="#5E4740" stroke-width="3"/></pattern>
      <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".25"/><stop offset=".3" stop-color="#000" stop-opacity="0"/><stop offset=".85" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient></defs>`;
    s += `<rect width="${W}" height="712" fill="url(#${id})"/>`;
    const rnd = GP.rng(17);
    for (let j = 0; j < 26; j++) for (let i = 0; i < 20; i++) {
      if (rnd() > 0.14) continue;
      const bx = i * 64 + (j % 2 ? 32 : 0) + 3, by = j * 28 + 3;
      s += `<rect x="${bx}" y="${by}" width="58" height="23" fill="${rnd() > 0.5 ? '#000' : '#fff'}" opacity="${r1(0.06 + rnd() * 0.08)}"/>`;
    }
    s += `<rect width="${W}" height="712" fill="url(#${id}g)"/>`;
    // throw-up (top left)
    s += GP.spray(150, 130, 120, C.pink, { op: 0.7 });
    s += T('POP', 150, 178, { f: 'sign', s: 112, c: '#ECECF0', a: 'middle', sc: INK, sw: 12, ex: 7, exc: C.purple, r: -7, tl: 270 });
    // Makku mural
    s += GP.spray(172, 474, 150, C.yellow, { op: 0.55 });
    s += `<circle cx="172" cy="474" r="138" fill="${C.yellow}" stroke="${INK}" stroke-width="6"/>` + GP.drips(70, 590, 200, C.yellow, 4, { len: 40, dw: 5, n: 6 });
    s += `<circle cx="172" cy="474" r="138" fill="url(#gp-ht-orange)" opacity=".5"/>`;
    s += `<g filter="url(#gp-rough)">${put(GP.mascot('makku', { expr: 'hype' }), 46, 318, 1.05)}</g>`;
    // piece: the primary logo, sprayed
    s += GP.spray(590, 270, 240, C.purple, { op: 0.9 }) + GP.spray(440, 220, 130, C.pink, { op: 0.65 }) + GP.spray(760, 330, 120, C.green, { op: 0.55 });
    s += GP.drips(360, 252, 470, C.yellow, 12, { len: 46, dw: 6, n: 9, sc: INK, sw: 3 });
    s += `<g filter="url(#gp-rough)">${GP.logoAt('primary', 306, 92, 576)}</g>`;
    s += GP.drips(392, 438, 110, C.orange, 7, { len: 50, dw: 7, n: 3, sc: INK, sw: 3 }) + GP.drips(706, 438, 112, C.orange, 9, { len: 40, dw: 7, n: 3, sc: INK, sw: 3 });
    s += GP.drips(540, 446, 110, '#FFF1D6', 5, { len: 34, dw: 6, n: 3, sc: INK, sw: 3 });
    s += GP.sparkle(880, 120, 26, '#fff') + GP.sparkle(330, 112, 16, '#fff') + GP.sparkle(860, 420, 12, '#fff');
    // headline as roller letters
    s += GP.spray(590, 596, 160, C.orange, { op: 0.35 });
    s += GP.drips(380, 640, 420, '#fff', 21, { len: 30, dw: 4, n: 8 });
    s += T('ALL CITY CRUNCH.', 590, 640, { f: 'head', s: 128, c: '#fff', a: 'middle', sc: INK, sw: 10, ex: 7, exc: C.purple, tl: 560 });
    // wheat-pasted pack poster (top right)
    let wp = `<rect x="0" y="0" width="210" height="296" fill="${C.yellow}"/><rect width="210" height="296" fill="url(#gp-ht-orange)" opacity=".35"/>`;
    wp += T('POP KARO!', 105, 52, { f: 'head', s: 48, c: INK, a: 'middle', tl: 180 });
    wp += put(GP.pouchFlavour(GP.flavour('classic')), 35, 66, 0.44);
    wp += T('@gullypop.in', 105, 284, { f: 'pixel', s: 11, c: INK, a: 'middle' });
    wp += `<path d="M0,96 Q60,92 120,99 T210,94 M30,0 Q34,140 26,296 M0,210 Q90,204 210,214" stroke="#fff" stroke-width="2.5" opacity=".45" fill="none"/>`;
    wp += `<path d="M170,296 L210,252 L210,296Z" fill="#93695B"/><path d="M170,296 L210,252" stroke="#fff" stroke-width="3" opacity=".8"/>`;
    s += `<g transform="translate(948 52) rotate(3)"><rect x="4" y="5" width="210" height="296" fill="#000" opacity=".25"/>${wp}<rect width="210" height="296" fill="#fff" opacity=".1"/></g>`;
    // Chillu mural (right)
    s += GP.spray(1064, 528, 130, C.green, { op: 0.6 });
    s += `<g filter="url(#gp-rough)">${put(GP.mascot('chillu', { expr: 'chill' }), 950, 378, 0.95)}</g>`;
    // tags
    s += T('phool', 46, 300, { f: 'tag', s: 44, c: '#fff', r: -9 });
    s += T('OG', 300, 308, { f: 'tag', s: 48, c: C.yellow, sc: INK, sw: 4, r: -8 });
    s += T('pop karo', 862, 698, { f: 'tag', s: 34, c: C.pink, r: -5 });
    s += T('@gullypop.in', 30, 698, { f: 'tag', s: 30, c: INK, r: -3 });
    s += T('gg', 1150, 380, { f: 'tag', s: 40, c: C.green, sc: INK, sw: 3, r: 8 });
    s += T('dbg', 890, 470, { f: 'tag', s: 34, c: INK, r: -12 });
    // pavement
    s += `<rect y="712" width="${W}" height="88" fill="#4B4845"/><rect y="712" width="${W}" height="12" fill="#6E6A65"/><path d="M0,712 H${W}" stroke="${INK}" stroke-width="3"/>`;
    s += GP.puff(380, 760, 16, { outline: 3, roast: true, seed: 4 }) + GP.puff(410, 772, 12, { outline: 3, roast: true, seed: 6 }) + GP.puff(760, 768, 14, { outline: 3, roast: true, seed: 8 });
    s += `<g transform="rotate(-78 1080 760)"><rect x="1040" y="740" width="80" height="40" rx="6" fill="${C.pink}" stroke="${INK}" stroke-width="4"/><rect x="1120" y="748" width="14" height="24" rx="3" fill="#C9CDD6" stroke="${INK}" stroke-width="3"/><rect x="1134" y="755" width="7" height="10" fill="${INK}"/>${T('GP', 1080, 768, { f: 'sign', s: 18, c: '#fff', a: 'middle' })}</g>`;
    s += grain(W, H, 0.22);
    return GP.svg(W, H, s, { label: 'Graffiti wall poster: a brick wall with the GULLY POP primary logo sprayed big with drips over purple and pink spray clouds, a chrome POP throw-up, tags, Makku and Chillu painted as murals, a wheat-pasted POP KARO pack poster, and roller letters reading ALL CITY CRUNCH above the pavement.' });
  }

  /* ================= P06 CHARACTER-LED: TADKA (4:5) ================= */
  function pTadka() {
    const W = 800, H = 1000, fl = GP.flavour('peri');
    const cid = GP.uid('tk');
    let s = `<defs><clipPath id="${cid}"><polygon points="-50,-300 850,-300 850,810 -50,872"/></clipPath></defs><rect width="${W}" height="${H}" fill="${C.orange}"/>` + rays(520, 360, 22, 1100, C.red, { op: 0.5 });
    s += GP.halftone(0, 540, 800, 460, 14, C.yellow, { dir: 'up', max: 5, op: 0.5 });
    // heat shimmer + pixel heat
    s += GP.squiggle(60, 240, 120, C.yellow, { amp: 5, step: 16, w: 5 }) + GP.squiggle(80, 270, 90, C.yellow, { amp: 5, step: 16, w: 5 });
    s += GP.icon('flame', 54, 330, 5, { '#': C.red, a: C.yellow, sh: INK }) + GP.icon('chili', 120, 410, 4, { '#': C.red, sh: INK }) + GP.icon('flame', 30, 470, 3.4, { '#': C.yellow, a: C.red, sh: INK });
    // Tadka owns the frame: flame off the top, bandana off the side
    s += `<g clip-path="url(#${cid})">${put(GP.mascot('tadka', { expr: 'rage' }), 70, -94, 3.7)}</g>`;
    // logo + side label
    s += GP.logoAt('compact', 30, 26, 300, { face: C.yellow, pop: '#fff' });
    s += `<g transform="rotate(-90 26 430)">${T('NO.02 · PERI PERI · TADKA, THE REBEL', 26, 434, { f: 'pixel', s: 13, c: INK, a: 'middle' })}</g>`;
    // headline = catchphrase
    s += T('THANDA?', 40, 764, { f: 'head', s: 262, c: C.yellow, sc: INK, sw: 12, ex: 10, exc: INK, tl: 420 });
    s += `<g transform="rotate(-4 400 850)"><rect x="-40" y="780" width="880" height="122" fill="${INK}"/>${T('NEVER HEARD OF HER.', 40, 872, { f: 'head', s: 92, c: C.cream, tl: 540 })}</g>`;
    s += put(GP.pouchFlavour(fl), 606, 704, 0.46, 10);
    s += GP.sticker(44, 926, 160, 34, T('POP KARO!', 124, 950, { f: 'pixel', s: 17, c: INK, a: 'middle' }), { fill: C.yellow, rad: 6, border: 4, r: -3 });
    s += T('PERI PERI ROASTED MAKHANA', 236, 952, { f: 'pixel', s: 13, c: INK });
    return GP.svg(W, H, s, { label: 'Character-led poster: Tadka, the flame-mohawk rebel, cropped huge so his flames leave the top of the sheet, angry grin, with his catchphrase THANDA? NEVER HEARD OF HER. in giant yellow type and an ink band, and a small Peri Peri pouch.' });
  }

  /* ================= P07 GIANT TYPOGRAPHY: MOOD. (4:5) ================= */
  function pType() {
    const W = 800, H = 1000;
    const oFace = (cx, cy, r, flip) => {
      const g = GP.puffO(cx, cy, r, { sw: r * 0.1, sh: INK, shd: r * 0.07 });
      return flip ? `<g transform="translate(${2 * cx} 0) scale(-1 1)">${g}</g>` : g;
    };
    let s = `<rect width="${W}" height="${H}" fill="${C.yellow}"/>` + grain(W, H, 0.12);
    const big = { f: 'head', s: 600, c: INK };
    s += T('M', 22, 478, { ...big, tl: 350 });
    s += oFace(588, 268, 190, true);
    s += oFace(214, 720, 190);
    s += T('D', 424, 930, { ...big, tl: 296 });
    s += GP.puff(758, 902, 28, { outline: 5, seed: 4 });
    s += T('MOOD (n.): a bag of makhana, any time after 4 pm.', 24, 974, { f: 'body', s: 15, c: INK, wt: 600 });
    s += GP.logoAt('compact', 600, 948, 176, { spark: false });
    return GP.svg(W, H, s, { label: 'Giant typography poster: the word MOOD. set edge to edge in black compressed type on yellow, stacked MO over OD, with both Os drawn as the logo\'s makhana-with-a-face and a raw makhana puff as the full stop.' });
  }

  /* ================= P08 PRODUCT EXPLOSION (4:5) ================= */
  function pBlast() {
    const W = 800, H = 1000, id = GP.uid('bl'), fl = GP.flavour('cream');
    const cx = 404, cy = 382;
    const TP = [[18, 36], [40, 46], [66, 34], [92, 45], [118, 35], [146, 46], [170, 34], [196, 45], [222, 35], [248, 46], [274, 34], [300, 45]];
    const TEAR = TP.map(([x, y]) => `L${x},${y}`).join(' '), TEAR_R = TP.slice().reverse().map(([x, y]) => `L${x},${y}`).join(' ');
    let s = `<defs><radialGradient id="${id}bg" cx="${cx / W}" cy="${cy / H}" r=".75"><stop offset="0" stop-color="#4A22B0"/><stop offset=".45" stop-color="#22105A"/><stop offset="1" stop-color="#0D0A18"/></radialGradient>
      <radialGradient id="${id}gl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${C.lime}" stop-opacity=".85"/><stop offset=".5" stop-color="${C.green}" stop-opacity=".25"/><stop offset="1" stop-color="${C.green}" stop-opacity="0"/></radialGradient>
      <clipPath id="${id}lo"><path d="M-10,42 ${TEAR} L330,40 V470 H-10Z"/></clipPath></defs>`;
    s += `<rect width="${W}" height="${H}" fill="url(#${id}bg)"/>` + rays(cx, cy, 36, 1100, C.green, { op: 0.09 });
    s += `<ellipse cx="${cx}" cy="${cy}" rx="300" ry="260" fill="url(#${id}gl)"/>`;
    // particles + motion streaks + puffs (radial)
    const rnd = GP.rng(77);
    let streak = '', far = '', near = '', dg = '', dw = '';
    const pf = { roast: true, dust: fl.dust, dustN: 14 };
    for (let i = 0; i < 260; i++) {
      const a = -Math.PI / 2 + (rnd() - 0.5) * Math.PI * 1.7, d = 40 + rnd() * 560, r = 1 + rnd() * 3.2;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.92;
      const p = `M${r1(x - r)},${r1(y)}a${r1(r)},${r1(r)} 0 1,0 ${r1(r * 2)},0a${r1(r)},${r1(r)} 0 1,0 ${r1(-r * 2)},0`;
      if (rnd() > 0.45) dg += p; else dw += p;
    }
    for (let i = 0; i < 34; i++) {
      const a = -Math.PI / 2 + (rnd() - 0.5) * Math.PI * 1.55, d = 120 + rnd() * 420;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.92, r = 10 + d * 0.06 + rnd() * 10;
      const ux = Math.cos(a), uy = Math.sin(a), tx = cx + ux * d * 0.42, ty = cy + uy * d * 0.42 * 0.92;
      streak += `M${r1(tx)},${r1(ty)}L${r1(x - uy * r * 0.85)},${r1(y + ux * r * 0.85)}L${r1(x + uy * r * 0.85)},${r1(y - ux * r * 0.85)}Z`;
      const pp = GP.puff(r1(x), r1(y), r1(r), { ...pf, seed: 300 + i, shadow: false });
      if (r < 22) far += pp; else near += pp;
    }
    s += `<path d="${streak}" fill="#FFF3DA" opacity=".28" filter="url(#gp-blur2)"/>`;
    s += `<path d="${dg}" fill="${C.green}" opacity=".85"/><path d="${dw}" fill="#FFF8E6" opacity=".8"/>`;
    s += `<g filter="url(#gp-blur2)" opacity=".85">${far}</g>`;
    // the pack, torn
    const pack = GP.pouchFlavour(fl);
    s += put(`<g clip-path="url(#${id}lo)">${pack}</g><path d="M4,42 ${TEAR} L316,42 L314,50 Q160,57 6,50Z" fill="#120E10"/>`, 248, 360, 0.95, -6);
    // the torn-off seal strip, flying out right
    const sd = `M0,6 Q0,0 8,0 H312 Q320,0 320,6 V40 ${TEAR_R} L0,42Z`;
    const strip = `<defs><clipPath id="${id}st"><path d="${sd}"/></clipPath></defs><path d="${sd}" fill="${fl.shade}"/><g clip-path="url(#${id}st)">` +
      GP.checker(0, 30, 320, 10, 5, INK, '#fff') + `<rect width="320" height="30" fill="url(#gp-crimp)"/></g>` + GP.pix('TEAR - OPEN - POP', 160, 11, 1.3, INK, { a: 'middle' }) + `<path d="${sd}" fill="none" stroke="${INK}" stroke-width="2"/>`;
    s += put(strip, 528, 236, 0.95, 18);
    s += GP.puff(356, 352, 17, { ...pf, seed: 11 }) + GP.puff(448, 340, 15, { ...pf, seed: 13 });
    s += `<g filter="url(#gp-macro)">${near}</g>`;
    s += GP.sparkle(612, 250, 22, '#fff') + GP.sparkle(180, 520, 14, C.lime) + GP.sparkle(690, 600, 12, '#fff');
    // headline
    s += T('ZERO TO CRUNCH', 400, 130, { f: 'head', s: 128, c: '#fff', a: 'middle', sc: INK, sw: 8, ex: 6, exc: C.green, tl: 724 });
    s += T('IN ONE TEAR.', 400, 230, { f: 'head', s: 104, c: C.green, a: 'middle', sc: INK, sw: 8, ex: 5, exc: INK, tl: 470 });
    // sign-off band
    s += `<rect y="852" width="${W}" height="148" fill="${INK}" opacity=".88"/>`;
    s += GP.logoAt('compact', 34, 886, 300);
    s += T('CREAM & ONION', 766, 924, { f: 'head', s: 50, c: C.green, a: 'end' });
    s += T('ROASTED MAKHANA · TEAR · OPEN · POP', 766, 956, { f: 'pixel', s: 13, c: C.cream, a: 'end' });
    return GP.svg(W, H, s, { label: 'Product explosion poster: the Cream and Onion pouch tears open at its top band and roasted makhana, green seasoning and the torn strip burst out radially with motion streaks against a deep purple glow, under the headline ZERO TO CRUNCH IN ONE TEAR.' });
  }

  /* ================= P09 FOLK-ART POND PAINTING (4:5) ================= */
  function pFolk() {
    const W = 800, H = 1000, PAP = '#F5E6C4', id = GP.uid('mt');
    const RED = C.red, GOLD = C.gold, PINK = C.pink, GRN = C.forest;
    const flower = (x, y, r, col) => {
      let p = '';
      for (let i = 0; i < 5; i++) { const g = (i / 5) * Math.PI * 2 - Math.PI / 2; p += `<circle cx="${r1(x + Math.cos(g) * r)}" cy="${r1(y + Math.sin(g) * r)}" r="${r1(r * 0.62)}" fill="${col}" stroke="${INK}" stroke-width="1.4"/>`; }
      return p + `<circle cx="${x}" cy="${y}" r="${r1(r * 0.5)}" fill="${GOLD}" stroke="${INK}" stroke-width="1.4"/>`;
    };
    let s = `<rect width="${W}" height="${H}" fill="${PAP}"/>` + grain(W, H, 0.14);
    // painted border: red band, sawtooth between double lines
    const X = 24, Y = 24, BW = 752, BH = 776, b = 30;
    s += `<rect x="${X}" y="${Y}" width="${BW}" height="${BH}" fill="${RED}" stroke="${INK}" stroke-width="3"/>`;
    let saw = '';
    const st = 26;
    for (let i = X + 4; i + st <= X + BW - 4; i += st) saw += `M${i},${Y + b - 4}L${i + st / 2},${Y + 5}L${i + st},${Y + b - 4}Z M${i},${Y + BH - b + 4}L${i + st / 2},${Y + BH - 5}L${i + st},${Y + BH - b + 4}Z `;
    for (let j = Y + 4; j + st <= Y + BH - 4; j += st) saw += `M${X + b - 4},${j}L${X + 5},${j + st / 2}L${X + b - 4},${j + st}Z M${X + BW - b + 4},${j}L${X + BW - 5},${j + st / 2}L${X + BW - b + 4},${j + st}Z `;
    s += `<path d="${saw}" fill="${GOLD}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`;
    s += `<rect x="${X + b}" y="${Y + b}" width="${BW - 2 * b}" height="${BH - 2 * b}" fill="${PAP}" stroke="${INK}" stroke-width="3"/>`;
    s += `<rect x="${X + b + 8}" y="${Y + b + 8}" width="${BW - 2 * b - 16}" height="${BH - 2 * b - 16}" fill="none" stroke="${INK}" stroke-width="1.6"/><rect x="${X + b + 14}" y="${Y + b + 14}" width="${BW - 2 * b - 28}" height="${BH - 2 * b - 28}" fill="none" stroke="${INK}" stroke-width=".9"/>`;
    let dots = '';
    for (let i = X + b + 30; i < X + BW - b - 20; i += 16) dots += `M${i},${Y + b + 11}h.1M${i},${Y + BH - b - 11}h.1`;
    s += `<path d="${dots}" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/>`;
    // sun with a face
    const sx = 400, sy = 174, sr = 52;
    let sun = '';
    for (let i = 0; i < 16; i++) {
      const g = (i / 16) * Math.PI * 2, g0 = g - Math.PI / 16, g1 = g + Math.PI / 16, L = sr + (i % 2 ? 28 : 42);
      const p = (ang, rr) => `${r1(sx + Math.cos(ang) * rr)},${r1(sy + Math.sin(ang) * rr)}`;
      sun += `<path d="M${p(g0, sr + 4)}L${p(g, L)}L${p(g1, sr + 4)}Z" fill="${i % 2 ? RED : GOLD}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M${p(g, sr + 10)}L${p(g, L - 10)}" stroke="${INK}" stroke-width="1.1"/>`;
    }
    sun += `<circle cx="${sx}" cy="${sy}" r="${sr + 6}" fill="${RED}" stroke="${INK}" stroke-width="2.4"/><circle cx="${sx}" cy="${sy}" r="${sr}" fill="${GOLD}" stroke="${INK}" stroke-width="2.4"/><circle cx="${sx}" cy="${sy}" r="${sr - 7}" fill="none" stroke="${INK}" stroke-width="1"/>`;
    const eye = (x) => `<path d="M${x - 15},${sy - 6} Q${x},${sy - 19} ${x + 15},${sy - 6} Q${x},${sy + 4} ${x - 15},${sy - 6}Z" fill="#fff" stroke="${INK}" stroke-width="2"/><circle cx="${x + 2}" cy="${sy - 7}" r="4.6" fill="${INK}"/><path d="M${x - 17},${sy - 20} Q${x},${sy - 30} ${x + 18},${sy - 19}" fill="none" stroke="${INK}" stroke-width="2.2"/>`;
    sun += eye(sx - 20) + eye(sx + 20) + `<path d="M${sx},${sy - 12} Q${sx - 7},${sy + 10} ${sx + 4},${sy + 11}" fill="none" stroke="${INK}" stroke-width="2"/>`;
    sun += `<path d="M${sx - 13},${sy + 24} Q${sx},${sy + 17} ${sx + 13},${sy + 24} Q${sx},${sy + 33} ${sx - 13},${sy + 24}Z" fill="${RED}" stroke="${INK}" stroke-width="1.6"/>`;
    sun += `<circle cx="${sx - 32}" cy="${sy + 14}" r="6" fill="none" stroke="${RED}" stroke-width="2" stroke-dasharray="2 2"/><circle cx="${sx + 32}" cy="${sy + 14}" r="6" fill="none" stroke="${RED}" stroke-width="2" stroke-dasharray="2 2"/>`;
    s += sun;
    // corner lotuses, parrots facing the sun, flowers in the gaps
    s += folkLotus(128, 186, 1.1, INK, PINK) + folkLotus(672, 186, 1.1, INK, PINK);
    const parrot = (x, y, k, flip) => `<g transform="translate(${x} ${y}) scale(${flip ? -k : k} ${k})">
      <path d="M-18,10 L-74,40 L-66,28 L-80,30 L-24,2Z" fill="${GOLD}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M-20,12 L-62,40" stroke="${INK}" stroke-width="1.2"/>
      <path d="M-26,6 Q-12,-22 18,-18 Q36,-12 34,6 Q28,26 4,28 Q-18,28 -26,6Z" fill="${C.green}" stroke="${INK}" stroke-width="2.4"/>
      <path d="M-16,6 Q2,-10 22,0 Q8,18 -16,6Z" fill="${GRN}" stroke="${INK}" stroke-width="1.8"/><path d="M-8,6 L10,2 M-4,10 L14,6" stroke="${C.lime}" stroke-width="1.2"/>
      <circle cx="30" cy="-16" r="13" fill="${C.green}" stroke="${INK}" stroke-width="2.4"/><path d="M21,-4 Q30,2 41,-7" fill="none" stroke="${RED}" stroke-width="2.6"/>
      <path d="M40,-21 Q57,-18 49,-2 Q45,-9 39,-9Z" fill="${RED}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="32" cy="-18" r="4.4" fill="#fff" stroke="${INK}" stroke-width="1.4"/><circle cx="33" cy="-18" r="2" fill="${INK}"/>
      <path d="M-2,28 L-4,38 M8,27 L8,37" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/></g>`;
    s += parrot(236, 214, 1.05) + parrot(564, 214, 1.05, true);
    [[226, 96, PINK], [574, 96, PINK], [110, 306, GOLD], [690, 306, GOLD], [300, 300, RED], [500, 300, RED], [96, 540, PINK], [704, 540, PINK], [252, 520, GOLD], [548, 520, GOLD]].forEach(([x, y, c]) => (s += flower(x, y, 8.5, c)));
    // paired fish flanking the pack: double outline, scales, gills, striped fins
    const mFish = (x, y, k, flip, body, fin) => {
      let sc = '';
      for (let c = 0; c < 5; c++) for (let r = -1; r <= 1; r++) sc += `M${-36 + c * 14 + (r ? 7 : 0)},${r * 11 - 5} q6,5 0,10`;
      return `<g transform="translate(${x} ${y}) scale(${flip ? -k : k} ${k})">
        <path d="M-56,0 L-92,-30 Q-80,0 -92,30Z" fill="${fin}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M-60,0 L-86,-20 M-60,0 L-84,0 M-60,0 L-86,20" stroke="${INK}" stroke-width="1.2"/>
        <path d="M-12,-25 Q2,-48 28,-22Z" fill="${fin}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M-2,-26 L4,-38 M8,-24 L14,-34" stroke="${INK}" stroke-width="1"/>
        <path d="M-6,24 Q6,42 22,21Z" fill="${fin}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M-60,0 Q-20,-36 40,-24 Q70,-16 82,0 Q70,16 40,24 Q-20,36 -60,0Z" fill="${body}" stroke="${INK}" stroke-width="2.6"/>
        <path d="M-50,0 Q-16,-27 38,-18 Q62,-11 72,0 Q62,11 38,18 Q-16,27 -50,0Z" fill="none" stroke="${INK}" stroke-width="1.1"/>
        <path d="${sc}" fill="none" stroke="${INK}" stroke-width="1.2"/><path d="M38,-20 Q28,0 38,20 M45,-18 Q36,0 45,18" fill="none" stroke="${INK}" stroke-width="1.6"/>
        <circle cx="60" cy="-4" r="7.5" fill="#fff" stroke="${INK}" stroke-width="2"/><circle cx="61.5" cy="-4" r="3.4" fill="${INK}"/><path d="M82,0 L72,4" stroke="${INK}" stroke-width="1.6"/></g>`;
    };
    s += mFish(176, 400, 0.95, false, GOLD, RED) + mFish(624, 400, 0.95, true, PINK, GOLD);
    s += folkFish(132, 476, 0.85, 8, INK, '#fff') + folkFish(668, 476, 0.85, 172, INK, '#fff');
    // the pack sits in an open water-lily, on its leaf
    let fan = '';
    for (let i = 0; i < 9; i++) {
      const a = -170 + i * 20, L = 196, w = 30;
      fan += `<g transform="translate(400 556) rotate(${a + 90})"><path d="M0,0 Q${-w},${-L * 0.55} 0,${-L} Q${w},${-L * 0.55} 0,0Z" fill="${i % 2 ? PINK : '#FFB8D2'}" stroke="${INK}" stroke-width="2.2"/><path d="M0,-12 Q${-w * 0.55},${-L * 0.52} 0,${-L * 0.84} Q${w * 0.55},${-L * 0.52} 0,-12Z" fill="none" stroke="${INK}" stroke-width="1"/><path d="M0,-22 V${-L * 0.74}" stroke="${INK}" stroke-width="1.4" stroke-dasharray="2 5"/></g>`;
    }
    s += fan;
    s += `<ellipse cx="400" cy="556" rx="124" ry="22" fill="${GRN}" stroke="${INK}" stroke-width="2.4"/><ellipse cx="400" cy="556" rx="110" ry="15" fill="none" stroke="${PAP}" stroke-width="1.2" stroke-dasharray="4 3"/>`;
    s += put(GP.pouchFlavour(GP.flavour('classic'), { shadow: false }), 320, 326, 0.5);
    // pond with the gang standing on makhana leaves
    const py = 594, ph = 176;
    s += `<rect x="78" y="${py}" width="644" height="${ph}" rx="20" fill="#57B9E3" stroke="${INK}" stroke-width="3"/><rect x="86" y="${py + 8}" width="628" height="${ph - 16}" rx="15" fill="none" stroke="${INK}" stroke-width="1.2"/>`;
    let wv = '';
    for (let j = 0; j < 4; j++) wv += GP.squiggle(100, py + 30 + j * 38, 600, '#fff', { amp: 4, step: 22, w: 2 });
    s += `<g opacity=".7">${wv}</g>`;
    s += folkLotus(130, 680, 0.62, INK, PINK) + folkLotus(670, 680, 0.62, INK, PINK);
    s += folkFish(318, 752, 0.5, 0, INK, GOLD) + folkFish(486, 752, 0.5, 180, INK, GOLD);
    [['makku', 196], ['tadka', 298], ['dhamaka', 400], ['chillu', 502], ['jugaad', 604]].forEach(([who, x], i) => {
      s += GP.makhanaLeaf(x, 718, 46, GRN);
      s += put(GP.mascot(who), x - 36, 718 - 82, 0.3);
    });
    // modern type outside the painted border
    s += T('FROM THE POND,', 32, 884, { f: 'head', s: 74, c: INK, tl: 420 });
    s += T('WITH ATTITUDE.', 32, 960, { f: 'head', s: 74, c: RED, tl: 420 });
    s += GP.logoAt('compact', 494, 836, 272);
    s += T('FOLK-ART EDITION · [ARTIST]', 766, 932, { f: 'pixel', s: 13, c: INK, a: 'end' });
    s += T('ROASTED MAKHANA · POND TO PACK', 766, 954, { f: 'pixel', s: 11, c: INK, a: 'end' });
    return GP.svg(W, H, s, { label: 'Hand-painted folk-art style poster: a red sawtooth double border, a sun with a painted face, lotuses and flowers, two large patterned fish flanking the Classic Salted pack on a leaf, and a blue pond where the five characters stand on makhana leaves; below the painting, modern type reads FROM THE POND, WITH ATTITUDE.' });
  }

  /* ================= P10 LIMITED-EDITION CONCEPT DROP (2:3) ================= */
  const LITCHI = { id: 'litchi', no: '06', name: 'Litchi Chaat', l1: 'LITCHI', l2: 'CHAAT', tag: 'SWEET. THEN SASSY.', tagL: ['SWEET.', 'THEN SASSY.'], mascot: 'jugaad',
    bg: '#FF6E9C', bg2: '#FFE3EC', fg: INK, hi: '#fff', acc: C.lime, dust: '#9E2446', shade: '#E2457A', desc: '' };
  function litchi(x, y, r, seed, peeled) {
    const hl = (k) => `<ellipse cx="${r1(x - r * 0.34)}" cy="${r1(y - r * 0.36)}" rx="${r1(r * 0.24)}" ry="${r1(r * 0.13)}" fill="#fff" opacity="${k}" transform="rotate(-30 ${r1(x - r * 0.34)} ${r1(y - r * 0.36)})"/>`;
    if (peeled) return `<path d="${GP.blob(x, y + r * 0.42, r * 1.02, seed + 2, 0.2, 8)}" fill="#C8243F" stroke="${INK}" stroke-width="3"/><path d="${GP.blob(x, y - r * 0.08, r * 0.86, seed, 0.05, 9)}" fill="#FBF3EA" stroke="${INK}" stroke-width="3"/>${hl(0.9)}<path d="M${r1(x - r * 0.4)},${r1(y + r * 0.2)} Q${x},${r1(y + r * 0.42)} ${r1(x + r * 0.42)},${r1(y + r * 0.1)}" stroke="#E6D3CB" stroke-width="2" fill="none"/>`;
    let net = '';
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
      const bx = x + i * r * 0.3 + (j % 2 ? r * 0.15 : 0), by = y + j * r * 0.26;
      if (Math.hypot(bx - x, by - y) > r * 0.8) continue;
      net += `M${r1(bx - r * 0.1)},${r1(by + r * 0.06)}L${r1(bx)},${r1(by - r * 0.08)}L${r1(bx + r * 0.1)},${r1(by + r * 0.06)}`;
    }
    return `<path d="${GP.blob(x, y, r, seed, 0.05, 10)}" fill="#E0405A" stroke="${INK}" stroke-width="3"/><path d="${net}" fill="none" stroke="#9A1630" stroke-width="1.6" stroke-linejoin="round"/>${hl(0.5)}<path d="M${x},${y - r} q-2,${r1(-r * 0.35)} ${r1(r * 0.22)},${r1(-r * 0.52)}" stroke="#6B4423" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
  }
  const lLeaf = (x, y, len, rot) => `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="M0,0 Q${len * 0.45},${-len * 0.22} ${len},0 Q${len * 0.45},${len * 0.2} 0,0Z" fill="#2E8B57" stroke="${INK}" stroke-width="2.4"/><path d="M4,0 H${len - 8}" stroke="${C.lime}" stroke-width="1.4"/></g>`;
  function pDrop() {
    const W = 800, H = 1200, id = GP.uid('dr');
    let s = `<defs><radialGradient id="${id}bg" cx=".5" cy=".42" r=".8"><stop offset="0" stop-color="#3D1032"/><stop offset=".6" stop-color="#1D0A1C"/><stop offset="1" stop-color="#0C070D"/></radialGradient>
      <linearGradient id="${id}sp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".02"/><stop offset="1" stop-color="#FFD6E4" stop-opacity=".2"/></linearGradient>
      <linearGradient id="${id}pl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2A0C27"/><stop offset=".45" stop-color="#5C1A47"/><stop offset="1" stop-color="#1E0820"/></linearGradient>
      <linearGradient id="${id}ho" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.pink}"/><stop offset=".3" stop-color="${C.sky}"/><stop offset=".55" stop-color="${C.lime}"/><stop offset=".8" stop-color="${C.yellow}"/><stop offset="1" stop-color="${C.pink}"/></linearGradient></defs>`;
    s += `<rect width="${W}" height="${H}" fill="url(#${id}bg)"/>`;
    s += `<path d="M330,0 H470 L640,700 H160Z" fill="url(#${id}sp)"/>`;
    s += GP.scatter(40, 220, 720, 520, 26, 12, (x, y, r, i) => GP.sparkle(r1(x), r1(y), r1(3 + r() * 7), i % 3 ? '#fff' : C.pink));
    // header
    s += GP.logoAt('compact', 36, 30, 200);
    s += `<rect x="560" y="34" width="204" height="30" fill="${C.pink}"/>` + T('CONCEPT DROP', 662, 55, { f: 'pixel', s: 16, c: INK, a: 'middle' });
    s += PX('1 OF 500', 400, 96, 14, '#fff', { a: 'middle', sh: C.pink, shd: 6 });
    // plinth + pack
    s += `<rect x="210" y="648" width="380" height="96" fill="url(#${id}pl)"/><ellipse cx="400" cy="744" rx="190" ry="30" fill="#1E0820"/><path d="M210,744 A190,30 0 0,0 590,744" fill="none" stroke="${C.pink}" stroke-width="2" opacity=".6"/>`;
    s += `<ellipse cx="400" cy="648" rx="190" ry="30" fill="#6B2254" stroke="${C.pink}" stroke-width="2.5"/>`;
    s += T('No. 001 / 500', 400, 712, { f: 'pixel', s: 24, c: '#FFC7DA', a: 'middle', ls: 2 });
    let pk = GP.packFront(LITCHI, { expr: 'deal' });
    pk += GP.logoAt('primary', 92, 46, 136, { face: C.yellow, pop: '#fff', spark: false });
    s += put(GP.pouch(pk), 256, 236, 0.9);
    // holo sticker + serial stamp
    s += `<g transform="rotate(-12 578 578)"><circle cx="578" cy="578" r="52" fill="url(#${id}ho)" stroke="${INK}" stroke-width="4"/>${GP.ring(578, 578, 40, 'LIMITED • 1 OF 500 • ', { s: 9.5, c: INK, ls: 1.8 })}${T('LTD', 578, 588, { f: 'sign', s: 26, c: INK, a: 'middle' })}</g>`;
    s += `<g transform="rotate(-8 168 452)" opacity=".92"><rect x="98" y="420" width="140" height="64" fill="none" stroke="${C.lime}" stroke-width="4" filter="url(#gp-rough)"/>${T('SERIAL', 168, 444, { f: 'pixel', s: 12, c: C.lime, a: 'middle' })}${T('001/500', 168, 472, { f: 'pixel', s: 22, c: C.lime, a: 'middle' })}</g>`;
    // litchis
    s += lLeaf(96, 760, 74, -28) + litchi(150, 782, 32, 3) + litchi(212, 806, 26, 7, true);
    s += lLeaf(704, 770, 70, 200) + litchi(642, 788, 30, 11) + litchi(690, 816, 22, 15);
    // title + headline
    s += T('LITCHI CHAAT', 400, 888, { f: 'sign', s: 70, c: '#FF7EA8', a: 'middle', ex: 6, exc: '#7A1438', tl: 620 });
    s += `<rect x="236" y="906" width="328" height="34" fill="${C.lime}"/>` + T('CONCEPT DROP · NOT IN PRODUCTION', 400, 929, { f: 'pixel', s: 13, c: INK, a: 'middle' });
    s += T('NOT RESTOCKING. NOT SORRY.', 400, 1010, { f: 'head', s: 72, c: C.cream, a: 'middle', tl: 700 });
    // countdown
    const lab = ['DAYS', 'HRS', 'MIN', 'SEC'];
    lab.forEach((l, i) => {
      const bx = 142 + i * 136;
      s += `<rect x="${bx}" y="1036" width="108" height="62" rx="6" fill="#120812" stroke="${C.pink}" stroke-width="3"/>${T('[--]', bx + 54, 1078, { f: 'pixel', s: 26, c: C.lime, a: 'middle' })}${T(l, bx + 54, 1116, { f: 'pixel', s: 11, c: '#FFC7DA', a: 'middle' })}`;
      if (i < 3) s += T(':', bx + 122, 1078, { f: 'pixel', s: 28, c: C.pink, a: 'middle' });
    });
    s += T('DROPS [DATE]  ·  [TIME]  ·  [PLATFORM]  ·  ROASTED MAKHANA', 400, 1160, { f: 'pixel', s: 13, c: C.cream, a: 'middle' });
    s += grain(W, H, 0.12);
    return GP.svg(W, H, s, { label: 'Limited-edition concept drop poster: a litchi-pink Litchi Chaat pouch built on the pack system stands on a plinth engraved No. 001 / 500 under a spotlight, with 1 OF 500 in pixel type, a holographic LTD sticker, litchis, a CONCEPT DROP · NOT IN PRODUCTION label, the headline NOT RESTOCKING. NOT SORRY. and a placeholder countdown.' });
  }

  /* ---------- chapter ---------- */
  GP.sections.posters = function (el) {
    const P = {
      arcade: fig(pArcade(), '01', '2:3 portrait', 'Retro arcade', 'The poster is a fake arcade cabinet: the logo lit up on the marquee, a CRT title screen for <i>Makhana Mayhem</i> and a high-score table where the gang compete (Chillu went AFK). The five flavour buttons on the control deck turn the range into the controller.', 'INSERT CRUNCH TO CONTINUE.'),
      xerox: fig(pXerox(), '02', '2:3 portrait', 'Photocopy uniform', 'A zine-shop flyposter run through a cheap copier: Jugaad xeroxed to hard black and white, ransom letters cut from our own five typefaces, one hit of yellow, tape, staples and tear-off tabs.', 'CRUNCH IS THE UNIFORM.'),
      comic: fig(pComic(), '03', '4:5 portrait', 'Pop-art comic', 'One page, three panels: the Cheese Blast pack appears, Dhamaka falls for it, and the bite is so loud the CRUNCH! breaks out of the panel. Ben-Day dots and a narration box carry the line.', 'ONE BITE. WHOLE PLOT TWIST.'),
      lux: fig(pLux(), '04', '2:3 portrait', 'Say less', 'The quiet register: one Raw Makhana pouch, one perfect puff hung over it like a moon, hairlines and small serif type. Here, holding back is the flex.', 'Say less.'),
      wall: fig(pWall(), '05', '3:2 landscape', 'All city', 'A painted wall: the primary logo as a spray piece with drips, a chrome throw-up, tags, Makku and Chillu as murals and a wheat-pasted pack poster. For hoardings, shop shutters and walls we have permission to paint.', 'ALL CITY CRUNCH.', 'span2'),
      tadka: fig(pTadka(), '06', '4:5 portrait', 'Tadka owns it', 'One character, cropped so big his flame mohawk leaves the sheet. His catchphrase is the whole ad and the pack signs it off.', 'THANDA? NEVER HEARD OF HER.'),
      type: fig(pType(), '07', '4:5 portrait', 'MOOD.', 'Type is the image: one word set edge to edge, with the logo\'s makhana O standing in for both Os and a raw puff as the full stop.', 'MOOD.'),
      blast: fig(pBlast(), '08', '4:5 portrait', 'Zero to crunch', 'The hero product shot as an explosion: the Cream &amp; Onion pouch tears along its TEAR - OPEN - POP band and makhana, seasoning and the torn strip fly out with motion streaks.', 'ZERO TO CRUNCH IN ONE TEAR.'),
      folk: fig(pFolk(), '09', '4:5 portrait', 'Pond painting', 'Laid out like a hand-painted folk-art piece: sawtooth double borders, a sun with a face, paired fish either side of the pack, lotuses and a pond where the gang stand on makhana leaves. The modern type sits outside the painted border, so the painting stays a painting. Commission and credit a folk-art painter for the final art.', 'FROM THE POND, WITH ATTITUDE.'),
      drop: fig(pDrop(), '10', '2:3 portrait', 'Litchi Chaat concept drop', 'A collectible drop poster for a flavour that does not exist yet, clearly marked as a concept: a litchi-pink pouch built from the pack system, edition 1 of 500, an engraved serial plinth and a placeholder countdown.', 'NOT RESTOCKING. NOT SORRY.'),
    };
    el.innerHTML = `
    <div class="block">
      <h3 class="sub"><span class="k">14.1</span>Featured: the cabinet</h3>
      <p class="lede">Ten one-sheets, ten different ideas. Each one picks its own technique (pixel, photocopy, halftone, spray, folk-art line work), but the logo, the gang, the palette and the type roles never change. The arcade cabinet leads because it shows the whole system at once: logo, all five characters, every flavour colour and the pixel voice.</p>
      <div class="split">
        ${P.arcade}
        <div class="copy">
          <p class="label">Poster 01 / 10</p>
          <p class="pull">Insert crunch to continue.</p>
          <p>The sheet is drawn as a cabinet front, so it works pinned up in a gaming café or blown up as a fest standee. The title screen is a game that doesn't exist yet, <i>Makhana Mayhem</i>; the high-score table gives each character a joke (Makku tops the table, Jugaad's score is a programmer's number, Chillu is AFK).</p>
          <dl class="spec">
            <dt>FORMAT</dt><dd>2:3 portrait, 24 × 36 in / 600 × 900 mm</dd>
            <dt>TYPE</dt><dd>Compact logo on the marquee, bitmap pixel lettering on screen, Archivo compressed headline, Silkscreen labels</dd>
            <dt>COLOUR</dt><dd>Deep purple and ink, with the five flavour colours on the buttons and leaderboard</dd>
            <dt>WHERE</dt><dd>Gaming cafés, college fests, [Venue] activations; also cut down to a 9:16 story</dd>
          </dl>
        </div>
      </div>
    </div>
    <div class="block">
      <h3 class="sub"><span class="k">14.2</span>Loud on the street</h3>
      <p class="lede">The street set is made to be pasted, sprayed and photocopied. These are the loudest sheets in the system: big crops, hard edges, real textures.</p>
      <div class="grid g3">${P.wall}${P.tadka}${P.xerox}${P.comic}${P.blast}</div>
    </div>
    <div class="block">
      <h3 class="sub"><span class="k">14.3</span>Type and roots</h3>
      <p class="lede">Two sheets that slow the eye down. One makes a single word do all the work; the other borrows the composition of a hand-painted folk-art piece, keeping its borders, fish, lotus and sun, and puts the brand inside it without dressing the art up as something else.</p>
      <div class="grid g2">${P.type}${P.folk}</div>
    </div>
    <div class="block">
      <h3 class="sub"><span class="k">14.4</span>Two kinds of premium</h3>
      <div class="grid g3">${P.lux}${P.drop}
        <div class="copy">
          <h4>Whisper or countdown</h4>
          <p>Premium can go two ways. <b>Say less</b> takes everything out: cream, forest green, hairlines, Gloock, one pack and one puff. <b>Litchi Chaat</b> builds hype instead: an edition number, a serial, a timer and a colourway you can't buy.</p>
          <p>Both keep the logo on the sheet and makhana in view, and neither needs an exclamation mark.</p>
          <div class="callout"><p class="label">Concept flag</p><p>Litchi Chaat is a hypothetical flavour used to show the drop format. Keep the CONCEPT DROP label on every use until a real product, name and date are confirmed.</p></div>
        </div>
      </div>
    </div>
    <div class="block">
      <h3 class="sub"><span class="k">14.5</span>What holds the series together</h3>
      <div class="grid g3">
        <div class="callout"><p class="label">Always</p><p>A logo lockup (primary, compact or mono). Makhana you can see: puffs, the makhana O, or the word. A character or the O. One sign-off: POP KARO!, PHOOL ATTITUDE or @gullypop.in. Type used in its role.</p></div>
        <div class="callout"><p class="label">Flex</p><p>Format (2:3, 4:5, 3:2), technique, how loud it gets, and the palette: one flavour's colours or the core yellow, ink and purple, never all of them at full strength.</p></div>
        <div class="callout"><p class="label">Never</p><p>Health or nutrition claims, fake reviews or counts, real retailers or celebrities, other brands' characters, or religious imagery in the folk-art work. Anything not supplied stays in [brackets].</p></div>
      </div>
    </div>`;
  };
})();
