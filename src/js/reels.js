/* GULLY POP — Chapter 13: Reels Direction.
   13.0 motion toolkit (devices, type + safe zones, end card), then ten reels: cover, hook frame, storyboard, spec.
   Covers + hook frames are 360 x 640; storyboard thumbs are 180 x 320 (both 9:16). */
(function () {
  const GP = window.GP, C = GP.C, INK = C.ink;
  const r1 = GP.r1, put = GP.put, T = GP.t, pix = GP.pix;
  const W = 360, H = 640, K = 0.47;
  const FL = {};
  GP.F.forEach((f) => (FL[f.id] = f));
  const RAWC = '#F5EDDC', SEED = '#2B1A10', CYAN = '#21E6FF';
  // hand-painted folk-art fish + lotus (pure visuals, drawn by packs.js)
  const folkFish = GP.folkFish, folkLotus = GP.folkLotus;

  /* ---------- type helpers ---------- */
  const fitS = (str, max, cap) => Math.min(cap, max / (str.length * K));
  // compressed black headline with ink outline; o.max fits the line to a width
  const hl = (str, x, y, o = {}) => {
    const s = o.max ? fitS(str, o.max, o.s || 60) : o.s || 40;
    return T(str, x, y, { f: 'head', s: r1(s), tl: o.max ? r1(Math.min(o.max, str.length * K * s)) : undefined, c: o.c || C.cream, a: o.a || 'middle',
      sc: o.sc === false ? undefined : o.sc || INK, sw: o.sw ?? r1(s * 0.16), ex: o.ex, exc: o.exc, r: o.r, w: o.w, op: o.op });
  };
  const hls = (arr, x, y, lh, o) => arr.map((l, i) => hl(l, x, y + i * lh, o)).join('');
  const shout = (str, x, y, s, c, o = {}) => T(str, x, y, { f: 'sign', s, c, a: 'middle', sc: INK, sw: o.sw ?? r1(s * 0.14), ex: o.ex ?? r1(s * 0.07), exc: INK, r: o.r, tl: o.tl });
  // pixel text on a box, centred at cx
  const pill = (str, cx, y, p, fg, bg, o = {}) => {
    const w = GP.pixW(str, p) + p * 6, h = p * 12;
    const rot = o.r ? ` transform="rotate(${o.r} ${cx} ${r1(y + h / 2)})"` : '';
    return `<g${rot}><rect x="${r1(cx - w / 2)}" y="${y}" width="${r1(w)}" height="${r1(h)}" rx="${o.rx ?? 0}" fill="${bg}"${o.sc ? ` stroke="${o.sc}" stroke-width="${o.sw ?? 2}"` : ''}/>${pix(str, cx, y + p * 2.5, p, fg, { a: 'middle' })}</g>`;
  };
  // pixel bitmap when every glyph exists, else Silkscreen (e.g. for %)
  const pixS = (str, x, y, p, c, o = {}) => ([...String(str).toUpperCase()].every((ch) => GP.PIXFONTS.p5[ch]) ? pix(str, x, y, p, c, o)
    : T(str, x, r1(y + p * 7), { f: 'pixel', s: r1(p * 9.6), c, a: o.a, wt: 400 }));
  const glitchT = (str, x, y, s, c = '#fff') => {
    const o = { f: 'head', s, a: 'middle' };
    return T(str, x - s * 0.06, y, { ...o, c: CYAN }) + T(str, x + s * 0.06, y, { ...o, c: C.pink }) + T(str, x, y, { ...o, c });
  };

  /* ---------- drawing helpers ---------- */
  const grad = (stops, o = {}) => {
    const id = GP.uid('rg'), el = o.radial ? 'radialGradient' : 'linearGradient';
    const at = o.radial ? `cx="${o.cx ?? 0.5}" cy="${o.cy ?? 0.5}" r="${o.r ?? 0.7}"` : `x1="0" y1="0" x2="${o.h ? 1 : 0}" y2="${o.h ? 0 : 1}"`;
    return { url: `url(#${id})`, def: `<defs><${el} id="${id}" ${at}>${stops.map(([p, c]) => `<stop offset="${p}" stop-color="${c}"/>`).join('')}</${el}></defs>` };
  };
  const rect = (fill, w = 180, h = 320, x = 0, y = 0, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${extra}/>`;
  const rays = (cx, cy, n, col, op = 1, R = 900, rot = 0) => {
    let d = '';
    for (let i = 0; i < n; i++) {
      const a0 = rot + (i / n) * Math.PI * 2, a1 = a0 + Math.PI / n;
      d += `M${cx},${cy}L${r1(cx + Math.cos(a0) * R)},${r1(cy + Math.sin(a0) * R)}L${r1(cx + Math.cos(a1) * R)},${r1(cy + Math.sin(a1) * R)}Z`;
    }
    return `<path d="${d}" fill="${col}" opacity="${op}"/>`;
  };
  // sound-wave bars centred on y
  const wave = (x, y, w, h, n, col, seed = 1, o = {}) => {
    const rnd = GP.rng(seed), bw = w / n, fw = r1(bw * (o.fill ?? 0.62));
    let d = '';
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0.5;
      const env = o.env ? o.env(t) : 0.3 + 0.7 * Math.sin(Math.PI * t);
      const bh = Math.max(o.min ?? 3, h * env * (0.45 + rnd() * 0.55));
      d += `M${r1(x + i * bw)},${r1(y - bh / 2)}h${fw}v${r1(bh)}h${-fw}Z`;
    }
    return `<path d="${d}" fill="${col}"${o.sc ? ` stroke="${o.sc}" stroke-width="${o.sw ?? 2}" stroke-linejoin="round"` : ''}/>`;
  };
  // pixel dissolve: cells appear with probability rising along dir
  const dissolve = (x, y, w, h, cell, col, seed, dir = 'r', o = {}) => {
    const rnd = GP.rng(seed), nx = Math.ceil(w / cell), ny = Math.ceil(h / cell);
    let d = '';
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const p = dir === 'r' ? i / (nx - 1) : dir === 'l' ? 1 - i / (nx - 1) : dir === 'd' ? j / (ny - 1) : 1 - j / (ny - 1);
        if (rnd() < p * (o.k ?? 1.6) - (o.off ?? 0.3)) d += `M${r1(x + i * cell)},${r1(y + j * cell)}h${cell}v${cell}h${-cell}Z`;
      }
    return `<path d="${d}" fill="${col}" shape-rendering="crispEdges"/>`;
  };
  // checkerboard wipe at progress p (0..1), tiles grow from top-left
  const tiles = (x, y, w, h, cell, col, p = 0.5) => {
    const nx = Math.ceil(w / cell), ny = Math.ceil(h / cell);
    let d = '';
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const t = (i / nx + j / ny) / 2;
        const k = Math.max(0, Math.min(1, (p * 2 - t) * 1.7 - ((i + j) % 2 ? 0.4 : 0)));
        if (k < 0.04) continue;
        const sz = cell * k, cx = x + i * cell + cell / 2, cy = y + j * cell + cell / 2;
        d += `M${r1(cx - sz / 2)},${r1(cy - sz / 2)}h${r1(sz)}v${r1(sz)}h${r1(-sz)}Z`;
      }
    return `<path d="${d}" fill="${col}" shape-rendering="crispEdges"/>`;
  };
  // tapered comic speed lines
  const speed = (cx, cy, r0, r2, n, col, seed = 4, wd = 0.045) => {
    const rnd = GP.rng(seed);
    let d = '';
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.25, ri = r0 + rnd() * (r2 - r0) * 0.3, dw = wd * (0.6 + rnd());
      d += `M${r1(cx + Math.cos(a) * ri)},${r1(cy + Math.sin(a) * ri)}L${r1(cx + Math.cos(a - dw) * r2)},${r1(cy + Math.sin(a - dw) * r2)}L${r1(cx + Math.cos(a + dw) * r2)},${r1(cy + Math.sin(a + dw) * r2)}Z`;
    }
    return `<path d="${d}" fill="${col}"/>`;
  };
  // horizontal whip-pan streaks
  const streaks = (x, y, w, h, n, col, seed = 2, op = 0.5) => {
    const rnd = GP.rng(seed);
    let d = '';
    for (let i = 0; i < n; i++) {
      const sx = x + rnd() * w * 0.6, sy = y + rnd() * h, sl = w * (0.25 + rnd() * 0.5), sh = 2 + rnd() * 5;
      d += `M${r1(sx)},${r1(sy)}h${r1(sl)}a${r1(sh / 2)},${r1(sh / 2)} 0 0 1 0,${r1(sh)}h${r1(-sl)}a${r1(sh / 2)},${r1(sh / 2)} 0 0 1 0,${r1(-sh)}Z`;
    }
    return `<path d="${d}" fill="${col}" opacity="${op}"/>`;
  };
  // glitch slices
  const slices = (w, ys, cols) => ys.map(([y, h, dx], i) => `<rect x="${dx}" y="${y}" width="${w}" height="${h}" fill="${cols[i % cols.length]}" opacity=".9"/>`).join('');
  // EQ meter: n bars, lit = how many on
  const meter = (x, y, n, bw, gap, hmax, lit, off = 'rgba(255,255,255,.16)') => {
    let s = '';
    for (let i = 0; i < n; i++) {
      const h = hmax * (0.25 + 0.75 * (i / (n - 1))), q = i / (n - 1);
      const col = i < lit ? (q < 0.5 ? C.green : q < 0.8 ? C.yellow : C.red) : off;
      s += `<rect x="${r1(x + i * (bw + gap))}" y="${r1(y - h)}" width="${bw}" height="${r1(h)}" fill="${col}"/>`;
    }
    return `<g shape-rendering="crispEdges">${s}</g>`;
  };
  const pixDisc = (cx, cy, r, cell, col, sq = 1) => {
    let d = '';
    for (let y = -r * sq; y <= r * sq; y += cell) for (let x = -r; x <= r; x += cell) if (Math.hypot(x, y / sq) <= r) d += `M${r1(cx + x)},${r1(cy + y)}h${cell}v${cell}h${-cell}Z`;
    return `<path d="${d}" fill="${col}" shape-rendering="crispEdges"/>`;
  };
  const birds = (x, y, s = 1, c = INK) => `<path d="M${x},${y} q${6 * s},${-7 * s} ${12 * s},0 q${6 * s},${-7 * s} ${12 * s},0" fill="none" stroke="${c}" stroke-width="${r1(2.6 * s)}" stroke-linecap="round"/>`;
  const shades = (cx, cy, w) => `<g fill="${INK}"><rect x="${r1(cx - w / 2)}" y="${r1(cy - w * 0.13)}" width="${r1(w * 0.46)}" height="${r1(w * 0.27)}" rx="${r1(w * 0.08)}"/><rect x="${r1(cx + w * 0.04)}" y="${r1(cy - w * 0.13)}" width="${r1(w * 0.46)}" height="${r1(w * 0.27)}" rx="${r1(w * 0.08)}"/><rect x="${r1(cx - w * 0.58)}" y="${r1(cy - w * 0.13)}" width="${r1(w * 1.16)}" height="${r1(w * 0.07)}"/></g><path d="M${r1(cx - w * 0.4)},${r1(cy - w * 0.03)} l${r1(w * 0.12)},0 M${r1(cx + w * 0.14)},${r1(cy - w * 0.03)} l${r1(w * 0.12)},0" stroke="#fff" stroke-width="${r1(w * 0.045)}" stroke-linecap="round" opacity=".75"/>`;
  const speaker = (x, y, s, c = C.cream) => put(`<path d="M0,14 h14 l20,-16 v56 l-20,-16 h-14Z" fill="${c}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M44,12 q10,14 0,28 M54,2 q20,24 0,48" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`, x, y, s);
  const globe = (cx, cy, r, c = C.cream) => `<g fill="none" stroke="${c}" stroke-width="2.5"><circle cx="${cx}" cy="${cy}" r="${r}"/><ellipse cx="${cx}" cy="${cy}" rx="${r1(r * 0.45)}" ry="${r}"/><path d="M${cx - r},${cy}h${2 * r}M${r1(cx - r * 0.86)},${r1(cy - r * 0.5)}h${r1(r * 1.72)}M${r1(cx - r * 0.86)},${r1(cy + r * 0.5)}h${r1(r * 1.72)}"/></g>`;
  const seeds = (x, y, w, h, n, seed) => GP.scatter(x, y, w, h, n, seed, (sx, sy, rnd) => `<circle cx="${r1(sx)}" cy="${r1(sy)}" r="${r1(3 + rnd() * 2.2)}" fill="${SEED}"/><circle cx="${r1(sx - 1)}" cy="${r1(sy - 1.2)}" r="1" fill="#fff" opacity=".4"/>`);
  const crumbs = (x, y, w, h, n, seed, c = C.cream) => GP.scatter(x, y, w, h, n, seed, (sx, sy, rnd) => `<path d="${GP.blob(sx, sy, 2.5 + rnd() * 4, Math.round(rnd() * 50) + 1, 0.35, 5)}" fill="${c}" stroke="${INK}" stroke-width="1.6"/>`);

  /* simplified pouch (~20 elements, ~90 with o.m mascot) instead of the ~1300-element mockup. 320 x 456 box */
  function miniPack(fl, x, y, s = 0.3, r = 0, o = {}) {
    const lc = fl.id === 'peri' || fl.id === 'cheese' ? C.yellow : fl.id === 'mint' ? C.lime : '#fff';
    const a = fitS(fl.l1, 270, 84), b = fitS(fl.l2, 270, 84);
    let g = `<g clip-path="url(#gp-pouch-clip)">${rect(fl.bg, 320, 456)}${GP.burst(214, 384, 176, 14, fl.bg2, { seed: +fl.no * 7, inner: 0.8 })}${rect(fl.shade, 320, 30)}${GP.checker(0, 30, 320, 10, 10, INK, '#fff')}`;
    g += T('GULLY POP', 160, 112, { f: 'sign', s: 52, c: lc, a: 'middle', sc: INK, sw: 10, tl: 262 });
    g += T(fl.l1, 160, 196, { f: 'head', s: r1(a), tl: r1(fl.l1.length * K * a), c: fl.hi, a: 'middle', sc: INK, sw: 12 });
    g += T(fl.l2, 160, 262, { f: 'head', s: r1(b), tl: r1(fl.l2.length * K * b), c: fl.hi, a: 'middle', sc: INK, sw: 12 });
    g += `<rect x="40" y="276" width="240" height="28" rx="14" fill="${INK}"/>` + T('ROASTED MAKHANA', 160, 297, { f: 'pixel', s: 18, c: '#fff', a: 'middle', wt: 400 });
    g += o.m ? put(GP.mascot(fl.mascot), 128, 296, 0.66) + GP.puff(66, 398, 46, { outline: 6, roast: true, dust: fl.dust, dustN: 12, seed: 4 })
      : GP.puff(104, 370, 50, { outline: 6, roast: true, dust: fl.dust, dustN: 12, seed: 4 }) + GP.puff(214, 398, 40, { outline: 6, roast: true, dust: fl.dust, dustN: 10, seed: 9 });
    g += `<rect width="320" height="456" fill="url(#gp-pouch-h)"/></g><path d="${GP.POUCH_D}" fill="none" stroke="${INK}" stroke-width="${o.sw ?? 11}"/>`;
    return put(g, x, y, s, r);
  }

  /* faint app-UI ghost over hook frames (generic: back, camera, action rail, caption, audio) */
  const ghost = (col = '#fff', op = 0.5) => `<g opacity="${op}"><g fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M30,46 l-10,10 l10,10"/><rect x="310" y="45" width="30" height="22" rx="6"/><circle cx="325" cy="56" r="5.5"/>
      <circle cx="334" cy="372" r="13"/><circle cx="334" cy="422" r="13"/><circle cx="334" cy="472" r="13"/><circle cx="334" cy="540" r="12"/><circle cx="34" cy="556" r="13"/></g>
      <g fill="${col}"><rect x="56" y="550" width="84" height="11" rx="5"/><rect x="150" y="548" width="52" height="16" rx="8" opacity=".6"/><rect x="20" y="582" width="250" height="8" rx="4"/><rect x="20" y="598" width="170" height="8" rx="4"/><rect x="20" y="617" width="110" height="9" rx="4.5"/></g></g>`;

  /* halftone as a shared dot pattern faded by a mask (a few bytes instead of a 30 KB dot path) */
  const HT_DEFS = `<radialGradient id="rl-g-rad"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <linearGradient id="rl-g-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>
    <linearGradient id="rl-g-t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    ${['rad', 'b', 't'].map((k) => `<mask id="rl-m-${k}" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#rl-g-${k})"/></mask>`).join('')}
    <pattern id="rl-ht-red" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="2.2" fill="${C.red}"/><circle cx="7.5" cy="7.5" r="2.2" fill="${C.red}"/></pattern>`;
  // pat: gp-ht-* name or rl-ht-red; dir: rad (centre strong) | b (bottom strong) | t (top strong)
  const ht = (x, y, w, h, pat, dir = 'rad', op = 0.2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${pat})" opacity="${op}" mask="url(#rl-m-${dir})"/>`;

  /* end card in 360 x 640 space. The shared part is one <symbol> (accent = currentColor) reused by every reel;
     only the CTA pill is drawn per reel. Everything stays left of the action rail (x < 312) and above y 512. */
  const END_ID = 'rl-endcard';
  const endSymbol = () => `<svg width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false"><defs>${HT_DEFS}<symbol id="${END_ID}" viewBox="0 0 ${W} ${H}">${rect(INK, W, H)}${rays(180, 200, 20, 'currentColor', 0.14)}${rect('url(#gp-ht-white)', W, H, 0, 0, ' opacity=".07"')}${GP.logoAt('primary', 50, 100, 260)}${shout('POP KARO!', 180, 362, 50, C.yellow, { tl: 262 })}${T('पॉप करो!', 180, 406, { f: 'desi', s: 30, c: 'currentColor', a: 'middle' })}${pix('@GULLYPOP.IN', 180, 484, 2, C.cream, { a: 'middle' })}</symbol></defs></svg>`;
  function endCard(acc = C.yellow, cta = 'FOLLOW FOR MORE CRUNCH') {
    const p = Math.min(2, 226 / (cta.length * 6)), pw = GP.pixW(cta, p) + 34;
    return `<use href="#${END_ID}" width="${W}" height="${H}" style="color:${acc}"/><rect x="${r1(180 - pw / 2)}" y="430" width="${r1(pw)}" height="34" rx="17" fill="${acc}" stroke="#fff" stroke-width="3"/>` + pix(cta, 180, r1(447 - p * 3.5), r1(p), INK, { a: 'middle' });
  }
  const endThumb = (acc, cta) => put(endCard(acc, cta), 0, 0, 0.5);

  /* ---------- artboard wrappers ---------- */
  const big = (inner, label, bg) => GP.svg(W, H, inner, { label, bg });
  const thumb = (inner, label, bg) => GP.svg(180, 320, inner, { label, bg });
  const hook = (inner, label, bg, gc = '#fff') => big(inner + ghost(gc), label, bg);

  /* cover = hero + the series title zone (checker edge, ink band, fitted headline, REEL tag, duration pill) + footer */
  function cover(no, lines, acc, hero, o = {}) {
    const y0 = 396, x = 22, max = 316;
    let sz = lines.map((l) => fitS(l, max, 76));
    const tot = (a) => a.reduce((p, s) => p + s * 0.74, 0) + (lines.length - 1) * 9;
    if (tot(sz) > 132) { const k = 132 / tot(sz); sz = sz.map((s) => s * k); }
    const h = tot(sz) + 34;
    let z = GP.checker(0, y0 - 8, W, 8, 4, INK, '#fff') + rect(INK, W, r1(h), 0, y0);
    let y = y0 + 17;
    lines.forEach((l, i) => {
      y += sz[i] * 0.74;
      z += T(l, x, r1(y), { f: 'head', s: r1(sz[i]), tl: r1(Math.min(max, l.length * K * sz[i])), c: (o.hl || [lines.length - 1]).includes(i) ? acc : C.cream });
      y += 9;
    });
    z += `<g transform="rotate(-4 ${x + 50} ${y0 - 16})"><rect x="${x}" y="${y0 - 30}" width="100" height="27" fill="${acc}" stroke="${INK}" stroke-width="3"/>${pix('REEL ' + no, x + 50, y0 - 23.5, 2, INK, { a: 'middle' })}</g>`;
    z += `<rect x="${W - 102}" y="${y0 - 28}" width="80" height="24" rx="12" fill="${INK}" stroke="${acc}" stroke-width="2"/>` + GP.icon('play', W - 92, y0 - 22, 1.8, { '#': acc }) + pix(o.dur || '0:15', W - 46, y0 - 22.3, 1.8, acc, { a: 'middle' });
    const fc = o.fc || C.cream;
    z += wave(44, 591, 74, 16, 10, fc, +no, { env: () => 0.9 }) + pix('@GULLYPOP.IN', 180, 585, 1.7, fc, { a: 'middle' }) + wave(242, 591, 74, 16, 10, fc, +no + 5, { env: () => 0.9 });
    return big(hero + z + (o.top || ''), o.label, o.bg);
  }

  /* ---------- HTML pieces ---------- */
  const phoneFig = (svg, title, cap) => `<figure class="art"><div class="phone" style="max-width:260px;width:100%">${svg}</div><figcaption><b>${title}</b>${cap}</figcaption></figure>`;
  const spec = (rows) => `<dl class="spec">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const board = (frames) => `<div class="hscroll" role="list">${frames.map(([svg, tc, act], i) => `<figure class="art" role="listitem" style="width:170px"><div class="frame flat" style="border-radius:12px">${svg}</div><figcaption><span class="label">${String(i + 1).padStart(2, '0')} · ${tc}</span><br>${act}</figcaption></figure>`).join('')}</div>`;
  const reelBlock = (r) => `<div class="block">
      <h3 class="sub"><span class="k">13.${r.n}</span>${r.title}</h3>
      <p class="lede">${r.lede}</p>
      <div class="grid g4">
        ${phoneFig(r.cover, 'Cover', r.coverCap)}
        ${phoneFig(r.hook, 'First frame (0:00 hook)', r.hookCap)}
        <div class="copy span2"><h4>Reel spec</h4>${spec(r.spec)}</div>
      </div>
      <p class="label">Storyboard · ${r.frames.length} beats · scroll &rarr;</p>
      ${board(r.frames)}
    </div>`;

  /* =====================================================================
     13.0 MOTION TOOLKIT
     ===================================================================== */
  const fA = 92 / 180;
  function devBoard(no, title, frames, labels, ticks, label) {
    let s = rect(INK, 30, 24, 12, 12) + pix(no, 27, 17, 2, C.yellow, { a: 'middle' }) + T(title, 52, 33, { f: 'head', s: 24, w: 70, c: INK });
    frames.forEach((fr, i) => {
      const x = 12 + i * 103, id = GP.uid('dv');
      s += `<defs><clipPath id="${id}"><rect x="${x}" y="46" width="92" height="163.6" rx="8"/></clipPath></defs><g clip-path="url(#${id})">${put(fr, x, 46, fA)}</g><rect x="${x}" y="46" width="92" height="163.6" rx="8" fill="none" stroke="${INK}" stroke-width="2.5"/>`;
      s += pixS(labels[i], x + 46, 220, 1.4, INK, { a: 'middle' });
    });
    let tk = '';
    for (let i = 0; i < ticks; i++) tk += `M${r1(58 + (i / (ticks - 1)) * 206)},244v8`;
    s += `<path d="M12,248H308" stroke="${INK}" stroke-width="2.5"/><path d="${tk}" stroke="${INK}" stroke-width="2"/>`;
    [58, 161, 264].forEach((x) => (s += `<rect x="${x - 6}" y="242" width="12" height="12" transform="rotate(45 ${x} 248)" fill="${C.pink}" stroke="${INK}" stroke-width="2.2"/>`));
    return GP.svg(320, 264, s, { label, bg: '#fff' });
  }
  const sticker = (cx, cy, s, rot) => put(GP.sticker(-62, -22, 124, 44, T('POP KARO!', 0, 10, { f: 'sign', s: 19, c: C.yellow, a: 'middle', sc: INK, sw: 3.5, tl: 106 }), { fill: C.pink, r: 0 }), cx, cy, s, rot);
  const devices = () => {
    const pFrame = (bg) => rect(bg) + GP.puff(90, 160, 52, { outline: 4, roast: true, seed: 2 });
    const pk = (bg, fl) => rect(bg) + rays(90, 160, 14, '#fff', 0.15) + miniPack(fl, 42, 92, 0.3);
    const makku = (bg) => rect(bg) + ht(0, 0, 180, 320, 'gp-ht-ink', 'rad', 0.22) + put(GP.mascot('makku', { expr: 'cool' }), 18, 140, 0.6);
    const dham = (tr) => rect(C.purple) + rays(90, 300, 16, C.violet, 0.5) + tr;
    const list = [
      ['01', 'PIXEL DISSOLVE', [pFrame(C.yellow), pFrame(C.yellow) + dissolve(0, 0, 180, 320, 20, C.purple, 7, 'r'), pk(C.purple, FL.cheese)], ['F0', 'F4', 'F8'], 9,
        'Shot A breaks into 20px squares that flip to shot B in a random order, left to right.', 'Square cells on a 16-column grid, 6 to 8 frames, finishing exactly on a beat. Our default scene change.'],
      ['02', 'POP! BURST CUT', [rect(C.orange) + streaks(30, 40, 120, 80, 6, '#fff', 3, 0.6) + GP.puff(90, 170, 46, { outline: 4, roast: true, seed: 6 }),
        rect('#fff') + speed(90, 160, 60, 260, 28, INK, 6) + GP.burst(90, 160, 84, 13, C.yellow, { sc: INK, sw: 4, seed: 9 }) + shout('POP!', 90, 180, 48, '#fff'),
        dham(put(GP.mascot('dhamaka', { expr: 'hype' }), 16, 120, 0.62))], ['BEAT-1', 'ON BEAT', 'BEAT+1'], 6,
        'A white flash frame with a yellow burst and POP! holds for two frames on the kick, then hard-cuts to the next shot.', 'Two frames exactly on the kick drum, then hard cut. Use once per reel for the big reveal.'],
      ['03', 'GLITCH RGB WIPE', [rect(INK) + hl('SNACK', 90, 180, { s: 60, c: '#fff', sc: false }),
        rect(INK) + glitchT('SNACK', 90, 180, 60) + slices(180, [[70, 14, 0], [128, 22, 12], [176, 10, -14], [214, 18, 6], [262, 8, 0]], [C.lime, INK, C.pink, CYAN, INK]) + rect('url(#gp-scan)'),
        rect(C.lime) + hl('LOUD.', 90, 186, { s: 70, c: INK, sc: false })], ['F0', 'F2', 'F4'], 5,
        'Frame tears into horizontal slices with a cyan and pink split, under scanlines, then resolves on the new frame.', '3 to 5 slices offset up to 12px, 6px colour split, scanlines on top, 4 frames. For game and tech beats.'],
      ['04', 'CRUNCH METER', [rect(INK) + GP.puff(90, 120, 42, { outline: 4, roast: true, seed: 8 }) + meter(22, 250, 12, 8, 3.2, 70, 0) + pix('LVL 0', 90, 268, 1.8, C.cream, { a: 'middle' }),
        rect(INK) + GP.puff(90, 120, 42, { outline: 4, roast: true, seed: 8 }) + `<path d="M84,82 L94,108 L82,126 L96,150" fill="none" stroke="${INK}" stroke-width="4"/>` + meter(22, 250, 12, 8, 3.2, 70, 7) + pix('LVL 6', 90, 268, 1.8, C.cream, { a: 'middle' }),
        rect(INK) + GP.burst(90, 120, 64, 12, C.yellow, { sc: INK, sw: 3 }) + crumbs(30, 60, 120, 110, 12, 4) + meter(22, 250, 12, 8, 3.2, 70, 12) + pix('MAX!', 90, 268, 1.8, C.red, { a: 'middle' })], ['SILENT', 'BITE', 'PEAK'], 8,
        'An EQ bar meter climbs from LVL 0 to MAX as the bite lands.', '12 to 16 bars driven by the real crunch audio, peak holds 6 frames. Our signature for anything about the sound.'],
      ['05', 'CHECKER WIPE', [rect(C.orange) + GP.mascotBadge('tadka', 90, 160, 56, { bg: C.yellow, dy: 124 }),
        rect(C.orange) + GP.mascotBadge('tadka', 90, 160, 56, { bg: C.yellow, dy: 124 }) + tiles(0, 0, 180, 320, 30, C.green, 0.5),
        rect(C.green) + GP.mascotBadge('chillu', 90, 160, 56, { bg: C.cream, dy: 124 })], ['F0', 'F5', 'F10'], 11,
        'Checker tiles grow diagonally from the top-left to cover shot A and become shot B.', '6 columns, 10 frames, tiles in the incoming colour. Use it to switch flavour or character.'],
      ['06', 'STICKER SLAP', [makku(C.yellow) + streaks(110, 20, 70, 50, 5, INK, 7, 0.5) + sticker(170, 40, 1.1, -20),
        makku(C.yellow) + speed(96, 118, 64, 120, 14, INK, 3) + sticker(96, 118, 1.35, -14),
        makku(C.yellow) + sticker(96, 112, 1, -6)], ['140%', '92%', '100%'], 4,
        'A die-cut sticker flies in oversized, overshoots, and lands at a tilt.', '3 frames: 140%, 92%, 100%, tilt -6 degrees, white border and hard shadow. For names, prices and claims-free punchlines.'],
      ['07', 'CHARACTER POP-UP', [dham(put(GP.mascot('dhamaka', { expr: 'cheesy' }), 18, 262, 0.6)) + crumbs(20, 300, 140, 16, 6, 9, C.gold),
        dham(`<g transform="translate(90 330) scale(.54 .72) translate(-120 -280)">${GP.mascot('dhamaka', { expr: 'hype' })}</g>`) + streaks(40, 280, 100, 30, 4, '#fff', 4, 0.6),
        dham(put(GP.mascot('dhamaka', { expr: 'cheesy' }), 18, 140, 0.6)) + GP.bubble(98, 66, 64, 38, ['YO!'], { tail: 'bl', s: 24, shadow: true })], ['IN', 'STRETCH', 'SETTLE'], 6,
        'A character springs up from the bottom edge, stretches, then settles and speaks.', 'Enter from the bottom edge, stretch 115% then settle at 100% over 6 frames. Never enter from the top (app UI).'],
      ['08', 'END CARD', [pk(C.orange, FL.peri), rect(INK) + rays(90, 150, 16, C.yellow, 0.2) + GP.burst(90, 150, 96, 14, C.orange, { sc: INK, sw: 3 }) + GP.logoAt('primary', -10, 70, 200),
        endThumb(C.yellow, 'FOLLOW FOR MORE CRUNCH')], ['LAST CUT', 'SLAM', 'HOLD 2S'], 7,
        'The last shot cuts to the logo slamming in, then settles into the POP KARO! end card.', 'Logo lands on the last kick at 130% and settles; POP KARO! follows 6 frames later; hold 1.5 to 2 seconds.'],
    ];
    return list.map(([no, title, fr, lab, tk, alt, note]) => `<figure class="art"><div class="frame">${devBoard(no, title, fr, lab, tk, `${title} motion device: ${alt}`)}</div><figcaption><b>${title.charAt(0) + title.slice(1).toLowerCase()}</b>${note}</figcaption></figure>`).join('');
  };

  function safeBoard() {
    let s = rect(C.yellow, W, H) + ht(0, 0, W, H, 'gp-ht-ink-lg', 'rad', 0.16) + rays(180, 380, 18, '#fff', 0.25);
    s += hls(['SMALL SEED.', 'BIG MOUTH.'], 166, 190, 56, { s: 60, c: '#fff', ex: 4 });
    s += put(GP.mascot('makku', { expr: 'hype' }), 50, 250, 1);
    const tag = (str, cy, s, fg, bg) => { const w = str.length * s * 0.82 + 18; return `<rect x="${r1(180 - w / 2)}" y="${r1(cy - s * 0.9)}" width="${r1(w)}" height="${r1(s * 1.5)}" fill="${bg}"/>` + T(str, 180, r1(cy + s * 0.32), { f: 'pixel', s, c: fg, a: 'middle', wt: 400 }); };
    const zone = (y, h, a, b) => rect(C.pink, W, h, 0, y, ' opacity=".42"') + rect('url(#gp-stripe)', W, h, 0, y, ' opacity=".22"') + tag(a, y + h / 2 - 10, 15, '#fff', INK) + tag(b, y + h / 2 + 16, 11, INK, '#fff');
    s += zone(0, 90, 'TOP 14% · APP UI', '270 PX OF 1920') + zone(512, 128, 'BOTTOM 20% · CAPTION', '384 PX OF 1920');
    s += rect(C.pink, 48, 222, 312, 290, ' opacity=".32"') + rect('url(#gp-stripe)', 48, 222, 312, 290, ' opacity=".14"');
    s += `<g transform="rotate(-90 336 400)">${pix('ACTION RAIL', 336, 395, 1.5, INK, { a: 'middle' })}</g>`;
    s += `<rect x="22" y="90" width="290" height="422" fill="none" stroke="${INK}" stroke-width="3" stroke-dasharray="10 7"/>` + pill('TEXT-SAFE AREA', 96, 98, 1.6, C.yellow, INK);
    s += `<path d="M22,104 v-14 h14 M312,104 v-14 h-14 M22,498 v14 h14" fill="none" stroke="${INK}" stroke-width="4"/>`;
    return big(s, 'Safe-zone board: a 9:16 frame with the top 14% and bottom 20% hatched as app UI, the right action rail hatched, and the dashed text-safe area between them.');
  }
  function typeBoard() {
    let s = rect('#fff', 360, 444) + rect('url(#gp-grid)', 360, 444) + T('TYPE ON A 360 × 640 FRAME, TRUE SCALE', 20, 26, { f: 'pixel', s: 11, c: INK, wt: 400 });
    let y = 40;
    // label line (role left, share of frame height right), then the sample at true size
    const row = (role, pct, h, sample) => {
      let out = T(role, 20, y + 14, { f: 'pixel', s: 10, c: INK, wt: 400 }) + T(pct, 340, y + 14, { f: 'pixel', s: 10, c: C.orange, a: 'end', wt: 400 });
      out += sample(y + 18 + h) + `<path d="M20,${y + 30 + h}H340" stroke="${INK}" stroke-width="1.5" opacity=".25"/>`;
      y += 34 + h;
      return out;
    };
    s += row('HEAD · HOOK LINE', '6–7%', 34, (b) => hl('HOOK LINE', 20, b, { s: 44, a: 'start', c: C.yellow, sw: 6 }));
    s += row('HEAD 75 · SUPER', '3.5–4.5%', 20, (b) => T('SUPER / CAPTION', 20, b, { f: 'head', s: 26, w: 75, c: INK }));
    s += row('BUNGEE · SHOUT', '8–12%', 56, (b) => shout('POP!', 96, b - 4, 64, C.orange, { ex: 4 }));
    s += row('PIXEL · LABEL', '2–2.5%', 12, (b) => pix('LV.1  0:03  REEL 01', 20, b - 14, 2, INK));
    s += row('TAG · 2 WORDS MAX', '5–7%', 38, (b) => T('snack loud', 20, b, { f: 'tag', s: 40, c: C.pink, sc: INK, sw: 4 }));
    s += row('DESI · PAIRED', 'MATCH LINE', 26, (b) => T('पॉप करो!', 20, b, { f: 'desi', s: 30, c: C.purple }));
    return GP.svg(360, 444, s, { label: 'Type scale for on-screen text, shown at true size on a 360 by 640 frame: hook line, super, Bungee shout, pixel label, graffiti tag and Devanagari accent.' });
  }

  function toolkit() {
    const rules = [
      ['Hook line', 'Archivo compressed black (head), ink outline', '6–7% of frame height', '115–135 px', 'Max 6 words, 2–3 lines, on screen from frame 1.'],
      ['Super / caption', 'Archivo black at 75% width', '3.5–4.5%', '68–86 px', 'One idea per card. Hold 0.3 s per word + 0.5 s, never under 1.2 s.'],
      ['Shout / SFX word', 'Bungee, ink outline + extrude', '8–12%', '150–230 px', 'One per cut, lands on the kick (POP!, SLAP!, CRUNCH!).'],
      ['Label, counter, timer', 'Silkscreen or GP pixel bitmap', '2–2.5%', '38–48 px', 'Game-UI talk only: LV.1, 0:03, Q1/3, REEL 01.'],
      ['Graffiti accent', 'Sedgwick Ave Display', '5–7%', '96–135 px', 'Two words max, decoration only, never information.'],
      ['Devanagari accent', 'Yatra One', 'Match the English line', '≥ 68 px', 'Always paired with English: पॉप करो!, गली पॉप.'],
    ];
    return `<div class="block">
      <h3 class="sub"><span class="k">13.0</span>Motion toolkit</h3>
      <p class="lede">Eight reusable devices that make every reel feel like one channel. Each board shows the in, peak and out frames on a 9:16 strip, with the timeline under it. Pink diamonds are keyframes, ticks are frames at 25 fps.</p>
      <div class="grid g4">${devices()}</div>
    </div>
    <div class="block">
      <h3 class="sub"><span class="k">13.0</span>On-screen type &amp; safe zones</h3>
      <p class="lede">App UI covers the top ~14% and the bottom ~20% of a reel, plus an action rail on the right. All words live in the text-safe area between them. Pictures can bleed anywhere.</p>
      <div class="grid g3">
        ${phoneFig(safeBoard(), 'Safe zones', 'Top 270 px and bottom 384 px (on 1080 × 1920) are app UI: no text, no logo. The right rail (≈ 12% wide, lower half) stays clear of words too.')}
        ${phoneFig(big(endCard(C.yellow) + ghost('#fff', 0.35), 'End card: GULLY POP logo, POP KARO!, पॉप करो!, a CTA pill and @gullypop.in on ink with yellow rays, shown under a faint app-UI ghost.'), 'End card', 'Every reel ends here. Logo, POP KARO!, Devanagari echo, one CTA pill that changes per reel, handle. All inside the safe area, held 1.5 to 2 seconds.')}
        <figure class="art"><div class="frame">${typeBoard()}</div><figcaption><b>Type scale</b>Sizes are font size as a share of frame height, drawn true to scale on a 360 × 640 frame. Two type styles per frame, max.</figcaption></figure>
      </div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Role</th><th>Font</th><th>Size (÷ frame height)</th><th>On 1080 × 1920</th><th>Rule</th></tr></thead><tbody>
        ${rules.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${c}</td>` : `<td><b>${c}</b></td>`)).join('')}</tr>`).join('')}
      </tbody></table></div>
      <div class="grid g3">
        <div class="callout"><span class="label">Legibility</span><p>Text gets an ink outline at 12–16% of its size, or sits on an ink box. Never set words straight onto a puff pile or a pack face.</p></div>
        <div class="callout"><span class="label">Cut rhythm</span><p>Cut on the beat at 100–140 BPM: a new picture every 0.5–1.5 s. The hook resolves by 2 s. One POP! burst per reel, saved for the reveal.</p></div>
        <div class="callout"><span class="label">Sound-off first</span><p>Every line that matters is burned in as on-screen type. Voice-over gets auto-captions on top. Crunch beats always get a meter or a SFX word on screen.</p></div>
      </div>
    </div>`;
  }

  /* =====================================================================
     REELS
     ===================================================================== */
  function reel1() {
    const sky = grad([[0, C.yellow], [0.55, C.orange], [1, C.pink]]);
    let cv = sky.def + rect(sky.url, W, 300) + rays(180, 300, 18, '#fff', 0.14);
    cv += `<circle cx="180" cy="300" r="124" fill="${C.cream}"/><circle cx="180" cy="300" r="124" fill="url(#gp-ht-yellow)"/>`;
    cv += rect(C.forest, W, 340, 0, 300) + `<ellipse cx="180" cy="314" rx="170" ry="10" fill="${C.cream}" opacity=".3"/><path d="M20,336h64M262,334h76M40,612h40M270,620h50" stroke="${C.cream}" stroke-width="3" stroke-linecap="round" opacity=".4"/>`;
    cv += birds(30, 132) + birds(62, 116, 0.7) + birds(300, 150, 0.8);
    cv += GP.makhanaLeaf(46, 364, 60) + GP.makhanaLeaf(324, 350, 44) + GP.makhanaLeaf(180, 384, 124);
    cv += put(GP.pouchFlavour(FL.classic), 98, 134, 0.52);
    cv += GP.puff(30, 350, 14, { outline: 2.5, roast: true, seed: 3 }) + GP.puff(58, 360, 11, { outline: 2.5, roast: true, seed: 7 }) + GP.puff(330, 340, 12, { outline: 2.5, roast: true, seed: 9 });
    cv += GP.icon('pin', 22, 34, 2.4, { '#': C.orange }) + pix('MAKHANA POND, 5:42 AM', 44, 38, 1.8, INK);
    const cover1 = cover('01', ['FROM THE POND', 'TO THE WORLD'], C.orange, cv, { dur: '0:30', hl: [1], label: 'Reel 1 cover: a Classic Salted pack rises like the sun over the makhana ponds at dawn, title FROM THE POND TO THE WORLD.' });

    const wat = grad([[0, '#2E6B4B'], [1, '#0E2C1D']]);
    let hk = wat.def + rect(wat.url, W, H) + `<ellipse cx="200" cy="250" rx="150" ry="34" fill="${C.gold}" opacity=".45" filter="url(#gp-blur12)"/>`;
    [40, 72, 104].forEach((r, i) => (hk += `<ellipse cx="244" cy="520" rx="${r}" ry="${r1(r * 0.32)}" fill="none" stroke="${C.cream}" stroke-width="2" opacity="${0.5 - i * 0.14}"/>`));
    hk += GP.makhanaLeaf(70, 128, 58) + GP.makhanaLeaf(306, 170, 40) + GP.makhanaLeaf(70, 520, 84) + GP.makhanaLeaf(312, 470, 50) + folkLotus(244, 520, 0.62, C.forest, C.pink);
    hk += rect('#000', W, 62) + rect('#000', W, 62, 0, 578);
    hk += hls(['THIS SNACK', 'STARTED', 'IN A POND.'], 180, 270, 56, { s: 52 });
    const pt = 'MAKHANA POND, 5:42 AM', px0 = r1(180 - (GP.pixW(pt, 1.8) + 26) / 2);
    hk += GP.icon('pin', px0, 413, 2.6, { '#': C.orange }) + pix(pt, px0 + 26, 418, 1.8, C.cream);
    const hook1 = hook(hk, 'Reel 1 first frame: dawn light on a makhana pond, letterboxed, with the line THIS SNACK STARTED IN A POND and a pin tag reading MAKHANA POND, 5:42 AM.', null);

    const s1 = grad([[0, C.yellow], [1, C.orange]]);
    const frames = [
      [thumb(s1.def + rect(s1.url, 180, 196) + rays(90, 196, 14, '#fff', 0.16) + `<circle cx="90" cy="196" r="56" fill="${C.cream}"/>` + rect(C.forest, 180, 124, 0, 196) + GP.makhanaLeaf(36, 230, 34) + GP.makhanaLeaf(150, 258, 28) + birds(122, 150, 0.7) + hls(['THIS SNACK', 'STARTED IN', 'A POND.'], 90, 82, 27, { s: 26 }), 'Dawn over the ponds with the line THIS SNACK STARTED IN A POND.'),
        '0:00–0:03', 'Slow push-in over the ponds at sunrise. Hook line on frame 1.'],
      [thumb(rect(C.forest) + `<path d="M0,200 q45,-8 90,0 t90,0" fill="none" stroke="${C.cream}" stroke-width="2" opacity=".5"/>` + `<path d="M30,166 Q90,262 150,166Z" fill="#C99A50" stroke="${INK}" stroke-width="3"/><path d="M50,180 l14,24 M74,178 l12,36 M100,178 l-8,36 M124,180 l-14,26" stroke="${INK}" stroke-width="1.6" opacity=".45"/><ellipse cx="90" cy="166" rx="60" ry="14" fill="#E0B56A" stroke="${INK}" stroke-width="3"/>` + seeds(46, 152, 88, 14, 22, 5) + `<path d="M58,232v20M90,240v28M120,230v18" stroke="${C.cream}" stroke-width="2.5" stroke-linecap="round" opacity=".6"/>` + GP.icon('pin', 18, 60, 1.8, { '#': C.orange }) + pix('MAKHANA POND', 36, 62, 1.4, C.cream) + hls(['FROM THE', 'POND BED.'], 90, 104, 24, { s: 24, c: C.yellow }), 'A woven basket lifts dark makhana seeds out of the pond water.'),
        '0:03–0:07', 'Close-up: seeds lifted from the pond in a woven basket, water streaming off. Pin super.'],
      [thumb(rect('#D9B77A') + `<path d="${Array.from({ length: 27 }, (_, i) => `M0,${i * 12}H180`).join('')}${Array.from({ length: 15 }, (_, i) => `M${i * 12},0V320`).join('')}" stroke="#B88F4E" stroke-width="1.4"/>` + seeds(10, 60, 160, 240, 46, 9) + `<circle cx="150" cy="34" r="18" fill="${C.yellow}" stroke="${INK}" stroke-width="3"/>` + rays(150, 34, 12, C.yellow, 0.5, 60) + hl('SUN-DRIED.', 90, 160, { s: 40, c: C.yellow, sw: 7 }), 'Top-down: makhana seeds drying on a woven mat in the sun.'),
        '0:07–0:11', 'Top-down timelapse of seeds drying on a mat. Shadows sweep across.'],
      [thumb(rect(INK) + speed(90, 172, 70, 260, 26, '#fff', 8) + GP.burst(90, 172, 80, 13, C.yellow, { sc: INK, sw: 3, seed: 5 }) + `<path d="${GP.blob(38, 120, 10, 3, 0.3, 6)}" fill="${SEED}"/><path d="${GP.blob(146, 236, 9, 5, 0.3, 6)}" fill="${SEED}"/>` + GP.puff(90, 176, 42, { outline: 3.5, seed: 12 }) + shout('POP!', 90, 90, 40, C.yellow, { r: -6 }), 'A dark seed bursts into a white makhana puff inside a yellow comic burst, POP!'),
        '0:11–0:13', 'Beat drop. The seed pops into a puff: comic POP! burst cut on the kick.'],
      [thumb(rect(C.forest) + dissolve(0, 0, 180, 320, 15, C.orange, 11, 'r') + hls(['ROASTED.', 'SEASONED.', 'LOUD.'], 90, 74, 28, { s: 27, c: C.yellow }) + GP.puff(40, 176, 22, { outline: 2.5, roast: true, dust: FL.peri.dust, seed: 1 }) + GP.puff(104, 198, 20, { outline: 2.5, roast: true, dust: FL.cheese.dust, seed: 2 }) + GP.puff(148, 158, 17, { outline: 2.5, roast: true, dust: FL.cream.dust, seed: 3 }) + GP.puff(60, 240, 18, { outline: 2.5, roast: true, dust: FL.mint.dust, seed: 4 }) + GP.puff(132, 244, 19, { outline: 2.5, roast: true, seed: 5 }), 'Pond green dissolves into orange pixels as roasted puffs tumble in five seasonings.'),
        '0:13–0:20', 'Pixel dissolve from pond to kitchen. Puffs tumble through five seasonings, one per beat.'],
      [thumb(rect(C.purple) + rays(90, 170, 16, C.violet, 0.5) + miniPack(FL.classic, 42, 92, 0.3) + `<path d="M24,248 Q90,214 156,248" fill="none" stroke="${C.cream}" stroke-width="2.5" stroke-dasharray="4 5"/>` + GP.icon('pin', 12, 240, 2, { '#': C.orange }) + globe(160, 250, 11) + hls(['FROM THE GULLY.', 'TO THE WORLD.'], 90, 62, 24, { s: 22, c: C.yellow }), 'The Classic Salted pack rises with a dotted route from a pond pin to a globe.'),
        '0:20–0:26', 'Pack rises into frame like the sunrise. Route line draws from the pin to the globe.'],
      [thumb(endThumb(C.orange, 'FROM THE GULLY'), 'End card with logo and POP KARO!'), '0:26–0:30', 'End card: logo slam, POP KARO!, CTA pill.'],
    ];
    return { n: 1, title: 'From the pond to the world', lede: 'The origin film. Cinematic and quiet for eleven seconds, then the seed pops and the reel turns into GULLY POP. It earns the loudness by showing where makhana comes from first.',
      cover: cover1, coverCap: 'Pack as the rising sun on a lily pad. The only cover with a cinematic sky, because it is the origin story.',
      hook: hook1, hookCap: 'Letterboxed pond at dawn. The line does the hooking: it is a surprise that a snack starts in water.',
      spec: [['DURATION', '0:30 · 9:16 · 1080 × 1920 · 25 fps'], ['HOOK', 'Frame 1: pond at dawn with “THIS SNACK STARTED IN A POND.” No logo until 0:20.'],
        ['TYPE', '“THIS SNACK STARTED IN A POND.” (head, hook) · “MAKHANA POND, 5:42 AM” (pixel + pin) · “FROM THE POND BED.” · “SUN-DRIED.” (head supers) · “POP!” (Bungee shout) · “ROASTED. SEASONED. LOUD.” · “FROM THE GULLY. TO THE WORLD.”'],
        ['TRANSITIONS', 'Slow push-ins and match cuts to 0:11 · POP! burst cut on the drop · pixel dissolve into the flavour section · pack rise · logo slam.'],
        ['CHARACTERS', 'None on screen; product is the hero. Makku appears only on the Classic Salted pack.'],
        ['SOUND / SFX', 'Ambient pond (birds, water, wind) over a low drone, tabla roll building at ~90 BPM; one dry crunch at 0:11 drops into a 120 BPM dhol + 808 beat. Process shots must match the real sourcing partner [Partner name].'],
        ['CTA', 'End-card pill “FROM THE GULLY” + POP KARO! Caption: “Tag your snack buddy.”']],
      frames };
  }

  function lineup(cx, base, s, gap, eyes = true) {
    const f = GP.uid('sil');
    const ids = ['chillu', 'tadka', 'makku', 'dhamaka', 'jugaad'], ex = ['chill', 'smug', 'cool', 'cheesy', 'smooth'];
    let out = `<defs><filter id="${f}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feMorphology in="SourceAlpha" operator="dilate" radius="5" result="d"/><feFlood flood-color="${C.violet}"/><feComposite in2="d" operator="in" result="rim"/><feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 .08  0 0 0 0 .07  0 0 0 0 .1  0 0 0 1 0" result="sil"/><feMerge><feMergeNode in="rim"/><feMergeNode in="sil"/></feMerge></filter></defs>`;
    [0, 4, 1, 3, 2].forEach((i) => {
      const k = i === 2 ? s * 1.16 : s;
      out += put(`<g filter="url(#${f})">${GP.mascot(ids[i], { expr: ex[i] })}</g>${eyes ? GP.eyes(120, 122, 1.3, { look: [i < 2 ? 4 : i > 2 ? -4 : 0, 1] }) : ''}`, cx + (i - 2) * gap - 120 * k, base - 282 * k, k);
    });
    return out;
  }
  function reel2() {
    let cv = rect(C.yellow, W, H) + rays(180, 250, 22, '#fff', 0.35) + ht(0, 0, W, 400, 'gp-ht-ink-lg', 'rad', 0.16);
    cv += put(GP.mascot('chillu', { expr: 'gg' }), -16, 36, 0.62) + put(GP.mascot('jugaad', { expr: 'smooth' }), 226, 30, 0.62);
    cv += put(GP.mascot('tadka', { expr: 'spicy' }), -34, 146, 0.72) + put(GP.mascot('dhamaka', { expr: 'hype' }), 220, 156, 0.72);
    cv += put(GP.mascot('makku', { expr: 'hype' }), 66, 132, 0.95);
    cv += pill('5 PLAYERS', 180, 42, 2, C.yellow, INK, { r: -3 });
    const cover2 = cover('02', ['MEET THE', 'GULLY GANG'], C.yellow, cv, { dur: '0:25', label: 'Reel 2 cover: the five Gully Gang characters crowd the frame on yellow with Makku in front, title MEET THE GULLY GANG.', fc: INK, bg: C.yellow });

    const bg2 = '#24104F';
    let hk = rect(bg2, W, H);
    [42, 112, 180, 248, 318].forEach((x, i) => (hk += `<path d="M${x - 14},0 L${x + 14},0 L${x + 64},470 L${x - 64},470Z" fill="#fff" opacity="${i === 2 ? 0.14 : 0.08}"/>`));
    hk += `<ellipse cx="180" cy="478" rx="200" ry="34" fill="${C.violet}" opacity=".45"/>` + lineup(180, 482, 0.58, 70);
    hk += hls(['5 SNACKS', 'WALKED INTO', 'A GULLY...'], 180, 160, 54, { s: 52 }) + pill("WHO'S WHO?", 180, 274, 2, INK, C.yellow, { r: -3 });
    const hook2 = hook(hk, 'Reel 2 first frame: five dark character silhouettes under spotlights with only their eyes showing, line 5 SNACKS WALKED INTO A GULLY.', null);

    const card = (id, n, expr, back = '', front = '') => {
      const m = GP.M[id], fl = GP.flavour(id), light = fl.id === 'cheese' || fl.id === 'mint';
      let s = rect(fl.bg) + ht(0, 0, 180, 320, light ? 'gp-ht-white' : 'gp-ht-ink', 'rad', 0.28) + back;
      s += put(GP.mascot(id, { expr }), 90 - 0.6 * 120, 102, 0.6) + front;
      s += GP.bubble(14, 48, 152, 38, GP.wrap(m.line, 20), { tail: 'br', s: 13, lh: 14, shadow: true });
      s += `<path d="M0,214 H160 L148,252 H0Z" fill="${INK}"/>` + T(m.name, 12, 238, { f: 'sign', s: 22, c: fl.hi === INK ? C.yellow : fl.id === 'classic' ? C.yellow : fl.hi }) + T(m.role.toUpperCase(), 12, 249, { f: 'pixel', s: 7.5, c: '#fff', wt: 400 });
      s += pill('P' + n, 146, 200, 1.3, INK, '#fff', { r: 6 });
      return thumb(s, `Player card ${n}: ${m.name}, ${m.role}, saying “${m.line}”`);
    };
    const conf = GP.scatter(4, 90, 172, 200, 14, 21, (x, y, rnd, i) => GP.star(x, y, 4 + rnd() * 4, i % 2 ? C.gold : C.pink, { sc: INK, sw: 1.5, rot: rnd() }));
    const frames = [
      [thumb(rect(bg2) + `<path d="M76,0 L104,0 L150,250 L30,250Z" fill="#fff" opacity=".1"/>` + lineup(90, 250, 0.28, 34) + hls(['5 SNACKS.', '1 GULLY.'], 90, 84, 34, { s: 34 }), 'Five silhouettes with glowing eyes and the line 5 SNACKS. 1 GULLY.'), '0:00–0:02', 'Lights off. Five silhouettes; eyes blink on, one per beat.'],
      [card('makku', 1, 'cool', rays(90, 170, 16, '#fff', 0.35)), '0:02–0:06', 'MAKKU slides in on a whip pan; name bar sticker-slaps in.'],
      [card('tadka', 2, 'rage', GP.burst(90, 170, 110, 16, C.red, { seed: 3, inner: 0.72 }) + GP.icon('flame', 14, 120, 2.6, { '#': C.yellow, a: C.red }) + GP.icon('flame', 146, 150, 2.2, { '#': C.yellow, a: C.red })), '0:06–0:10', 'TADKA bursts in on a flame POP! cut. Screen shake 4 frames.'],
      [card('chillu', 3, 'chill', dissolve(0, 90, 180, 230, 15, '#1FCB64', 4, 'l')), '0:10–0:14', 'CHILLU pixel-dissolves in, half asleep. Controller click SFX.'],
      [card('dhamaka', 4, 'hype', '', conf), '0:14–0:18', 'DHAMAKA pops up from the bottom edge. Confetti stars on the beat.'],
      [card('jugaad', 5, 'smooth', slices(180, [[100, 10, -8], [160, 6, 10], [190, 12, -6]], [C.lime, '#073520', C.lime]), GP.sparkle(70, 168, 12, '#fff') + GP.sparkle(150, 160, 8, '#fff')), '0:18–0:22', 'JUGAAD arrives on a glitch wipe; lens glint on the aviators.'],
      [thumb(rect(INK) + rect('url(#gp-scan)') + hls(['PICK YOUR', 'PLAYER'], 90, 72, 30, { s: 32, c: C.yellow }) + [['makku', 40, 140], ['tadka', 90, 140], ['chillu', 140, 140], ['dhamaka', 65, 196], ['jugaad', 115, 196]].map(([id, x, y], i) => GP.mascotBadge(id, x, y, 22, { sw: 3, dy: 124 }) + pill(String(i + 1), x + 16, y + 10, 1.3, INK, '#fff')).join('') + `<path d="M14,114 v-8 h8 M66,114 v-8 h-8 M14,166 v8 h8 M66,166 v8 h-8" fill="none" stroke="${C.yellow}" stroke-width="3"/>` + pix('COMMENT 1-5', 90, 240, 1.6, C.green, { a: 'middle' }), 'Player-select screen: five character badges numbered 1 to 5, PICK YOUR PLAYER.'),
        '0:22–0:25', 'Player-select grid, cursor hops across all five. Cut to end card (0:24).'],
    ];
    return { n: 2, title: 'Meet the Gully Gang', lede: 'A player-select intro for the five characters. Each one gets four seconds, its own entrance device and its catchphrase, so people pick a favourite before they pick a flavour.',
      cover: cover2, coverCap: 'A crowd shot: five characters stacked, Makku front and centre and cut off by the title band like a gang photo.',
      hook: hook2, hookCap: 'Silhouettes only, eyes on. People stay to see who is who.',
      spec: [['DURATION', '0:25 · 9:16'], ['HOOK', 'Blackout, five silhouettes, eyes blink on: “5 SNACKS WALKED INTO A GULLY...” + pixel tag “WHO’S WHO?”'],
        ['TYPE', 'Names in Bungee: MAKKU, TADKA, CHILLU, DHAMAKA, JUGAAD · roles in Silkscreen: THE OG / THE REBEL / THE CHILL GAMER / THE HYPE MACHINE / THE STREET-SMART FIXER · catchphrases in bubbles (head): “Original hoon, copy nahi.” “Thanda? Never heard of her.” “Bro, lag mat kar.” “Volume badhao!” “Problem? Solution mere paas hai.” · “PICK YOUR PLAYER” · “COMMENT 1-5”'],
        ['TRANSITIONS', 'One device per character: sticker slap (Makku), flame burst cut (Tadka), pixel dissolve (Chillu), pop-up + confetti (Dhamaka), glitch wipe (Jugaad).'],
        ['CHARACTERS', 'One per card, centred, feet tucked behind the lower-third name bar. All five as badges at the end.'],
        ['SOUND / SFX', '110 BPM bouncy hip-hop with a chiptune lead. A one-bar sting per character: bass slide, flame whoosh, controller click, crowd cheer, coin clink. Optional Hinglish VO reads the names.'],
        ['CTA', '“Comment your player 1–5.” End card pill: FOLLOW THE GANG.']],
      frames };
  }

  function reel3() {
    const spots = [['makku', 70, 124, 'A'], ['tadka', 290, 124, 'B'], ['chillu', 60, 268, 'C'], ['dhamaka', 300, 268, 'D'], ['jugaad', 180, 322, 'E']];
    let cv = rect(C.purple, W, H) + rays(180, 200, 24, C.violet, 0.45);
    let bulbs = '';
    for (let i = 0; i <= 16; i++) bulbs += `<circle cx="${20 + i * 20}" cy="34" r="4.5"/><circle cx="${20 + i * 20}" cy="374" r="4.5"/>`;
    for (let j = 1; j < 17; j++) bulbs += `<circle cx="20" cy="${34 + j * 20}" r="4.5"/><circle cx="340" cy="${34 + j * 20}" r="4.5"/>`;
    cv += `<g fill="${C.yellow}">${bulbs}</g>` + pix('?', 180, 92, 22, C.yellow, { a: 'middle', sh: INK, shd: 9, ol: 4 });
    spots.forEach(([id, x, y, l]) => (cv += GP.mascotBadge(id, x, y, 38, { bg: GP.flavour(id).bg, dy: 126, sw: 4 }) + pill(l, x + 30, y - 44, 1.8, INK, '#fff', { sc: INK, sw: 2.5 })));
    const cover3 = cover('03', ['WHICH FLAVOUR', 'ARE YOU?'], C.green, cv, { dur: '0:20', label: 'Reel 3 cover: a quiz-show board with a giant pixel question mark and five character badges labelled A to E, title WHICH FLAVOUR ARE YOU?' });

    let hk = rect(C.orange, W, H) + ht(0, 0, W, H, 'gp-ht-ink-lg', 'rad', 0.2) + speed(180, 320, 130, 420, 30, '#fff', 3);
    hk += GP.burst(180, 296, 112, 14, C.yellow, { sc: INK, sw: 5, seed: 4 }) + shout('3', 180, 352, 150, '#fff', { ex: 9, sw: 11 });
    hk += hl('ANSWER FAST.', 180, 168, { s: 54 }) + hls(["WE'LL GUESS", 'YOUR FLAVOUR.'], 180, 452, 46, { max: 256, s: 44, c: C.yellow });
    hk += rect(INK, 200, 14, 80, 98) + rect(C.green, 120, 8, 83, 101);
    const hook3 = hook(hk, 'Reel 3 first frame: a giant countdown number 3 in a yellow burst on orange, ANSWER FAST, WE’LL GUESS YOUR FLAVOUR.', null, INK);

    const timer = (q, fill, col = '#fff') => pix(q, 14, 50, 1.6, col) + `<rect x="62" y="49" width="104" height="13" fill="none" stroke="${col}" stroke-width="2"/>` + rect(col, r1(100 * fill), 9, 64, 51);
    const tile = (x, y, ic, on) => `<rect x="${x}" y="${y}" width="44" height="44" rx="6" fill="${on ? C.yellow : '#fff'}" stroke="${INK}" stroke-width="3"/>` + GP.icon(ic, x + 22 - (GP.iconSize(ic)[0] * 3) / 2, y + 22 - (GP.iconSize(ic)[1] * 3) / 2, 3, { '#': ic === 'flame' ? C.red : ic === 'star' ? C.gold : ic === 'crown' || ic === 'coin' ? C.gold : C.purple, a: C.yellow, o: INK });
    const opt = (y, txt, on) => `<rect x="16" y="${y}" width="148" height="30" fill="${on ? C.pink : '#fff'}" stroke="${INK}" stroke-width="3"/>` + T(txt, 24, y + 21, { f: 'head', s: 16, tl: r1(Math.min(124, txt.length * K * 16)), c: INK });
    const frames = [
      [thumb(rect(C.orange) + GP.burst(90, 160, 62, 13, C.yellow, { sc: INK, sw: 3 }) + shout('3', 90, 190, 84, '#fff', { ex: 5 }) + hl('ANSWER FAST.', 90, 70, { s: 28 }) + hls(["WE'LL GUESS", 'YOUR FLAVOUR.'], 90, 232, 22, { s: 21, c: C.yellow }), 'Countdown 3 in a burst: ANSWER FAST, WE’LL GUESS YOUR FLAVOUR.'), '0:00–0:02', 'Countdown 3-2-1 punches in on three kicks.'],
      [thumb(rect(C.purple) + timer('Q1/3', 0.6, C.green) + hl('PICK AN ICON.', 90, 98, { s: 28, c: C.yellow }) + tile(20, 116, 'crown') + tile(68, 116, 'flame', true) + tile(116, 116, 'controller') + tile(44, 170, 'star') + tile(92, 170, 'coin') + GP.icon('arrow', 116, 186, 2.4, { '#': '#fff' }), 'Question 1: PICK AN ICON with five pixel icon tiles, the flame selected.'), '0:02–0:05', 'Q1: five icon tiles. Timer bar drains in 3 s; a tap highlights one.'],
      [thumb(rect(C.yellow) + timer('Q2/3', 0.45, INK) + hl('FRIDAY NIGHT?', 90, 98, { s: 28, c: '#fff' }) + opt(116, 'A. RANKED MATCHES') + opt(154, 'B. DANCE FLOOR', true) + opt(192, 'C. STREET FOOD RUN') + GP.icon('arrow', 140, 162, 2, { '#': INK }), 'Question 2: FRIDAY NIGHT? with three answer bars.'), '0:05–0:08', 'Q2: three answers stack in; one flashes pink on the beat.'],
      [thumb(rect(C.cream) + timer('Q3/3', 0.3, INK) + hl('SPICE LEVEL?', 90, 98, { s: 28, c: C.orange }) + [0, 1, 2, 3, 4].map((i) => GP.icon('chili', 14 + i * 32, 124, 2.6, { '#': i < 4 ? C.red : '#C9C1B4', g: '#2FB24C' })).join('') + `<rect x="16" y="186" width="148" height="12" rx="6" fill="${INK}"/><rect x="16" y="186" width="118" height="12" rx="6" fill="${C.orange}"/><circle cx="134" cy="192" r="10" fill="#fff" stroke="${INK}" stroke-width="3"/>` + pix('MILD', 16, 210, 1.3, INK) + pix('MAX', 164, 210, 1.3, INK, { a: 'end' }), 'Question 3: SPICE LEVEL? with a row of chillies and a slider at four out of five.'), '0:08–0:11', 'Q3: chilli slider swipes to 4/5 with a sizzle SFX.'],
      [thumb(rect(INK) + slices(180, [[90, 8, -10], [150, 14, 8], [236, 6, -4]], [C.pink, CYAN, C.lime]) + glitchT('CALCULATING', 90, 130, 30) + `<rect x="20" y="160" width="140" height="22" fill="none" stroke="${C.green}" stroke-width="2.5"/>` + dissolve(24, 164, 132, 14, 7, C.green, 3, 'l', { k: 2.2, off: -0.4 }) + pixS('73%', 90, 194, 1.6, C.green, { a: 'middle' }) + rect('url(#gp-scan)'), 'Glitch screen: CALCULATING with a pixel loading bar at 73 percent.'), '0:11–0:13', 'Glitch wipe to CALCULATING... Pixel bar fills; RGB split jitter.'],
      [thumb(rect(C.orange) + rays(90, 190, 16, C.yellow, 0.35) + put(GP.mascot('tadka', { expr: 'spicy' }), -6, 120, 0.55) + miniPack(FL.peri, 98, 124, 0.24, 8) + pix("YOU'RE", 90, 50, 2, INK, { a: 'middle' }) + hl('PERI PERI.', 90, 104, { s: 42, c: C.yellow, ex: 3 }) + pill('HEAT ON. BORING OFF.', 90, 232, 1.2, C.yellow, INK), 'Result: YOU’RE PERI PERI, Tadka and the Peri Peri pack.'), '0:13–0:17', 'POP! reveal: result flavour + character. Five versions, one per flavour.'],
      [thumb(rect(C.yellow) + ht(0, 0, 180, 320, 'gp-ht-ink', 't', 0.22) + hls(['WHICH ONE', 'DID YOU GET?'], 90, 82, 28, { s: 28, c: '#fff' }) + GP.MASCOT_IDS.map((id, i) => GP.mascotBadge(id, 22 + i * 34, 152, 15, { sw: 2.5, dy: 124 })).join('') + pix('COMMENT BELOW', 90, 190, 1.5, INK, { a: 'middle' }) + GP.arrow(90, 204, 90, 236, INK, { w: 3, bend: 0.2, head: 9 }), 'CTA: WHICH ONE DID YOU GET? with five badges, COMMENT BELOW.'), '0:17–0:20', 'CTA card, then end card (0:19) with pill “COMMENT YOUR FLAVOUR”.'],
    ];
    return { n: 3, title: 'Which flavour are you?', lede: 'A fast three-question quiz that ends on a flavour result. We cut five versions with the same first 13 seconds and a different reveal, so each flavour gets its own post and people compare in the comments.',
      cover: cover3, coverCap: 'Quiz-show board with marquee bulbs, a pixel question mark and the five characters as answers A to E.',
      hook: hook3, hookCap: 'A countdown gives a reason to stay three seconds. The 3 is the biggest thing on screen.',
      spec: [['DURATION', '0:20 · ×5 endings'], ['HOOK', 'Countdown “3” in a burst: “ANSWER FAST.” / “WE’LL GUESS YOUR FLAVOUR.”'],
        ['TYPE', 'Questions in head: “PICK AN ICON.” “FRIDAY NIGHT?” “SPICE LEVEL?” · answers in head on bars: “A. RANKED MATCHES / B. DANCE FLOOR / C. STREET FOOD RUN” · counters in Silkscreen: “Q1/3”, “MILD / MAX”, “73%” · glitch “CALCULATING” · result: “YOU’RE” (pixel) + “PERI PERI.” (head) + flavour tagline pill'],
        ['TRANSITIONS', 'Hard cuts on every beat; 3-second timer bar per question; glitch RGB wipe into CALCULATING; POP! burst reveal.'],
        ['CHARACTERS', 'Badges as answer tiles on the cover; one result character per version (Tadka shown).'],
        ['SOUND / SFX', '128 BPM ticking hi-hats with a rising synth per question; tap clicks, sizzle on the chilli slider, data-crunch glitch, crowd “ohhh” sting on the reveal.'],
        ['CTA', 'Pin a comment: “Which one did you get?” End card pill: COMMENT YOUR FLAVOUR.']],
      frames };
  }

  function reel4() {
    let cv = rect(C.pink, W, H) + ht(0, 0, W, 400, 'gp-ht-ink-lg', 'rad', 0.16);
    cv += GP.icon('heart', 36, 46, 32, { '#': C.yellow, w: '#fff', sh: INK });
    cv += put(GP.pouchFlavour(FL.cheese), 92, 150, 0.5, -7);
    cv += GP.puff(40, 336, 16, { outline: 2.5, roast: true, dust: FL.cheese.dust, seed: 2 }) + GP.puff(320, 236, 14, { outline: 2.5, roast: true, dust: FL.cheese.dust, seed: 6 }) + GP.puff(76, 360, 11, { outline: 2.5, roast: true, dust: FL.cheese.dust, seed: 8 });
    cv += GP.sparkle(332, 60, 14, '#fff', { sc: INK, sw: 2.5 }) + GP.sparkle(30, 290, 10, '#fff', { sc: INK, sw: 2.5 });
    cv += GP.bubble(204, 300, 138, 42, ['OK. ONE MORE.'], { tail: 'tl', s: 19, shadow: true, r: -4 });
    const cover4 = cover('04', ['POV: YOU FOUND', 'YOUR NEW FAVE.'], C.pink, cv, { dur: '0:15', label: 'Reel 4 cover: a tilted Cheese Blast pack over a giant yellow pixel heart on pink, speech bubble OK ONE MORE, title POV: YOU FOUND YOUR NEW FAVE.' });

    const greys = ['#BDB7AF', '#A8A29A', '#C9C4BD', '#B2ACA4'];
    const shelfItems = (y, xs, seed) => { const rnd = GP.rng(seed); return xs.map((x, i) => { const h = 60 + rnd() * 50, w = 34 + rnd() * 14; return `<rect x="${x}" y="${r1(y - h)}" width="${r1(w)}" height="${r1(h)}" rx="${i % 2 ? 4 : 10}" fill="${greys[i % 4]}" stroke="#8E8880" stroke-width="2"/><rect x="${x + 6}" y="${r1(y - h + 14)}" width="${r1(w - 12)}" height="8" fill="#9A948C" opacity=".6"/>`; }).join(''); };
    let hk = rect('#D8D3CC', W, H) + `<path d="M0,0H360V640H0Z" fill="url(#gp-ht-ink)" opacity=".05"/>`;
    hk += GP.burst(180, 330, 130, 18, C.yellow, { seed: 2, inner: 0.7 }) + rays(180, 330, 16, C.yellow, 0.25, 260);
    hk += shelfItems(400, [8, 52, 250, 300], 3) + shelfItems(586, [10, 60, 110, 160, 210, 260, 306], 5) + rect('#9C958C', W, 12, 0, 400) + rect('#9C958C', W, 12, 0, 586);
    hk += miniPack(FL.cheese, 114, 250, 0.33, 0, { m: true }) + GP.sparkle(98, 270, 12, '#fff', { sc: INK, sw: 2 }) + GP.sparkle(266, 300, 9, '#fff', { sc: INK, sw: 2 });
    hk += shout('POV:', 180, 162, 62, C.pink) + hls(['YOU FOUND YOUR', 'NEW FAVOURITE SNACK.'], 180, 204, 32, { max: 290, s: 34, c: '#fff' });
    hk += GP.arrow(84, 240, 116, 300, INK, { w: 4, bend: 0.3 });
    const hook4 = hook(hk, 'Reel 4 first frame: a grey shelf of generic snacks with one glowing GULLY POP Cheese Blast pack, line POV: YOU FOUND YOUR NEW FAVOURITE SNACK.', null, INK);

    const frames = [
      [thumb(rect('#D8D3CC') + GP.burst(90, 120, 58, 14, C.yellow, { seed: 4, inner: 0.7 }) + shelfItems(156, [4, 28, 130, 152], 7) + shelfItems(212, [6, 46, 86, 126], 9) + rect('#9C958C', 180, 6, 0, 156) + rect('#9C958C', 180, 6, 0, 212) + miniPack(FL.cheese, 56, 62, 0.21) + shout('POV:', 90, 252, 34, C.pink), 'Grey shelf with one glowing Cheese Blast pack, POV:'), '0:00–0:02', 'Handheld POV down an aisle; one pack glows. Super POV: + hook line.'],
      [thumb(rect(C.pink) + speed(90, 160, 70, 240, 26, '#fff', 5) + miniPack(FL.cheese, 23, 46, 0.42, 0, { m: true }) + GP.burst(150, 66, 26, 10, C.yellow, { sc: INK, sw: 2 }) + shout('POP!', 150, 72, 13, '#fff', { ex: 1, sw: 2 }) + hl('WAIT.', 56, 240, { s: 40, c: C.yellow, r: -10 }), 'Zoom punch onto the pack: WAIT.'), '0:02–0:03', 'Zoom punch onto the pack with a POP! burst cut.'],
      [thumb(rect(C.purple) + rays(90, 150, 14, C.violet, 0.5) + miniPack(FL.cheese, 20, 150, 0.44) + `<path d="M24,170 l10,-6 l10,6 l10,-6 l10,6 l10,-6 l10,6 l10,-6 l10,6 l10,-6 l10,6 l10,-6 l10,6 l10,-6" fill="none" stroke="#fff" stroke-width="3"/>` + GP.puff(50, 116, 17, { outline: 2.5, roast: true, dust: FL.cheese.dust, seed: 1 }) + GP.puff(100, 92, 21, { outline: 2.5, roast: true, dust: FL.cheese.dust, seed: 2 }) + GP.puff(146, 124, 14, { outline: 2.5, roast: true, dust: FL.cheese.dust, seed: 3 }) + pix('TEAR. OPEN. POP.', 90, 52, 1.6, C.yellow, { a: 'middle' }), 'The pack tears open and cheese-dusted puffs burst out.'), '0:03–0:05', 'Tear along the top; puffs jump out in slow motion. Pixel super.'],
      [thumb(rect(INK) + GP.puff(90, 128, 50, { outline: 3, roast: true, dust: FL.cheese.dust, seed: 5 }) + `<path d="M64,96 l14,18 l-8,14 l16,16" fill="none" stroke="${INK}" stroke-width="3.5"/>` + crumbs(110, 80, 60, 70, 7, 3) + meter(22, 240, 12, 8, 3.2, 52, 11) + hl('...OH.', 90, 64, { s: 34 }), 'First bite: the puff cracks and the crunch meter spikes, ...OH.'), '0:05–0:08', 'First bite, macro. Crunch meter spikes. Beat drops out for one bar.'],
      [thumb(rect(C.yellow) + ht(0, 0, 180, 320, 'gp-ht-ink', 'b', 0.22) + [[78, -6], [128, 5], [178, -3]].map(([y, r], i) => `<g transform="rotate(${r} 90 ${y})"><rect x="16" y="${y - 22}" width="148" height="32" fill="${INK}"/>${hl(i === 2 ? 'OK LAST ONE.' : 'OK ONE MORE.', 90, y + 2, { s: 24, c: i === 2 ? C.pink : C.cream, sc: false })}</g>`).join('') + GP.icon('heart', 136, 30, 2.4, { '#': C.pink }) + GP.icon('heart', 18, 208, 2.4, { '#': C.pink }) + GP.puff(130, 236, 15, { outline: 2.5, roast: true, dust: FL.cheese.dust, seed: 4 }), 'Three stacked captions: OK ONE MORE, OK ONE MORE, OK LAST ONE.'), '0:08–0:10', 'Jump cuts, one hand-dip per beat. Captions sticker-slap in, stacking.'],
      [thumb(rect(C.cream) + `<ellipse cx="90" cy="248" rx="80" ry="10" fill="${INK}" opacity=".15"/>` + miniPack(FL.cheese, 18, 244, 0.33, -90) + crumbs(30, 250, 120, 12, 9, 6, '#F8E4B8') + hls(["...IT'S", 'EMPTY.'], 90, 70, 32, { s: 34, c: C.purple }), 'The pack lies empty on its side with crumbs: ...IT’S EMPTY.'), '0:10–0:12', 'Pack tipped over, crumbs only. Record-stop SFX, freeze frame.'],
      [thumb(endThumb(C.pink, 'NEW FAVE UNLOCKED'), 'End card, NEW FAVE UNLOCKED.'), '0:12–0:15', 'End card: logo, POP KARO!, pill “NEW FAVE UNLOCKED”.'],
    ];
    return { n: 4, title: 'POV: You found your new favourite snack', lede: 'A first-person discovery story in fifteen seconds, from a dull shelf to an empty pack. Handheld, jump-cut, and in on the joke that one more is never one more.',
      cover: cover4, coverCap: 'Pink, a giant pixel heart and the pack tilted mid-wobble. The bubble says what the reel is about.',
      hook: hook4, hookCap: 'Grey generic shelf, one glowing pack. POV: is in Bungee because it is the format people search for.',
      spec: [['DURATION', '0:15 · handheld POV'], ['HOOK', 'Grey shelf, one glowing pack, “POV:” (Bungee) + “YOU FOUND YOUR NEW FAVOURITE SNACK.” (head).'],
        ['TYPE', '“WAIT.” (head, tilted) · “TEAR. OPEN. POP.” (pixel) · “...OH.” · “OK ONE MORE.” ×2 + “OK LAST ONE.” (head on ink strips) · “...IT’S EMPTY.”'],
        ['TRANSITIONS', 'Zoom punch + POP! burst cut, handheld whip, sticker-slap caption stack, freeze-frame on the empty pack.'],
        ['CHARACTERS', 'None on screen. Dhamaka shows up on the Cheese Blast pack (rotate the flavour per post).'],
        ['SOUND / SFX', 'Laid-back 90 BPM lo-fi loop; bass drop on the tear; close-mic crunch at 0:05 with the music cut; record-stop on “EMPTY”.'],
        ['CTA', 'Caption: “Tag the friend who steals your pack.” End card pill: NEW FAVE UNLOCKED.']],
      frames };
  }

  function reel5() {
    let cv = rect(C.purple, W, H) + rays(268, 230, 18, C.lime, 0.16);
    cv += `<path d="M0,0H232L96,396H0Z" fill="${RAWC}"/>` + folkFish(26, 330, 0.7, -12) + folkLotus(160, 82, 0.55);
    cv += `<path d="M232,0L96,396" stroke="${C.lime}" stroke-width="6"/>`;
    cv += put(GP.pouch(GP.rawFront()), 10, 110, 0.4, -4);
    cv += GP.sparkle(310, 70, 16, C.lime, { sc: INK, sw: 2.5 }) + GP.sparkle(334, 340, 10, '#fff', { sc: INK, sw: 2 }) + GP.puff(320, 300, 15, { outline: 2.5, roast: true, dust: FL.peri.dust, seed: 7 });
    cv += put(GP.pouchFlavour(FL.peri), 168, 90, 0.56, 6);
    cv += pill('BEFORE', 70, 76, 2, RAWC, C.forest, { r: -4 }) + pill('AFTER', 290, 40, 2, INK, C.lime, { r: 5 });
    cv += GP.arrow(120, 250, 190, 200, INK, { w: 5, bend: -0.25, head: 16 });
    const cover5 = cover('05', ['THE MAKHANA', 'GLOW-UP'], C.lime, cv, { dur: '0:20', label: 'Reel 5 cover: diagonal split, the cream Raw Makhana pack marked BEFORE and the neon Peri Peri pack marked AFTER, title THE MAKHANA GLOW-UP.' });

    let hk = rect(RAWC, W, H) + `<rect x="18" y="74" width="324" height="492" fill="none" stroke="${C.forest}" stroke-width="1.5" opacity=".5"/>`;
    hk += `<g filter="url(#gp-macro)">${GP.puff(180, 320, 96, { shadow: true, seed: 31 })}</g>`;
    hk += hls(['THIS IS', 'A MAKHANA.'], 180, 150, 52, { s: 54, c: C.forest, sc: false });
    hk += pill('LV.1', 278, 226, 2.6, RAWC, INK, { r: 8 }) + pix('WATCH IT LEVEL UP', 180, 466, 2, C.forest, { a: 'middle' });
    const hook5 = hook(hk, 'Reel 5 first frame: a single raw makhana puff on cream with the line THIS IS A MAKHANA and a LV.1 tag.', null, INK);

    const lv = (t, c = INK, bg = '#fff') => pill(t, 140, 226, 1.8, c, bg, { r: 8, sc: INK, sw: 2 });
    const step = (t) => pill(t, 90, 46, 1.8, C.yellow, INK);
    const heat = `<path d="M50,116 q-7,-9 0,-18 t0,-18 M90,108 q-7,-9 0,-18 t0,-18 M130,116 q-7,-9 0,-18 t0,-18" fill="none" stroke="${C.yellow}" stroke-width="4" stroke-linecap="round"/>`;
    const dust = GP.scatter(10, 70, 160, 150, 40, 12, (x, y, rnd, i) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(2 + rnd() * 2.5)}" fill="${[FL.peri.dust, FL.cheese.dust, FL.cream.dust, FL.mint.dust, C.yellow][i % 5]}"/>`);
    const frames = [
      [thumb(rect(RAWC) + GP.puff(90, 170, 50, { shadow: true, outline: 3, seed: 31 }) + hls(['THIS IS A', 'MAKHANA.'], 90, 66, 26, { s: 26, c: C.forest, sc: false }) + lv('LV.1'), 'A lone raw makhana on cream, LV.1.'), '0:00–0:02', 'Lone raw puff, still. Super + LV.1 tag.'],
      [thumb(rect(C.yellow) + speed(90, 160, 60, 220, 22, INK, 2) + GP.puff(90, 170, 50, { outline: 3, seed: 31 }) + shades(90, 158, 74) + GP.burst(146, 104, 22, 9, C.pink, { sc: INK, sw: 2 }) + shout('SLAP!', 146, 108, 11, '#fff', { ex: 1, sw: 2 }) + step('+ SHADES') + lv('LV.12'), 'Shades slap onto the puff: + SHADES, LV.12.'), '0:02–0:05', 'Sticker slap: Makku-style shades land on the puff. LV counter rolls.'],
      [thumb(rect(C.orange) + heat + GP.puff(90, 170, 50, { outline: 3, roast: true, seed: 31 }) + shades(90, 158, 74) + GP.icon('flame', 24, 228, 2.6, { '#': C.red, a: C.yellow }) + GP.icon('flame', 136, 220, 2.6, { '#': C.red, a: C.yellow }) + step('+ ROAST') + lv('LV.40'), 'The puff turns golden over heat: + ROAST, LV.40.'), '0:05–0:08', 'Heat-shimmer warp; puff turns golden. Sizzle SFX.'],
      [thumb(rect(C.purple) + dust + GP.puff(90, 170, 50, { outline: 3, roast: true, dust: FL.cheese.dust, dustN: 30, seed: 31 }) + shades(90, 158, 74) + step('+ FLAVOUR') + lv('LV.77', INK, C.yellow), 'Seasoning rains down in five colours: + FLAVOUR, LV.77.'), '0:08–0:11', 'Seasoning rain in five colours, one colour per beat.'],
      [thumb(rect(C.yellow) + tiles(0, 0, 180, 320, 30, C.purple, 0.16) + [0, 4, 1, 3, 2].map((i) => `<g transform="translate(90 330) rotate(${(i - 2) * 14}) translate(-34 -236) scale(.21)">${miniPack(GP.F[i], 0, 0, 1)}</g>`).join('') + pix('LV.99', 90, 52, 3.4, '#fff', { a: 'middle', sh: INK, shd: 3 }) + hl('FIVE WAYS.', 90, 248, { s: 30, c: '#fff' }), 'Checker wipe into all five packs: LV.99, FIVE WAYS.'), '0:11–0:15', 'Checker wipe reveals all five packs; LV.99 with a level-up chime.'],
      [thumb(rect(RAWC, 90) + rect(C.purple, 90, 320, 90) + `<path d="M90,0V320" stroke="${C.lime}" stroke-width="4"/>` + GP.puff(46, 170, 30, { outline: 2.5, seed: 31 }) + miniPack(FL.peri, 100, 112, 0.22, 4) + pix('BEFORE', 45, 230, 1.3, C.forest, { a: 'middle' }) + pix('AFTER', 135, 230, 1.3, C.lime, { a: 'middle' }) + hls(['GLOW-UP', 'COMPLETE.'], 90, 70, 28, { s: 30, c: C.lime }), 'Before and after split: raw puff versus Peri Peri pack, GLOW-UP COMPLETE.'), '0:15–0:18', 'Split-screen slides together: raw puff vs pack.'],
      [thumb(endThumb(C.lime, 'PICK YOUR GLOW-UP'), 'End card, PICK YOUR GLOW-UP.'), '0:18–0:20', 'End card: pill “PICK YOUR GLOW-UP”.'],
    ];
    return { n: 5, title: 'The makhana glow-up', lede: 'A levelling-up makeover. One plain makhana goes from LV.1 to LV.99 in four upgrades. It shows what we do to the seed without making any claims about it.',
      cover: cover5, coverCap: 'Diagonal before/after: the calm Raw line on cream against the neon pack on purple. The arrow does the storytelling.',
      hook: hook5, hookCap: 'Deliberately calm: one raw puff, cream ground, no shouting. The contrast sets up the glow-up.',
      spec: [['DURATION', '0:20'], ['HOOK', 'One raw makhana, macro-lit on cream: “THIS IS A MAKHANA.” + “LV.1” tag. Calm before the noise.'],
        ['TYPE', '“THIS IS A MAKHANA.” (head, forest, no outline) · “LV.1 / LV.12 / LV.40 / LV.77 / LV.99” (pixel tags) · “+ SHADES” “+ ROAST” “+ FLAVOUR” (pixel) · “SLAP!” (Bungee) · “FIVE WAYS.” · “GLOW-UP COMPLETE.”'],
        ['TRANSITIONS', 'Sticker slap (shades) · heat-shimmer warp · seasoning rain · checker wipe · before/after split slide.'],
        ['CHARACTERS', 'None; the puff becomes the character when Makku’s shades land on it.'],
        ['SOUND / SFX', 'Chiptune level-up track, 100 → 125 BPM; a rising arpeggio note per upgrade, sizzle, seasoning shaker, level-up chime at LV.99.'],
        ['CTA', '“Which glow-up are you trying first?” End card pill: PICK YOUR GLOW-UP.']],
      frames };
  }

  function reel6() {
    const bg = grad([[0, '#3A1C8C'], [1, INK]], { radial: true, cy: 0.36, r: 0.75 });
    let cv = bg.def + rect(bg.url, W, H) + wave(0, 214, 360, 330, 40, C.yellow, 6, { env: (t) => 0.35 + 0.65 * Math.abs(Math.sin(t * 9)) });
    cv += `<circle cx="180" cy="214" r="132" fill="${C.purple}" opacity=".7" filter="url(#gp-blur12)"/><g filter="url(#gp-macro)">${GP.puff(180, 214, 118, { roast: true, seed: 21 })}</g>`;
    cv += `<path d="M150,100 L172,150 L154,186 L188,226 L170,264 L196,330" fill="none" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>` + crumbs(240, 70, 100, 90, 12, 8, '#F8E4B8') + crumbs(20, 270, 80, 90, 8, 3, '#F8E4B8');
    cv += speed(180, 214, 150, 330, 18, '#fff', 9, 0.02);
    cv += pill('CRUNCH LVL 99', 92, 46, 2, INK, C.yellow, { r: -4 });
    let segs = '';
    for (let i = 0; i < 10; i++) segs += `<rect x="326" y="${314 - i * 20}" width="18" height="14" fill="${i < 9 ? (i < 5 ? C.green : i < 8 ? C.yellow : C.red) : 'rgba(255,255,255,.2)'}"/>`;
    cv += `<g shape-rendering="crispEdges">${segs}</g>`;
    const cover6 = cover('06', ['THE CRUNCH', 'TEST'], C.yellow, cv, { dur: '0:15', label: 'Reel 6 cover: a giant macro-lit makhana cracking in front of a yellow sound-wave with a level meter, title THE CRUNCH TEST.' });

    let hk = rect(INK, W, H) + `<g filter="url(#gp-macro)">${GP.puff(180, 690, 170, { roast: true, seed: 22 })}</g>` + `<rect y="500" width="360" height="140" fill="${INK}" opacity=".25"/>`;
    hk += speaker(118, 150, 2) + hls(['TURN YOUR', 'SOUND ON.'], 180, 330, 58, { s: 60, c: C.yellow });
    hk += `<path d="M30,440 H168 l6,-14 l6,26 l6,-12 H330" fill="none" stroke="${C.green}" stroke-width="4" stroke-linejoin="round"/>`;
    const hook6 = hook(hk, 'Reel 6 first frame: black frame, a speaker icon, TURN YOUR SOUND ON, a nearly flat green sound line and a huge makhana rising from the bottom.', null);

    const halves = (cx, cy, r, gap) => {
      const l = GP.uid('ck'), rr = GP.uid('ck'), crack = 'L84,96 L98,126 L80,156 L100,186 L86,220 L94,320';
      const p = `<g filter="url(#gp-macro)">${GP.puff(cx, cy, r, { roast: true, seed: 23, outline: 3 })}</g>`;
      return `<defs><clipPath id="${l}"><path d="M0,0 H90 ${crack} H0Z"/></clipPath><clipPath id="${rr}"><path d="M180,0 H90 ${crack} H180Z"/></clipPath></defs><g clip-path="url(#${l})"><g transform="translate(${-gap} 4) rotate(-8 90 150)">${p}</g></g><g clip-path="url(#${rr})"><g transform="translate(${gap} -2) rotate(7 90 150)">${p}</g></g>`;
    };
    const frames = [
      [thumb(rect(INK) + speaker(52, 82, 1.1) + hl('SOUND ON.', 90, 198, { s: 38, c: C.yellow }) + `<path d="M14,236 H84 l4,-10 l4,18 l4,-8 H166" fill="none" stroke="${C.green}" stroke-width="3"/>`, 'Speaker icon and SOUND ON. with a flat sound line.'), '0:00–0:02', 'Black. Speaker icon, flat line. Room tone only.'],
      [thumb(rect('#24104F') + `<circle cx="90" cy="150" r="74" fill="${C.yellow}" opacity=".25" filter="url(#gp-blur12)"/><g filter="url(#gp-macro)">${GP.puff(90, 150, 64, { roast: true, seed: 24 })}</g>` + GP.arrow(30, 96, 60, 66, C.cream, { w: 3, bend: -0.25, head: 9 }) + GP.arrow(150, 204, 120, 234, C.cream, { w: 3, bend: -0.25, head: 9 }) + pix('LISTEN...', 90, 246, 1.8, C.cream, { a: 'middle' }), 'A macro makhana slowly rotating under rim light, LISTEN...'), '0:02–0:04', 'Macro turntable: the puff rotates under a rim light. Rack focus.'],
      [thumb(rect(INK) + wave(0, 160, 180, 220, 24, C.yellow, 4, { env: (t) => 0.2 + 0.8 * Math.exp(-((t - 0.5) ** 2) / 0.03) }) + halves(90, 160, 58, 16) + crumbs(110, 70, 60, 60, 8, 5, '#F8E4B8') + crumbs(10, 200, 50, 50, 5, 2, '#F8E4B8') + shout('CRUNCH!', 90, 72, 26, C.yellow, { tl: 150 }), 'The puff cracks in two halves, crumbs fly, the waveform spikes: CRUNCH!'), '0:04–0:06', 'The bite: puff splits, crumbs fly, waveform spikes. 2-frame white flash.'],
      [thumb(rect(INK) + hl('FIVE CRUNCHES.', 90, 62, { s: 26, c: C.yellow }) + GP.F.map((fl, i) => GP.puff(26, 92 + i * 36, 13, { outline: 2, roast: true, dust: fl.dust, seed: 40 + i }) + wave(48, 92 + i * 36, 118, 26, 16, fl.id === 'mint' ? C.lime : fl.bg, 50 + i, { env: () => 0.25 + i * 0.18 })).join(''), 'Five seasoned puffs in a column, each with a louder sound-wave.'), '0:06–0:09', 'Five-flavour montage, one crunch per beat. Each wave louder than the last.'],
      [thumb(rect(INK) + `<path d="M30,196 A60,60 0 0 1 70,140" fill="none" stroke="${C.green}" stroke-width="14"/><path d="M72,139 A60,60 0 0 1 120,144" fill="none" stroke="${C.yellow}" stroke-width="14"/><path d="M122,145 A60,60 0 0 1 150,196" fill="none" stroke="${C.red}" stroke-width="14"/><path d="M90,196 L140,160" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="90" cy="196" r="8" fill="#fff"/>` + crumbs(14, 60, 152, 60, 12, 11, '#F8E4B8') + shout('MAX!', 90, 112, 30, C.red) + pix('CRUNCH-O-METER', 90, 214, 1.3, C.cream, { a: 'middle' }), 'A crunch-o-meter gauge with its needle in the red: MAX!'), '0:09–0:12', 'Slow-mo shatter; gauge needle slams into the red: MAX!'],
      [thumb(endThumb(C.yellow, 'RATE THE CRUNCH 1-10'), 'End card, RATE THE CRUNCH 1-10.'), '0:12–0:15', 'End card: pill “RATE THE CRUNCH 1-10”.'],
    ];
    return { n: 6, title: 'The crunch test', lede: 'An ASMR reel built on the one thing makhana does better than anything: the sound. No music for the first six seconds, just the crunch, then a beat made from crunch samples.',
      cover: cover6, coverCap: 'A macro-lit puff mid-crack with a sound-wave behind it and a meter at nine of ten. The only cover on near-black, built for sound.',
      hook: hook6, hookCap: 'Asks for sound straight away. The puff rising from below tells you what you are about to hear.',
      spec: [['DURATION', '0:15 · sound-on'], ['HOOK', '“TURN YOUR SOUND ON.” with a speaker icon and a flat waveform; the puff rises from below.'],
        ['TYPE', '“SOUND ON.” (head) · “LISTEN...” (pixel) · “CRUNCH!” “MAX!” (Bungee) · “FIVE CRUNCHES.” · “CRUNCH-O-METER”, “CRUNCH LVL 99” (pixel)'],
        ['TRANSITIONS', 'Rack focus, slow-motion, crunch-meter spikes drive the cuts, 2-frame white flash on the bite.'],
        ['CHARACTERS', 'None; product macro only.'],
        ['SOUND / SFX', 'Close-mic ASMR crunches, no music until 0:06, then a minimal 100 BPM beat built from the crunch samples. Bass hit when the needle maxes.'],
        ['CTA', '“Rate the crunch 1–10.” End card pill: RATE THE CRUNCH 1-10.']],
      frames };
  }

  function reel7() {
    let cv = rect(C.purple, W, H) + rect('url(#gp-grid)', W, 400) + `<rect width="${W}" height="400" fill="#fff" opacity=".04"/>`;
    cv += pix('P1 MAKKU', 24, 96, 2, C.green) + [0, 1, 2].map((i) => GP.icon('heart', 136 + i * 22, 94, 2, { '#': C.pink })).join('') + GP.icon('coin', 268, 94, 2, { '#': C.gold }) + pix('X05', 290, 96, 2, C.yellow);
    cv += `<rect x="40" y="128" width="280" height="34" fill="${INK}" stroke="${C.green}" stroke-width="3"/>` + pix('NEW PLAYER JOINED', 180, 139, 2, C.green, { a: 'middle' });
    cv += GP.scatter(20, 170, 320, 160, 9, 7, (x, y, rnd, i) => GP.icon(i % 3 ? 'star' : 'coin', x, y, 2.2, { '#': i % 3 ? C.yellow : C.gold }));
    cv += GP.icon('crown', 156, 178, 5.4, { '#': C.gold, w: C.pink });
    cv += put(GP.mascot('makku', { expr: 'hype' }), 86, 166, 0.78);
    let bricks = '';
    for (let i = 0; i < 9; i++) bricks += `<rect x="${i * 40}" y="356" width="40" height="32" fill="${i % 2 ? '#C26A1E' : '#D9802B'}" stroke="${INK}" stroke-width="3"/><path d="M${i * 40},372h40M${i * 40 + 20},356v16" stroke="${INK}" stroke-width="2" opacity=".5"/>`;
    cv += bricks + rect('url(#gp-scan)', W, 396);
    const cover7 = cover('07', ['MAKHANA HAS ENTERED', 'THE SNACK GAME'], C.green, cv, { dur: '0:15', label: 'Reel 7 cover: a retro game screen, NEW PLAYER JOINED banner, Makku with a pixel crown on brick blocks, title MAKHANA HAS ENTERED THE SNACK GAME.' });

    let hk = rect('#07050A', W, H) + rect('url(#gp-scan)', W, H);
    hk += ['> LOADING SNACK GAME...', '> SERVER: GULLY-01', '> STATUS: TOO QUIET'].map((l, i) => T(l, 26, 130 + i * 26, { f: 'pixel', s: 14, c: i === 2 ? C.pink : C.green, wt: 400 })).join('');
    hk += pix('NEW PLAYER', 26, 236, 3.4, '#fff') + pix('JOINED:', 26, 268, 3.4, '#fff');
    hk += pix('MAKHANA', 26, 330, 6, C.yellow, { sh: C.orange, shd: 5 }) + rect(C.green, 24, 34, 28, 404);
    const hook7 = hook(hk, 'Reel 7 first frame: a black terminal screen with green pixel log lines and NEW PLAYER JOINED: MAKHANA in large yellow pixels.', null);

    const frames = [
      [thumb(rect('#07050A') + rect('url(#gp-scan)') + T('> SERVER: GULLY-01', 14, 74, { f: 'pixel', s: 9, c: C.green, wt: 400 }) + T('> STATUS: TOO QUIET', 14, 90, { f: 'pixel', s: 9, c: C.pink, wt: 400 }) + pix('NEW PLAYER', 14, 120, 2, '#fff') + pix('JOINED:', 14, 140, 2, '#fff') + pix('MAKHANA', 90, 180, 3.6, C.yellow, { a: 'middle', sh: C.orange, shd: 3 }) + rect(C.green, 12, 18, 14, 228), 'Terminal screen: NEW PLAYER JOINED: MAKHANA.'), '0:00–0:02', 'Terminal types itself out; cursor blinks on the beat.'],
      [thumb(rect(INK) + slices(180, [[66, 12, -12], [110, 6, 10], [176, 16, -6], [226, 8, 14]], [C.pink, CYAN, C.lime, C.pink]) + glitchT('MAKHANA HAS', 90, 114, 28) + glitchT('ENTERED THE', 90, 145, 28) + glitchT('SNACK GAME.', 90, 176, 28, C.yellow) + rect('url(#gp-scan)'), 'Glitch title: MAKHANA HAS ENTERED THE SNACK GAME.'), '0:02–0:04', 'Glitch RGB wipe into the title. Bass hit.'],
      [thumb(rect('#0F3B26') + `<path d="M12,118h18M120,262h24M60,250h16M140,104h20" stroke="#2FCB5F" stroke-width="3" shape-rendering="crispEdges"/>` + pixDisc(56, 176, 46, 6, '#1FA34A', 0.45) + pixDisc(138, 222, 34, 6, '#1FA34A', 0.45) + pixDisc(128, 140, 24, 6, '#2FCB5F', 0.45) + GP.icon('lotus', 108, 196, 3, { '#': C.pink }) + GP.icon('pin', 46, 132, 3.4, { '#': C.orange }) + pix('SPAWN POINT:', 90, 54, 1.6, C.green, { a: 'middle' }) + pix('THE POND', 90, 74, 2.2, C.yellow, { a: 'middle', sh: INK, shd: 2 }), 'Pixel-art pond with lily pads and a pin: SPAWN POINT: THE POND.'), '0:04–0:07', 'Pixel dissolve to a pixel-art pond; the pin drops with a coin SFX.'],
      [thumb(rect(C.purple) + rect('url(#gp-grid)') + pix('SELECT PLAYER', 90, 54, 1.6, '#fff', { a: 'middle' }) + [['makku', 40, 120], ['tadka', 90, 120], ['chillu', 140, 120], ['dhamaka', 65, 176], ['jugaad', 115, 176]].map(([id, x, y]) => GP.mascotBadge(id, x, y, 22, { sw: 3, dy: 124 })).join('') + `<path d="M12,94 v-8 h8 M68,94 v-8 h-8 M12,146 v8 h8 M68,146 v8 h-8" fill="none" stroke="${C.yellow}" stroke-width="3"/>` + pix('MAKKU', 90, 222, 2, C.yellow, { a: 'middle' }) + pix('THE OG', 90, 240, 1.4, '#fff', { a: 'middle' }), 'Select-player grid with five badges, cursor on Makku.'), '0:07–0:10', 'Select screen; cursor hops across five players and locks on Makku.'],
      [thumb(rect('#24104F') + rays(90, 160, 16, C.yellow, 0.2) + miniPack(FL.classic, 39, 90, 0.32) + [[20, 110], [146, 100], [24, 214], [150, 200]].map(([x, y]) => GP.icon('coin', x, y, 2.2, { '#': C.gold })).join('') + pix('+100 CRUNCH', 90, 60, 1.6, C.yellow, { a: 'middle', sh: INK }) + pix('POWER-UP!', 90, 246, 2, C.green, { a: 'middle' }), 'The pack floats as a power-up with coins: +100 CRUNCH, POWER-UP!'), '0:10–0:13', 'Pack drops in as a power-up; coins burst; +100 floats up.'],
      [thumb(endThumb(C.green, 'GAME ON. FOLLOW US'), 'End card, GAME ON.'), '0:13–0:15', 'End card: pill “GAME ON. FOLLOW US”.'],
    ];
    return { n: 7, title: 'Makhana has entered the snack game', lede: 'An old seed, launched like a new game. Retro arcade language (terminal, spawn point, player select, power-up) makes phool makhana, straight from the pond, feel like the newest drop, not a heritage product.',
      cover: cover7, coverCap: 'A full game screen with HUD, banner, crown and brick blocks. It is also the most pixel-art cover in the series.',
      hook: hook7, hookCap: 'A terminal log is a slow, readable hook. The big yellow MAKHANA is the payoff for reading it.',
      spec: [['DURATION', '0:15'], ['HOOK', 'Black terminal: “> LOADING SNACK GAME...” “> STATUS: TOO QUIET” → “NEW PLAYER JOINED: MAKHANA”.'],
        ['TYPE', 'Silkscreen / pixel throughout: log lines, “SPAWN POINT: THE POND”, “SELECT PLAYER”, “MAKKU / THE OG”, “+100 CRUNCH”, “POWER-UP!” · title in head with RGB split: “MAKHANA HAS ENTERED THE SNACK GAME.”'],
        ['TRANSITIONS', 'Typing reveal · glitch RGB wipe · pixel dissolve · cursor hops · power-up flash.'],
        ['CHARACTERS', 'Five badges on the select screen; Makku is the selected player and stars on the cover.'],
        ['SOUND / SFX', '8-bit boot blips into a 140 BPM chiptune + dhol hybrid; coin and select SFX; power-up chime. All original.'],
        ['CTA', '“Follow to join the game.” End card pill: GAME ON. FOLLOW US.']],
      frames };
  }

  function reel8() {
    const rnd = GP.rng(8);
    let hole = '';
    for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, rr = (i % 2 ? 0.74 : 1) * (100 + rnd() * 30); hole += (i ? 'L' : 'M') + r1(180 + Math.cos(a) * rr * 1.05) + ',' + r1(220 + Math.sin(a) * rr * 1.2); }
    hole += 'Z';
    const pid = GP.uid('pp');
    let cv = rect(C.orange, W, H) + GP.burst(180, 230, 230, 18, C.yellow, { seed: 4, inner: 0.7 }) + ht(0, 0, W, 400, 'rl-ht-red', 'rad', 0.45);
    cv += `<defs><clipPath id="${pid}"><path d="M0,0H360V396H0Z ${hole}" clip-rule="evenodd"/></clipPath></defs><g clip-path="url(#${pid})">${rect('#BDB7AE', W, 396)}${Array.from({ length: 14 }, (_, i) => T('SAME OLD SNACK  SAME OLD SNACK  SAME OLD', i % 2 ? -30 : 0, 22 + i * 28, { f: 'body', s: 15, wt: 800, c: '#A39D96' })).join('')}</g>`;
    cv += `<path d="${hole}" fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round"/><path d="${hole}" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
    cv += put(GP.mascot('tadka', { expr: 'rage', arms: ['up', 'up'] }), 70, 92, 0.92);
    [[52, 70, -20], [300, 60, 24], [34, 260, 12], [322, 300, -16], [270, 360, 30]].forEach(([x, y, r]) => (cv += `<path d="M${x},${y} l22,-6 l8,18 l-20,10Z" fill="#BDB7AE" stroke="${INK}" stroke-width="2.5" transform="rotate(${r} ${x} ${y})"/>`));
    const strike = `<path d="M16,438 L148,430" stroke="${C.orange}" stroke-width="8" stroke-linecap="round" filter="url(#gp-rough)"/>`;
    const cover8 = cover('08', ['BORING SNACK ERA', 'IS OVER.'], C.orange, cv, { dur: '0:15', top: strike, label: 'Reel 8 cover: Tadka smashes through a grey poster printed with SAME OLD SNACK into an orange burst, title BORING SNACK ERA IS OVER with BORING struck out.' });

    let hk = rect('#D6D1CB', W, H) + hls(['SAME SNACK.', 'SAME TASTE.', 'SAME YAWN.'], 180, 190, 58, { s: 56, c: '#77716A', sc: false });
    hk += `<path d="M64,400 Q180,520 296,400Z" fill="#A39D96" stroke="#8E8880" stroke-width="3"/>` + GP.scatter(92, 372, 176, 28, 12, 4, (x, y, r) => `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(14 + r() * 8)}" ry="${r1(7 + r() * 4)}" fill="#C9C4BD" stroke="#9A948C" stroke-width="2" transform="rotate(${r1(r() * 60 - 30)} ${r1(x)} ${r1(y)})"/>`) + `<ellipse cx="180" cy="400" rx="116" ry="20" fill="none" stroke="#8E8880" stroke-width="3"/>`;
    hk += pix('Z Z Z', 232, 336, 2.4, '#8E8880');
    hk += `<path d="M0,388 L26,404 L14,420 L42,436 L30,452 L54,470" fill="none" stroke="${C.orange}" stroke-width="5" stroke-linejoin="round" filter="url(#gp-glow)"/>`;
    const hook8 = hook(hk, 'Reel 8 first frame: an all-grey frame with a dull bowl of generic chips and the lines SAME SNACK, SAME TASTE, SAME YAWN, with a small orange crack glowing at the right edge.', null, INK);

    const crack = `<path d="M90,150 L60,110 L66,80 L40,50 M90,150 L130,120 L150,70 M90,150 L140,180 L172,176 M90,150 L80,200 L100,240 L92,280 M90,150 L40,180 L12,176" fill="none" stroke="${C.orange}" stroke-width="7" filter="url(#gp-glow)"/><path d="M90,150 L60,110 L66,80 L40,50 M90,150 L130,120 L150,70 M90,150 L140,180 L172,176 M90,150 L80,200 L100,240 L92,280 M90,150 L40,180 L12,176" fill="none" stroke="${INK}" stroke-width="2"/>`;
    const frames = [
      [thumb(rect('#D6D1CB') + hls(['SAME SNACK.', 'SAME YAWN.'], 90, 96, 32, { s: 32, c: '#77716A', sc: false }) + `<path d="M30,200 Q90,262 150,200Z" fill="#A39D96" stroke="#8E8880" stroke-width="2"/><ellipse cx="90" cy="200" rx="60" ry="10" fill="#C9C4BD" stroke="#8E8880" stroke-width="2"/>` + pix('Z Z Z', 130, 160, 1.6, '#8E8880'), 'All-grey frame: SAME SNACK. SAME YAWN. over a dull bowl.'), '0:00–0:02', 'Desaturated, locked-off, a bored muzak loop. Nothing moves.'],
      [thumb(rect('#D6D1CB') + crack + pix('...WAIT.', 90, 236, 2, '#6F6962', { a: 'middle' }), 'The grey screen cracks and orange light leaks through: ...WAIT.'), '0:02–0:03', 'Glass-crack SFX. Orange light leaks through the cracks.'],
      [thumb(rect(C.orange) + GP.burst(90, 160, 110, 16, C.yellow, { seed: 6, inner: 0.7 }) + put(GP.mascot('tadka', { expr: 'rage', arms: ['up', 'up'] }), 18, 96, 0.6) + [[16, 70, -20], [150, 80, 20], [20, 230, 10], [148, 220, -24]].map(([x, y, r]) => `<path d="M${x},${y} l16,-4 l6,12 l-14,8Z" fill="#BDB7AE" stroke="${INK}" stroke-width="2" transform="rotate(${r} ${x} ${y})"/>`).join('') + shout('POP!', 132, 74, 22, '#fff', { r: 10 }) + hls(['BORING?', 'DELETED.'], 90, 236, 22, { s: 24, c: '#fff' }), 'Tadka smashes through into full colour: BORING? DELETED.'), '0:03–0:05', 'Tadka smashes through: POP! burst cut, grey to full colour.'],
      [thumb(GP.F.map((fl, i) => `<path d="M${i * 44 - 30},0 h44 l40,320 h-44Z" fill="${fl.bg}"/>`).join('') + hls(['ERA:', 'OVER.'], 90, 132, 56, { s: 64, c: '#fff', ex: 4 }), 'Five slanted flavour-colour stripes behind ERA: OVER.'), '0:05–0:09', 'Five colour strobes, one per beat, with ERA: OVER. punching in.'],
      [thumb(rect(C.cream) + ht(0, 0, 180, 320, 'gp-ht-ink', 'rad', 0.18) + [[16, 60, -8], [80, 92, 6], [10, 136, 4], [88, 176, -6], [30, 214, -3]].map(([x, y, r], i) => GP.sticker(x, y, 80, 30, hl(GP.F[i].name.toUpperCase(), x + 40, y + 21, { max: 70, s: 18, c: GP.F[i].hi, sw: 3 }), { fill: GP.F[i].bg, rad: 8, border: 4, r })).join('') + pill('NEW ERA', 136, 50, 1.6, C.yellow, INK, { r: 8 }), 'Five flavour-name stickers slap onto the frame: NEW ERA.'), '0:09–0:12', 'Five flavour stickers slap on, one per beat.'],
      [thumb(endThumb(C.orange, 'NEW ERA. NEW SNACK'), 'End card, NEW ERA. NEW SNACK.'), '0:12–0:15', 'End card: pill “NEW ERA. NEW SNACK”.'],
    ];
    return { n: 8, title: 'Your boring snack era is over', lede: 'A grey-to-colour smash. We never name or mock another product: the “boring” world is a generic grey bowl, and the joke is on the era, not on anyone.',
      cover: cover8, coverCap: 'Tadka bursts through a grey poster printed with SAME OLD SNACK. Struck-through BORING carries the spray-paint attitude into the title band.',
      hook: hook8, hookCap: 'An all-grey first frame stands out in a colourful feed. The orange crack on the right edge hints at what is coming.',
      spec: [['DURATION', '0:15'], ['HOOK', 'All-grey: “SAME SNACK. SAME TASTE. SAME YAWN.” A glowing orange crack at the edge.'],
        ['TYPE', 'Grey head (no outline) for the boring part · “...WAIT.” (pixel) · “POP!” (Bungee) · “BORING? DELETED.” · “ERA: OVER.” (head + extrude) · flavour-name stickers · “NEW ERA” (pixel)'],
        ['TRANSITIONS', 'Screen crack · smash-through POP! burst cut from grey to full colour · five colour strobes on the beat · sticker slaps.'],
        ['CHARACTERS', 'Tadka (rage, arms up) breaks through the screen.'],
        ['SOUND / SFX', 'Bored elevator-style muzak (original) → glass crack → record stop → 150 BPM phonk-meets-dhol drop. A stinger per sticker slap.'],
        ['CTA', '“Tag a friend still in their boring era.” End card pill: NEW ERA. NEW SNACK.']],
      frames };
  }

  const tcs = (n) => `0:${String(n).padStart(2, '0')}`;
  function reel9() {
    let cv = GP.F.map((fl, i) => rect(fl.bg, 72, 400, i * 72)).join('') + ht(0, 0, W, 400, 'gp-ht-white-lg', 't', 0.3);
    const ang = [-24, -12, 0, 12, 24], tagW = ['OG', 'REBEL', 'CHILL', 'HYPE', 'FIXER'];
    GP.F.forEach((fl, i) => (cv += GP.mascotBadge(fl.mascot, 36 + i * 72, 92, 28, { bg: fl.bg2 === C.cream ? '#fff' : fl.bg2, dy: 124, sw: 3.5 })));
    [0, 4, 1, 3, 2].forEach((i) => (cv += `<g transform="translate(180 540) rotate(${ang[i] * 0.92}) translate(-83 -350) scale(.52)">${miniPack(GP.F[i], 0, 0, 1, 0, { m: true })}</g>`));
    ang.forEach((a, i) => { const rad = (a * 0.92 * Math.PI) / 180; cv += pill(tagW[i], r1(180 + Math.sin(rad) * 372), r1(540 - Math.cos(rad) * 372 - 28), 1.8, GP.F[i].id === 'classic' ? C.yellow : GP.F[i].hi, INK, { r: r1(a * 0.92) }); });
    const cover9 = cover('09', ['FIVE FLAVOURS.', 'FIVE PERSONALITIES.'], C.pink, cv, { dur: '0:20', label: 'Reel 9 cover: five vertical flavour-colour stripes with all five packs fanned like playing cards, each tagged OG, REBEL, CHILL, HYPE, FIXER, title FIVE FLAVOURS. FIVE PERSONALITIES.' });

    let hk = rect(INK, W, H) + rays(180, 300, 20, '#fff', 0.05);
    [4, 3, 2, 1].forEach((i) => (hk += T('5', 180 + i * 8, 384 + i * 8, { f: 'sign', s: 300, c: GP.F[i].bg, a: 'middle' })));
    hk += T('5', 180, 384, { f: 'sign', s: 300, c: C.yellow, a: 'middle', sc: INK, sw: 6 });
    hk += hl('FIVE FLAVOURS.', 180, 140, { s: 50 }) + hl('FIVE PERSONALITIES.', 180, 460, { max: 256, s: 46 }) + hl('ZERO BORING.', 180, 504, { s: 38, c: C.pink });
    const hook9 = hook(hk, 'Reel 9 first frame: a giant 5 in Bungee stacked in the five flavour colours, FIVE FLAVOURS, FIVE PERSONALITIES, ZERO BORING.', null);

    const role = ['THE OG.', 'THE REBEL.', 'THE GAMER.', 'THE HYPE.', 'THE FIXER.'], ex = ['cool', 'smug', 'chill', 'cheesy', 'deal'];
    const flav = (fl, i) => thumb(rect(fl.bg) + streaks(0, 120, 180, 190, 9, fl.bg2, i + 3, 0.55) + miniPack(fl, 86, 112, 0.3, 6) + put(GP.mascot(fl.mascot, { expr: ex[i] }), -20, 148, 0.52) + pill('NO.' + fl.no, 34, 46, 1.5, fl.id === 'classic' ? C.yellow : fl.hi, INK) + T(fl.name.toUpperCase(), 64, 59, { f: 'pixel', s: 8, c: fl.id === 'cheese' || fl.id === 'mint' ? '#fff' : INK }) + hl(role[i], 90, 100, { max: 160, s: 40, c: fl.id === 'classic' ? '#fff' : fl.hi, ex: 3 }), `${fl.name} beat: pack, ${GP.M[fl.mascot].name} and ${role[i]}`);
    const frames = [
      [thumb(rect(INK) + [0, 4, 1, 3, 2].map((i) => `<g transform="translate(90 300) rotate(${ang[i]}) translate(-38 -170) scale(.24)">${miniPack(GP.F[i], 0, 0, 1)}</g>`).join('') + hl('5 FLAVOURS.', 90, 74, { s: 34, c: C.yellow }), 'Five packs fanned out like cards on black: 5 FLAVOURS.'), '0:00–0:02', 'Packs deal out like a card fan, one per kick.'],
      ...GP.F.map((fl, i) => [flav(fl, i), `${tcs(2 + i * 3)}–${tcs(5 + i * 3)}`, ['Whip-pan in on yellow; Makku tips his shades.', 'Colour-smear whip to orange; Tadka smirks, flame flicker.', 'Smear to neon green; Chillu nods off, controller click.', 'Smear to purple; Dhamaka cheers, confetti.', 'Smear to bottle green; Jugaad points, mint sprig twirl.'][i]]),
      [thumb(endThumb(C.pink, "WHICH ONE'S YOU? 1-5"), 'End card, WHICH ONE’S YOU?'), '0:17–0:20', 'End card: pill “WHICH ONE’S YOU? 1-5”.'],
    ];
    return { n: 9, title: 'Five flavours. Five personalities.', lede: 'The range reel, led by the product. Reel 2 is about characters; this one is about packs: three seconds per flavour, each with a one-word personality and its character peeking in from the edge.',
      cover: cover9, coverCap: 'All five packs fanned like a winning hand over five flavour stripes, each with a one-word personality tag. The busiest cover, on purpose.',
      hook: hook9, hookCap: 'One giant number in five layers. It reads in a quarter of a second in the feed.',
      spec: [['DURATION', '0:20'], ['HOOK', 'Giant stacked “5” in the five flavour colours: “FIVE FLAVOURS.” / “FIVE PERSONALITIES.” / “ZERO BORING.”'],
        ['TYPE', 'Pixel pill “NO.01”–“NO.05” + flavour name (Silkscreen) · head + extrude: “THE OG.” “THE REBEL.” “THE GAMER.” “THE HYPE.” “THE FIXER.”'],
        ['TRANSITIONS', 'Card-deal fan · colour-smear whip pans every two beats · a quarter pack spin on each landing.'],
        ['CHARACTERS', 'Each character peeks in from the bottom-left, cropped at the frame edge, next to its pack.'],
        ['SOUND / SFX', '120 BPM; a five-note motif, each flavour gets its own lead (tabla, electric guitar, synth pad, brass stab, reed lead). Whoosh on each smear.'],
        ['CTA', '“Which one’s you? 1–5.” End card pill: WHICH ONE’S YOU? 1-5.']],
      frames };
  }

  function reel10() {
    let cv = rect(RAWC, 180, 400) + rect(INK, 180, 400, 180);
    let tri = '';
    for (let y = 20; y < 390; y += 16) tri += `M6,${y} l8,8 l-8,8`;
    cv += `<path d="${tri}" fill="none" stroke="${C.forest}" stroke-width="1.5"/>` + folkFish(42, 156, 0.95, -12) + folkFish(30, 352, 0.62, 8) + folkLotus(46, 300, 0.62);
    cv += T('गली पॉप', 92, 96, { f: 'desi', s: 36, c: C.forest, a: 'middle' }) + GP.makhanaLeaf(130, 214, 34, C.forest);
    cv += rect('url(#gp-scan)', 180, 400, 180) + GP.spray(292, 170, 56, C.pink, { op: 0.8 }) + T('gen z', 272, 96, { f: 'tag', s: 50, c: C.lime, a: 'middle', sc: INK, sw: 5, r: -8 }) + GP.drips(236, 104, 70, C.lime, 5, { len: 20, dw: 3, n: 3 });
    cv += GP.icon('controller', 284, 312, 4, { o: C.violet, w: '#fff', a: C.pink }) + GP.icon('star', 318, 230, 3.4, { '#': C.yellow }) + GP.icon('heart', 196, 150, 2.6, { '#': C.pink }) + GP.icon('note', 312, 136, 2.6, { '#': C.lime }) + GP.icon('sparkle', 210, 358, 3, { '#': C.lime }) + wave(196, 210, 64, 26, 8, C.green, 4);
    cv += `<path d="M180,0 l-8,24 l16,24 l-16,24 l16,24 l-16,24 l16,24 l-16,24 l16,24 l-16,24 l16,24 l-16,24 l16,24 l-16,24 l16,24 l-8,24" fill="none" stroke="${C.lime}" stroke-width="4"/>`;
    cv += put(GP.mascot('jugaad', { expr: 'deal' }), 82, 168, 0.82);
    const cover10 = cover('10', ['MAKHANA', 'MEETS GEN Z'], C.lime, cv, { dur: '0:25', fc: C.cream, label: 'Reel 10 cover: split frame, hand-painted folk-art fish and गली पॉप on cream at left, neon graffiti and pixel icons on black at right, Jugaad standing on the seam, title MAKHANA MEETS GEN Z.' });

    let hk = rect(C.yellow, W, H) + ht(0, 0, W, H, 'gp-ht-ink-lg', 'rad', 0.16);
    hk += folkFish(232, 104, 0.85, -10, INK, C.cream) + hl('MAKHANA', 166, 196, { max: 268, s: 92, c: '#fff', ex: 5 });
    hk += shout('+', 180, 262, 60, C.orange);
    hk += hl('GEN Z', 140, 352, { s: 92, c: '#fff', ex: 5 }) + GP.icon('controller', 262, 300, 4.4, { o: INK, w: '#fff', a: C.pink });
    hk += GP.burst(180, 440, 78, 14, C.pink, { sc: INK, sw: 4, seed: 7 }) + shout('= ?', 180, 462, 54, '#fff', { tl: 110 });
    const hook10 = hook(hk, 'Reel 10 first frame: an equation on yellow, MAKHANA plus GEN Z equals question mark, with a hand-painted folk-art fish and a pixel controller.', null, INK);

    const frames = [
      [thumb(rect(C.yellow) + hl('MAKHANA', 90, 96, { max: 150, s: 44, c: '#fff', ex: 3 }) + shout('+', 90, 130, 30, C.orange) + hl('GEN Z', 90, 176, { s: 44, c: '#fff', ex: 3 }) + GP.burst(90, 222, 32, 12, C.pink, { sc: INK, sw: 2.5 }) + shout('= ?', 90, 232, 24, '#fff', { tl: 52 }), 'Equation: MAKHANA + GEN Z = ?'), '0:00–0:02', 'Equation builds term by term on three kicks.'],
      [thumb(rect(RAWC, 90) + rect(INK, 90, 320, 90) + folkFish(18, 166, 0.8, -8) + dissolve(90, 70, 40, 200, 10, RAWC, 6, 'l', { k: 1.4, off: 0.35 }) + GP.icon('fish', 112, 148, 5, { '#': C.lime, w: INK }) + pix('FOLK ART', 45, 60, 1.3, C.forest, { a: 'middle' }) + pix('PIXEL', 135, 60, 1.3, C.lime, { a: 'middle' }) + GP.arrow(50, 236, 130, 236, C.pink, { w: 3, bend: 0.1, head: 9 }), 'A hand-painted folk-art fish dissolves into a pixel fish: FOLK ART to PIXEL.'), '0:02–0:05', 'Pixel dissolve: the hand-painted folk-art fish rebuilds itself as an 8-bit fish.'],
      [thumb(rect('#8E8A85') + `<rect x="12" y="52" width="156" height="78" rx="4" fill="${C.yellow}" stroke="${INK}" stroke-width="3"/>` + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M${14 + i * 19},52 l9.5,10 l9.5,-10Z" fill="${[C.green, C.pink, C.purple, C.orange][i % 4]}"/>`).join('') + T('गली पॉप', 90, 112, { f: 'desi', s: 34, c: C.red, a: 'middle' }) + `<path d="${Array.from({ length: 9 }, (_, i) => `M0,${170 + i * 16}H180`).join('')}" stroke="#77736E" stroke-width="1.5"/>` + T('Gully Pop', 90, 222, { f: 'tag', s: 40, c: C.pink, a: 'middle', sc: INK, sw: 5, r: -6 }) + GP.arrow(150, 136, 150, 170, '#fff', { w: 3, bend: 0.2, head: 8 }), 'A shop signboard reading गली पॉप above the same name as a pink graffiti tag on a wall.'), '0:05–0:08', 'Tilt down from a shop signboard to the same name as a fresh tag.'],
      [thumb(rect(C.forest) + hl('PHOOL MAKHANA', 90, 66, { s: 24, c: RAWC }) + GP.puff(42, 162, 28, { outline: 2.5, seed: 33 }) + GP.arrow(70, 160, 100, 160, C.lime, { w: 3, bend: 0, head: 8 }) + miniPack(FL.mint, 102, 96, 0.22, 5) + hl('PHOOL ATTITUDE.', 90, 248, { s: 26, c: C.lime }), 'A raw makhana turns into a Mint Masala pack: PHOOL MAKHANA to PHOOL ATTITUDE.'), '0:08–0:12', 'Match cut: raw makhana to pack. The tagline lands on the beat.'],
      [thumb(rect(C.purple) + `<path d="M0,0 H180 V36 ${Array.from({ length: 9 }, (_, i) => `L${180 - i * 20 - 10},48 L${180 - i * 20 - 20},36`).join(' ')} Z" fill="${C.orange}"/>` + [0, 2, 4, 6, 8].map((i) => `<rect x="${i * 20}" y="0" width="20" height="36" fill="${C.cream}"/>`).join('') + put(GP.mascot('chillu', { expr: 'gg' }), -8, 112, 0.46) + put(GP.mascot('jugaad', { expr: 'deal' }), 76, 106, 0.46) + rect('#8A5426', 180, 34, 0, 252) + `<rect x="80" y="236" width="14" height="18" fill="#E9C88C" stroke="${INK}" stroke-width="2"/>` + wave(10, 292, 160, 22, 20, C.lime, 9) + hls(['DESI ROOTS.', 'NEW BEATS.'], 90, 80, 24, { s: 24, c: C.yellow }), 'Chillu and Jugaad dance at a chai stall under a striped awning: DESI ROOTS. NEW BEATS.'), '0:12–0:16', 'Chai-stall dance break: Chillu and Jugaad trade moves on the beat.'],
      [thumb(rect(C.pink) + rays(90, 150, 18, '#fff', 0.25) + GP.burst(90, 150, 82, 14, C.yellow, { sc: INK, sw: 3 }) + shout('=', 90, 76, 34, '#fff') + GP.logoAt('primary', 18, 104, 144) + pix('PHOOL ATTITUDE', 90, 232, 1.6, INK, { a: 'middle' }), 'The answer: = GULLY POP logo in a burst.'), '0:16–0:20', 'The answer: logo slams in with a POP! burst.'],
      [thumb(endThumb(C.lime, 'SHOW US YOUR GULLY'), 'End card, SHOW US YOUR GULLY.'), '0:20–0:25', 'End card: पॉप करो! and pill “SHOW US YOUR GULLY”.'],
    ];
    return { n: 10, title: 'What happens when makhana meets Gen Z?', lede: 'The brand idea in one reel: old-school desi visual culture (hand-painted folk art, shop signs, phool makhana, chai stalls) remixed by internet culture (pixels, tags, beats). Each beat is a before → after pair, and the answer is the logo.',
      cover: cover10, coverCap: 'Half folk art, half neon. Jugaad stands on the seam because he is the one who fixes the two together.',
      hook: hook10, hookCap: 'An unfinished equation. People stay to see what it equals.',
      spec: [['DURATION', '0:25'], ['HOOK', '“MAKHANA + GEN Z = ?” builds term by term on yellow.'],
        ['TYPE', 'Head: “MAKHANA” “GEN Z” “PHOOL MAKHANA” “PHOOL ATTITUDE.” “DESI ROOTS. NEW BEATS.” · Bungee: “+” “= ?” · pixel: “FOLK ART” “PIXEL” · Yatra One: “गली पॉप”, end “पॉप करो!” · Sedgwick tag: “Gully Pop”'],
        ['TRANSITIONS', 'Pixel dissolve (folk art → pixel) · tilt-down reveal · match cut · beat-synced dance cuts · logo slam with POP! burst.'],
        ['CHARACTERS', 'Jugaad on the cover; Chillu and Jugaad at the chai stall; Mint Masala pack.'],
        ['SOUND / SFX', 'Folk percussion loop (dholak, manjira) that morphs into 95 BPM lo-fi trap; Hinglish VO: “Makhana + Gen Z? Simple. Pop karo.” All music original.'],
        ['CTA', '“Show us your gully” (UGC prompt with #GullyPop, proposed). End card pill: SHOW US YOUR GULLY.']],
      frames };
  }

  /* ---------- chapter ---------- */
  GP.sections.reels = function (el) {
    const intro = `<div class="split">
        <p class="pull">Hook in two seconds. Cut on the beat. End on POP KARO!</p>
        <div class="copy"><h4>How GULLY POP reels work</h4><ul>
          <li><b>One series look.</b> Every cover shares the title band, the REEL number tag and the duration pill. The picture above the band changes every time.</li>
          <li><b>Hook frames are not covers.</b> The cover sells the reel in the grid. The first frame has to stop a thumb in the feed, so it is always a different picture with words on frame 1.</li>
          <li><b>Eight motion devices, used on purpose.</b> Pixel dissolve, POP! burst cut, glitch wipe, crunch meter, checker wipe, sticker slap, character pop-up, end card.</li>
          <li><b>Sound is part of the product.</b> Every reel has a crunch moment and shows it on screen as a meter or a SFX word. Music is original or licensed; it is described here by mood and BPM.</li>
        </ul></div>
      </div>`;
    el.innerHTML = endSymbol() + intro + toolkit() + [reel1, reel2, reel3, reel4, reel5, reel6, reel7, reel8, reel9, reel10].map((f) => reelBlock(f())).join('');
  };
})();
