/* GULLY POP — Chapter 12: Launch Campaign.
   Rollout plan + five campaigns: Arrival, Origin, Flavour Drop, Crunch, Street Culture. */
(function () {
  const GP = window.GP, C = GP.C, INK = C.ink;
  const f = GP.r1, T = GP.t, put = GP.put, RAW = GP.RAW;
  const PI2 = Math.PI * 2, rad = (d) => (d * Math.PI) / 180;
  /* folk-art fish + lotus motifs from packs.js (pure visuals, never captioned with a place) */
  const folkFish = GP.folkFish, folkLotus = GP.folkLotus;

  /* ---------- page helpers ---------- */
  const sub = (k, t, lede) => `<h3 class="sub"><span class="k">${k}</span>${t}</h3>${lede ? `<p class="lede">${lede}</p>` : ''}`;
  const fig = (svg, t, cap, o = {}) =>
    `<figure class="art${o.cls ? ' ' + o.cls : ''}"${o.st ? ` style="${o.st}"` : ''}><div class="${o.phone ? 'phone' : 'frame' + (o.fr ? ' ' + o.fr : '')}">${svg}</div><figcaption><b>${t}</b>${cap}</figcaption></figure>`;

  /* ---------- svg helpers ---------- */
  const stops = (a) => a.map(([o, c, op]) => `<stop offset="${o}" stop-color="${c}"${op != null ? ` stop-opacity="${op}"` : ''}/>`).join('');
  const linG = (id, a, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops(a)}</linearGradient>`;
  const radG = (id, a, cx = 0.5, cy = 0.5, r = 0.5) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops(a)}</radialGradient>`;
  const dOf = (m) => m.match(/ d="([^"]+)"/)[1];
  const scan = (w, h, op = 0.4) => `<rect width="${w}" height="${h}" fill="url(#gp-scan)" opacity="${op}"/>`;
  const grain = (w, h, op = 0.2) => `<rect width="${w}" height="${h}" fill="#000" filter="url(#gp-grain)" opacity="${op}"/>`;
  const pack = (fl, x, y, s = 1, r = 0) => put(GP.pouchFlavour(fl), x, y, s, r);
  const mas = (id, x, y, s, expr, o = {}) => put(GP.mascot(id, { expr, ...o }), x, y, s);

  /* sunburst wedges */
  const rays = (cx, cy, n, R, col, o = {}) => {
    let d = '';
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * PI2 + (o.rot || 0), a1 = a0 + Math.PI / n;
      d += `M${cx},${cy}L${f(cx + Math.cos(a0) * R)},${f(cy + Math.sin(a0) * R)}L${f(cx + Math.cos(a1) * R)},${f(cy + Math.sin(a1) * R)}Z`;
    }
    return `<path d="${d}" fill="${col}"${o.op != null ? ` opacity="${o.op}"` : ''}/>`;
  };
  /* makhana flying away from (cx,cy) with speed lines */
  const fly = (x, y, r, cx, cy, o = {}) => {
    const a = Math.atan2(y - cy, x - cx), bx = -Math.cos(a), by = -Math.sin(a);
    let d = '';
    [-0.55, 0, 0.55].forEach((k, i) => {
      const sx = x + bx * r * 0.9 - by * r * k, sy = y + by * r * 0.9 + bx * r * k, L = r * (o.len ?? 2) * (i === 1 ? 1 : 0.6);
      d += `M${f(sx)},${f(sy)}L${f(sx + bx * L)},${f(sy + by * L)}`;
    });
    return `<path d="${d}" stroke="${o.tc || '#fff'}" stroke-width="${f(Math.max(2.5, r * 0.14))}" stroke-linecap="round" fill="none" opacity="${o.top ?? 0.85}"/>` +
      GP.puff(x, y, r, { outline: o.outline ?? 3, roast: o.roast ?? true, dust: o.dust, seed: o.seed });
  };
  /* pixel dialog box ("PLAYER 5 HAS ENTERED") */
  const pixBox = (x, y, str, px, o = {}) => {
    const w = GP.pixW(str, px) + px * 10, h = px * 15, x0 = o.a === 'start' ? x : x - w / 2, cx = x0 + w / 2, bc = o.bc || '#fff';
    return `<g${o.r ? ` transform="rotate(${o.r} ${f(cx)} ${f(y + h / 2)})"` : ''}><rect x="${f(x0 + px * 2)}" y="${f(y + px * 2)}" width="${f(w)}" height="${f(h)}" fill="${o.sh || INK}"/><rect x="${f(x0)}" y="${y}" width="${f(w)}" height="${f(h)}" fill="${o.bg || INK}" stroke="${bc}" stroke-width="${px}"/><rect x="${f(x0 + px * 2)}" y="${f(y + px * 2)}" width="${f(w - px * 4)}" height="${f(h - px * 4)}" fill="none" stroke="${bc}" stroke-width="${f(px * 0.4)}" opacity=".5"/>${GP.pix(str, cx, y + px * 4, px, o.c || C.green, { a: 'middle' })}</g>`;
  };
  /* game HUD bar */
  const hud = (w, h, o = {}) => {
    const px = o.px || 3, ty = f((h - 7 * px) / 2);
    let s = `<rect width="${w}" height="${h}" fill="${o.bg || INK}"/>`;
    s += GP.pix(o.l ?? 'SCORE 000000', 16, ty, px, o.c || C.cream);
    if (o.m) s += GP.pix(o.m, w / 2, ty, px, o.mc || C.yellow, { a: 'middle' });
    const ip = px * 0.95, iw = 9 * ip;
    for (let i = 0; i < (o.hearts ?? 3); i++) s += GP.icon('heart', f(w - 16 - iw - i * (iw + px * 2)), f((h - 8 * ip) / 2), ip, { '#': C.pink });
    return s;
  };
  /* ink info band: first item left, last right, others centred. Bracketed placeholders use the Silkscreen font */
  const band = (w, y, h, parts, o = {}) => {
    const px = o.px || 2.4, ty = y + (h - 7 * px) / 2, n = parts.length;
    let s = `<rect x="0" y="${y}" width="${w}" height="${h}" fill="${o.bg || INK}"/>`;
    parts.forEach((p, i) => {
      const a = i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle', x = i === 0 ? 18 : i === n - 1 ? w - 18 : (w * i) / (n - 1);
      const c = (o.cols && o.cols[i]) || o.c || C.cream;
      s += /[[\]]/.test(p) ? T(p, x, f(ty + 7 * px), { f: 'pixel', s: f(px * 8.2), c, a }) : GP.pix(p, x, f(ty), px, c, { a });
    });
    return s;
  };
  /* folk-art double-line border with saw-tooth band */
  const mBorder = (W, H, b, col, fill, acc) => {
    const m = b / 2, t = b * 0.24, st = b * 0.55;
    let d = '';
    for (let x = 6; x < W - 6 - st + 0.1; x += st) d += `M${f(x)},${f(m + t)}L${f(x + st / 2)},${f(m - t)}L${f(x + st)},${f(m + t)}ZM${f(x)},${f(H - m - t)}L${f(x + st / 2)},${f(H - m + t)}L${f(x + st)},${f(H - m - t)}Z`;
    for (let y = b; y < H - b - st + 0.1; y += st) d += `M${f(m + t)},${f(y)}L${f(m - t)},${f(y + st / 2)}L${f(m + t)},${f(y + st)}ZM${f(W - m - t)},${f(y)}L${f(W - m + t)},${f(y + st / 2)}L${f(W - m - t)},${f(y + st)}Z`;
    return `<path d="M0,0H${W}V${H}H0Z M${b},${b}V${H - b}H${W - b}V${b}Z" fill="${fill}" fill-rule="evenodd"/><path d="${d}" fill="${acc}" stroke="${col}" stroke-width="1.2" stroke-linejoin="round"/>` +
      `<rect x="2.5" y="2.5" width="${W - 5}" height="${H - 5}" fill="none" stroke="${col}" stroke-width="3"/><rect x="${b - 2}" y="${b - 2}" width="${W - 2 * b + 4}" height="${H - 2 * b + 4}" fill="none" stroke="${col}" stroke-width="3"/><rect x="${b + 5}" y="${b + 5}" width="${W - 2 * b - 10}" height="${H - 2 * b - 10}" fill="none" stroke="${col}" stroke-width="1.2"/>`;
  };
  /* flame tongues rising from a baseline */
  const flames = (x, base, w, n, hmax, col, seed, o = {}) => {
    const rnd = GP.rng(seed), step = w / n;
    let d = `M${x},${base + 40}L${x},${base}`;
    for (let i = 0; i < n; i++) {
      const x0 = x + i * step, h = hmax * (0.5 + rnd() * 0.5), lean = (rnd() - 0.5) * step * 0.5;
      d += `Q${f(x0 + step * 0.05)},${f(base - h * 0.55)} ${f(x0 + step * 0.45 + lean)},${f(base - h)}Q${f(x0 + step * 0.62)},${f(base - h * 0.42)} ${f(x0 + step)},${base}`;
    }
    return `<path d="${d}L${x + w},${base + 40}Z" fill="${col}"${o.sc ? ` stroke="${o.sc}" stroke-width="${o.sw ?? 5}" stroke-linejoin="round"` : ''}/>`;
  };
  /* hazard tape band with repeated pixel text */
  const hazard = (cx, cy, len, ang, unit, o = {}) => {
    const px = o.px || 2.6, h = px * 15, fs = f(px * 8), n = Math.ceil(len / (unit.length * fs * 0.79)) + 1;
    const txt = T(unit.repeat(n), cx - len / 2 + 6, f(cy + fs * 0.36), { f: 'pixel', s: fs, c: o.c || INK });
    return `<g transform="rotate(${ang} ${cx} ${cy})"><rect x="${cx - len / 2}" y="${cy - h / 2 + 6}" width="${len}" height="${h}" fill="${INK}" opacity=".35"/><rect x="${cx - len / 2}" y="${cy - h / 2}" width="${len}" height="${h}" fill="${o.bg || C.yellow}"/><path d="M${cx - len / 2},${cy - h / 2 + 3}h${len}M${cx - len / 2},${cy + h / 2 - 3}h${len}" stroke="${INK}" stroke-width="3"/>${txt}</g>`;
  };
  /* sound arcs centred on (x,y) between angles a0..a1 (deg) */
  const waves = (x, y, r0, n, a0, a1, col, o = {}) => {
    let s = '';
    for (let i = 0; i < n; i++) {
      const r = r0 + i * (o.gap ?? 34), A0 = rad(a0), A1 = rad(a1);
      s += `<path d="M${f(x + Math.cos(A0) * r)},${f(y + Math.sin(A0) * r)} A${r},${r} 0 0,1 ${f(x + Math.cos(A1) * r)},${f(y + Math.sin(A1) * r)}" fill="none" stroke="${col}" stroke-width="${f(Math.max(2, (o.w ?? 8) - i * 1.4))}" stroke-linecap="round" opacity="${f(1 - i * 0.16)}"/>`;
    }
    return s;
  };
  /* crack: tapered dark gap with a lit upper lip and a shadowed lower lip */
  const crack = (pts, w0) => {
    const L = [], R = [];
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, w = w0 * Math.pow(1 - i / (pts.length - 1), 1.15) + 0.5;
      L.push([p[0] - (dy / d) * w, p[1] + (dx / d) * w]); R.push([p[0] + (dy / d) * w, p[1] - (dx / d) * w]);
    });
    const pl = (arr) => arr.map((q) => `${f(q[0])},${f(q[1])}`).join('L');
    return `<path d="M${pl(L)}L${pl(R.slice().reverse())}Z" fill="#26140A"/><path d="M${pl(R)}" fill="none" stroke="#FFF8E8" stroke-width="2.6" stroke-linejoin="round"/><path d="M${pl(L)}" fill="none" stroke="#6B3D17" stroke-width="2" stroke-linejoin="round" opacity=".8"/>`;
  };
  /* seasoning / salt particles */
  const specks = (x, y, w, h, n, seed, cols, o = {}) => GP.scatter(x, y, w, h, n, seed, (px, py, rnd) => {
    const sz = (o.min ?? 2) + rnd() * ((o.max ?? 6) - (o.min ?? 2));
    return `<rect x="${f(px)}" y="${f(py)}" width="${f(sz)}" height="${f(sz * (0.6 + rnd() * 0.6))}" fill="${cols[Math.floor(rnd() * cols.length)]}" transform="rotate(${f(rnd() * 90)} ${f(px)} ${f(py)})"/>`;
  });
  const crumb = (x, y, r, seed) => `<path d="${GP.blob(x, y, r, seed, 0.38, 5)}" fill="#F6E1B0" stroke="#B98A4A" stroke-width="1.2"/>`;
  /* hero macro puff: porous lit surface, seed-coat patches, directional light + rim light. o.lx/ly = light position (0-1) */
  const macroPuff = (x, y, r, seed, o = {}) => {
    const k1 = (seed % 7) + 1, body = GP.curve(Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * PI2, rr = r * (1 + 0.024 * Math.sin(3 * a + k1) + 0.016 * Math.sin(5 * a + k1 * 2) + 0.012 * Math.sin(7 * a + k1));
      return [x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.96];
    }), true), rnd = GP.rng(seed * 7 + 3), lx = o.lx ?? 0.3, ly = o.ly ?? 0.26;
    const id = { c: GP.uid('mc'), b: GP.uid('mb'), h: GP.uid('mh'), s: GP.uid('ms'), r: GP.uid('mr'), v: GP.uid('mv') };
    let pat = '', pores = '', dust = '';
    for (let i = 0; i < (o.patches ?? 7); i++) {
      const a = rnd() * PI2, d = r * (0.2 + rnd() * 0.66), pr = r * (0.035 + rnd() * 0.075), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      pat += `<path d="${GP.blob(px, py, pr, seed + i * 13, 0.5, 7)}" fill="${C.patch}" opacity=".92"/>`;
      if (rnd() > 0.35) pat += `<path d="${GP.blob(px + pr * 1.4, py + pr * 0.5, pr * 0.45, seed + i * 17, 0.5, 6)}" fill="#6B3A1A" opacity=".9"/>`;
    }
    for (let i = 0; i < 90; i++) {
      const a = rnd() * PI2, d = Math.sqrt(rnd()) * r * 0.92, pr = r * (0.005 + rnd() * 0.012), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      pores += `M${f(px - pr)},${f(py)}a${f(pr)},${f(pr * 0.7)} 0 1,0 ${f(pr * 2)},0a${f(pr)},${f(pr * 0.7)} 0 1,0 ${f(-pr * 2)},0`;
    }
    if (o.dust) for (let i = 0; i < (o.dustN ?? 160); i++) {
      const a = rnd() * PI2, d = Math.sqrt(rnd()) * r * 0.95, sz = r * (0.006 + rnd() * rnd() * 0.03), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      dust += `<rect x="${f(px)}" y="${f(py)}" width="${f(sz)}" height="${f(sz * (0.5 + rnd()))}" transform="rotate(${f(rnd() * 90)} ${f(px)} ${f(py)})"/>`;
    }
    let s = `<defs><clipPath id="${id.c}"><path d="${body}"/></clipPath>${radG(id.b, [[0, '#FFFFFF'], [0.45, '#FFF6E4'], [0.8, '#F5DAAA'], [1, '#D9AB68']], lx + 0.06, ly + 0.06, 0.82)}${radG(id.h, [[0, '#fff', 0.85], [0.3, '#fff', 0.35], [0.6, '#fff', 0]], lx, ly, 0.45)}${radG(id.s, [[0, '#2A1405', 0], [0.34, '#2A1405', 0], [0.62, '#2A1405', 0.3], [0.82, '#1A0C04', 0.62], [1, '#120802', 0.85]], lx, ly, 0.9)}${linG(id.r, [[0, '#FFF7E0', 1], [0.42, '#FFF7E0', 0], [1, '#FFF7E0', 0]], 1, 1)}${radG(id.v, [[0, '#3A1E08', 0], [0.74, '#3A1E08', 0], [0.92, '#3A1E08', 0.22], [1, '#2A1405', 0.6]], 0.5, 0.5, 0.52)}</defs>`;
    if (o.shadow) s += `<ellipse cx="${f(x + r * 0.15)}" cy="${f(y + r * 0.98)}" rx="${f(r * 0.9)}" ry="${f(r * 0.16)}" fill="#000" opacity=".55" filter="url(#gp-blur12)"/>`;
    s += `<g filter="url(#gp-macro)"><path d="${body}" fill="url(#${id.b})"/><path d="${pores}" fill="#A87A44" opacity=".55"/>${pat}</g>`;
    s += `<g clip-path="url(#${id.c})"><rect x="${f(x - r * 1.2)}" y="${f(y - r * 1.2)}" width="${f(r * 2.4)}" height="${f(r * 2.4)}" fill="#FFC874" opacity=".1"/><rect x="${f(x - r * 1.2)}" y="${f(y - r * 1.2)}" width="${f(r * 2.4)}" height="${f(r * 2.4)}" fill="#FFF6E6" opacity=".2"/><rect x="${f(x - r * 1.2)}" y="${f(y - r * 1.2)}" width="${f(r * 2.4)}" height="${f(r * 2.4)}" fill="url(#${id.h})"/>${dust ? `<g fill="${o.dust}" opacity=".9">${dust}</g>` : ''}<rect x="${f(x - r * 1.2)}" y="${f(y - r * 1.2)}" width="${f(r * 2.4)}" height="${f(r * 2.4)}" fill="url(#${id.s})"/><rect x="${f(x - r)}" y="${f(y - r)}" width="${f(r * 2)}" height="${f(r * 2)}" fill="url(#${id.v})"/></g>`;
    s += `<path d="${body}" fill="none" stroke="url(#${id.r})" stroke-width="${f(r * 0.03 + 3)}" filter="url(#gp-blur2)"/>`;
    return s;
  };

  /* ---------- landscape kit (Origin) ---------- */
  const skyline = (x0, x1, base, col, seed, o = {}) => {
    const rnd = GP.rng(seed), lo = o.hmin ?? 30, hi = o.hmax ?? 120;
    let d = '', win = '', x = x0;
    while (x < x1) {
      const w = 26 + rnd() * 46, h = lo + rnd() * (hi - lo);
      d += `M${f(x)},${base + 2}V${f(base - h)}H${f(x + w)}V${base + 2}Z`;
      if (o.win) for (let wy = base - h + 8; wy < base - 10; wy += 12) for (let wx = x + 6; wx < x + w - 8; wx += 10) if (rnd() > 0.6) win += `<rect x="${f(wx)}" y="${f(wy)}" width="4" height="5"/>`;
      x += w + (rnd() < 0.3 ? 6 + rnd() * 14 : 0);
    }
    return `<path d="${d}" fill="${col}"${o.op != null ? ` opacity="${o.op}"` : ''}/>${win ? `<g fill="${o.win}" opacity=".85">${win}</g>` : ''}`;
  };
  const tower = (x, base, h, col) => {
    let z = '';
    for (let k = 0; k < 7; k++) {
      const y0 = base - (k * h) / 8, y1 = base - ((k + 1) * h) / 8, l0 = 16 * (1 - k / 8), l1 = 16 * (1 - (k + 1) / 8);
      z += `M${f(x - l0)},${f(y0)}L${f(x + l1)},${f(y1)}M${f(x + l0)},${f(y0)}L${f(x - l1)},${f(y1)}`;
    }
    return `<g stroke="${col}" fill="none" stroke-linecap="round"><path d="M${x - 16},${base} L${x},${base - h} L${x + 16},${base}" stroke-width="3.5"/><path d="${z}" stroke-width="1.6"/><path d="M${x},${base - h}V${base - h - 26}" stroke-width="2.5"/></g><g fill="${col}"><rect x="${x - 12}" y="${base - h + 18}" width="7" height="16"/><rect x="${x + 5}" y="${base - h + 18}" width="7" height="16"/><rect x="${x - 4}" y="${base - h + 4}" width="8" height="10"/></g>`;
  };
  const tank = (x, base, col) => `<g fill="${col}"><rect x="${x - 28}" y="${base - 112}" width="56" height="34" rx="6"/><path d="M${x - 28},${base - 112} Q${x},${base - 132} ${x + 28},${base - 112}Z"/></g><path d="M${x - 20},${base - 78}L${x - 26},${base}M${x + 20},${base - 78}L${x + 26},${base}M${x - 22},${base - 50}L${x + 24},${base - 22}M${x + 22},${base - 50}L${x - 24},${base - 22}" stroke="${col}" stroke-width="3.5"/>`;
  const palm = (x, base, h, col) => {
    const tx = x + 8, ty = base - h;
    let l = '';
    for (let i = 0; i < 11; i++) {
      const a = rad(-185 + i * 19), L = 36;
      l += `M${tx},${ty}Q${f(tx + Math.cos(a) * L * 0.6)},${f(ty + Math.sin(a) * L * 0.6 - 9)} ${f(tx + Math.cos(a) * L)},${f(ty + Math.sin(a) * L + 7)}`;
    }
    return `<path d="M${x},${base} Q${x + 2},${base - h / 2} ${tx},${ty}" stroke="${col}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="${l}" stroke="${col}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  };
  /* makhana lily pad with its purple upturned rim */
  const pad = (x, y, r, col) => `<ellipse cx="${x}" cy="${f(y + r * 0.06)}" rx="${f(r * 1.02)}" ry="${f(r * 0.45)}" fill="#7A2E8C"/>${GP.makhanaLeaf(x, y, r, col)}`;
  const flower = (x, y, s) => folkLotus(x, y, s, INK, '#C24FB2');
  /* country boat with baskets of harvested seeds and a punting figure */
  const boat = (x, y, L, figCol) => {
    const h = L * 0.12;
    const seeds = (bx, by, n, seed) => GP.scatter(bx - 22, by - 14, 44, 12, n, seed, (sx, sy) => `<circle cx="${f(sx)}" cy="${f(sy)}" r="4.2" fill="#2A1B14" stroke="${INK}" stroke-width=".8"/>`);
    const basket = (bx, by) => `<path d="M${bx - 26},${by - 6} L${bx - 20},${by + 14} H${bx + 20} L${bx + 26},${by - 6}Z" fill="${RAW.ochre}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M${bx - 22},${by + 1}H${bx + 22}M${bx - 21},${by + 7}H${bx + 21}" stroke="${INK}" stroke-width="1" opacity=".6"/>`;
    const fx = x + L * 0.3, fy = y - h + 2;
    return `<ellipse cx="${x}" cy="${y + 8}" rx="${L * 0.55}" ry="10" fill="#000" opacity=".22"/>` +
      `<path d="M${x - L / 2},${y - h} Q${x},${f(y + h * 1.3)} ${x + L / 2},${y - h}Z" fill="${RAW.ochre}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M${x - L / 2 + 14},${y - h + 6} Q${x},${f(y + h * 0.75)} ${x + L / 2 - 14},${y - h + 6}" fill="none" stroke="${INK}" stroke-width="1.3"/>` +
      seeds(x - L * 0.24, y - h - 8, 14, 3) + basket(x - L * 0.24, y - h - 8) + seeds(x - L * 0.02, y - h - 8, 12, 5) + basket(x - L * 0.02, y - h - 8) +
      `<path d="M${fx - 26},${fy - 92} L${fx + 34},${fy + 52}" stroke="${figCol}" stroke-width="3.4" stroke-linecap="round"/>` +
      `<g fill="${figCol}"><circle cx="${fx}" cy="${fy - 70}" r="9"/><path d="M${fx - 10},${fy - 58} Q${fx},${fy - 62} ${fx + 10},${fy - 58} L${fx + 8},${fy - 26} H${fx - 8}Z"/><path d="M${fx - 8},${fy - 27} L${fx - 10},${fy} H${fx - 3} L${fx},${fy - 15} L${fx + 3},${fy} H${fx + 10} L${fx + 8},${fy - 27}Z"/></g>` +
      `<path d="M${fx - 6},${fy - 54} L${fx - 14},${fy - 72} M${fx + 7},${fy - 54} L${fx + 2},${fy - 40}" stroke="${figCol}" stroke-width="5" stroke-linecap="round"/>`;
  };
  /* folk-art sun: petal rays, double rings */
  const mSun = (x, y, r) => {
    let p = '', dots = '';
    for (let i = 0; i < 20; i++)
      p += `<g transform="rotate(${i * 18} ${x} ${y})"><path d="M${x - 17},${y - r + 2} L${x},${y - r - 58} L${x + 17},${y - r + 2}Z" fill="${i % 2 ? C.yellow : C.cream}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M${x - 7},${y - r - 8} L${x},${y - r - 40} L${x + 7},${y - r - 8}" fill="none" stroke="${INK}" stroke-width="1.2"/></g>`;
    for (let i = 0; i < 36; i++) dots += `<circle cx="${f(x + Math.cos((i / 36) * PI2) * (r - 30))}" cy="${f(y + Math.sin((i / 36) * PI2) * (r - 30))}" r="2.6"/>`;
    return p + `<circle cx="${x}" cy="${y}" r="${r}" fill="${C.cream}" stroke="${INK}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="${r - 12}" fill="none" stroke="${C.orange}" stroke-width="6"/><circle cx="${x}" cy="${y}" r="${r - 20}" fill="none" stroke="${INK}" stroke-width="1.3"/><g fill="${C.red}">${dots}</g><circle cx="${x}" cy="${y}" r="${r - 42}" fill="${C.yellow}" stroke="${INK}" stroke-width="1.3"/>`;
  };
  const ripple = (x, y, w, op = 0.4) => `<g opacity="${op}">${GP.squiggle(x, y, w, RAW.cream, { amp: 2.5, step: 16, w: 1.8 })}${GP.squiggle(x + 6, y + 6, w - 12, RAW.cream, { amp: 2.5, step: 16, w: 1.2 })}</g>`;

  /* ================= 12.1 THE ARRIVAL ================= */
  function arrivalHero() {
    const W = 800, H = 1000, cx = 400, cy = 520;
    let s = `<rect width="${W}" height="${H}" fill="${C.purple}"/>`;
    s += rays(cx, cy, 32, 1100, C.violet, { op: 0.5, rot: 0.05 });
    s += GP.halftone(0, 46, W, 250, 14, C.pink, { dir: 'down', max: 4.6, op: 0.55 });
    s += GP.burst(cx, cy, 430, 26, C.pink, { seed: 12, inner: 0.84, sc: INK, sw: 6 });
    s += GP.burst(cx, cy, 356, 22, C.yellow, { seed: 5, inner: 0.82, sc: INK, sw: 6 });
    s += GP.halftone(cx - 330, cy - 300, 660, 600, 13, C.orange, { dir: 'radial', max: 5.2, op: 0.4 });
    s += GP.spray(110, 190, 80, C.orange, { op: 0.55 }) + GP.spray(700, 110, 70, C.green, { op: 0.4 });
    s += hud(W, 46, { m: 'STAGE 01 - THE GULLY', px: 2.6 });
    const hl = { f: 'head', a: 'middle', sc: INK, sw: 9, ex: 7, exc: INK };
    s += T('YOUR SNACK GAME', cx, 154, { ...hl, s: 94, tl: 660, c: '#fff' });
    s += T('IS ABOUT TO CHANGE.', cx, 246, { ...hl, s: 92, tl: 728, c: C.yellow });
    s += pixBox(cx, 272, 'PLAYER 5 HAS ENTERED', 3.4, { r: -3, c: C.green });
    // graffiti crown over the G
    s += `<g transform="rotate(-14 150 360)"><path d="M104,372 l10,-34 l16,24 l16,-34 l16,30 l16,-22 l8,36Z" fill="none" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/><path d="M104,372 l10,-34 l16,24 l16,-34 l16,30 l16,-22 l8,36Z" fill="none" stroke="${C.pink}" stroke-width="5" stroke-linejoin="round"/></g>`;
    s += `<g transform="rotate(-6 ${cx} 520)">${GP.logoAt('primary', 80, 306, 640, { face: '#fff', pop: C.orange })}</g>`;
    s += `<g transform="rotate(14 712 452)">${GP.burst(712, 452, 54, 14, C.green, { seed: 3, inner: 0.78, sc: INK, sw: 4 })}${T('NEW!', 712, 462, { f: 'sign', s: 26, a: 'middle', c: INK })}</g>`;
    // flying makhana
    [[70, 392, 30, 3], [736, 372, 30, 5], [50, 640, 22, 8], [758, 650, 24, 11], [128, 300, 15, 13], [690, 300, 16, 17]].forEach(([x, y, r, sd]) => (s += fly(x, y, r, cx, cy, { seed: sd })));
    s += `<g filter="url(#gp-soft)">${GP.puff(782, 520, 44, { roast: true, seed: 31 })}${GP.puff(14, 500, 38, { roast: true, seed: 37 })}</g>`;
    // the gang
    [['chillu', 146, 702, 0.86, 'gg'], ['dhamaka', 448, 694, 0.86, 'hype'], ['tadka', 4, 686, 0.92, 'rage'], ['jugaad', 572, 688, 0.92, 'deal'], ['makku', 270, 642, 1.08, 'hype']]
      .forEach(([id, x, y, k, e]) => (s += mas(id, x, y, k, e)));
    s += GP.checker(0, 944, W, 10, 10, INK, '#fff') + band(W, 954, 46, ['PRESS POP TO START', '[LAUNCH DATE]', '@GULLYPOP.IN'], { px: 2.2, cols: [C.yellow, C.cream, C.cream] });
    s += scan(W, H, 0.3) + grain(W, H, 0.16);
    return GP.svg(W, H, s, { label: 'The Arrival launch poster: YOUR SNACK GAME IS ABOUT TO CHANGE above a huge GULLY POP logo on a yellow comic burst, all five Gully Gang mascots cheering below, makhana flying outward, a pixel game HUD and the message PLAYER 5 HAS ENTERED.' });
  }

  function arrivalStory() {
    const W = 540, H = 960, cx = 270;
    let s = `<rect width="${W}" height="${H}" fill="${C.orange}"/>`;
    s += rays(cx, 560, 26, 900, C.yellow, { op: 0.3 });
    s += GP.halftone(0, 0, W, 300, 12, INK, { dir: 'down', max: 3.6, op: 0.2 });
    s += GP.burst(cx, 560, 262, 20, C.purple, { seed: 9, inner: 0.82, sc: INK, sw: 5 });
    s += pixBox(cx, 122, 'PLAYER 5 HAS ENTERED', 3, { c: C.green, r: -2 });
    const hl = { f: 'head', a: 'middle', sc: INK, sw: 8, ex: 6, exc: INK };
    s += T('YOUR SNACK GAME', cx, 264, { ...hl, s: 68, tl: 477, c: '#fff' });
    s += T('IS ABOUT TO', cx, 334, { ...hl, s: 68, c: '#fff' });
    s += T('CHANGE.', cx, 432, { ...hl, s: 104, c: C.yellow, sw: 9 });
    s += GP.logoAt('primary', 70, 418, 400, { face: '#fff', pop: C.orange });
    [[60, 470, 22, 41], [482, 446, 26, 43], [36, 700, 18, 47], [510, 690, 20, 53]].forEach(([x, y, r, sd]) => (s += fly(x, y, r, cx, 560, { seed: sd })));
    [['chillu', 30, 674, 0.84, 'gg'], ['dhamaka', 296, 666, 0.84, 'hype'], ['tadka', -46, 698, 1, 'spicy'], ['jugaad', 338, 702, 1, 'smooth'], ['makku', 120, 640, 1.25, 'hype']]
      .forEach(([id, x, y, k, e]) => (s += mas(id, x, y, k, e)));
    // loading bar
    s += `<rect x="44" y="904" width="452" height="44" fill="${INK}" stroke="#fff" stroke-width="3"/>` + GP.pix('LOADING SNACK GAME', 58, 912, 1.8, C.cream);
    for (let i = 0; i < 17; i++) s += `<rect x="${58 + i * 25}" y="930" width="20" height="9" fill="${i < 16 ? C.green : '#3a3440'}"/>`;
    s += GP.pix('99', 482, 912, 1.8, C.green, { a: 'end' });
    s += scan(W, H, 0.28);
    return GP.svg(W, H, s, { label: 'The Arrival 9:16 story: PLAYER 5 HAS ENTERED, the headline, the GULLY POP logo on a purple burst and the gang crowding the bottom over a 99 percent loading bar.' });
  }

  function arrivalBoard() {
    const W = 1600, H = 900, bx = 1180, by = 470;
    let s = `<rect width="${W}" height="${H}" fill="${C.yellow}"/>`;
    s += GP.halftone(0, 540, 820, 360, 14, C.orange, { dir: 'up', max: 5.6, op: 0.55 });
    const bp = GP.burst(bx, by, 580, 28, C.purple, { seed: 21, inner: 0.85, sc: INK, sw: 8 }), cid = GP.uid('bb');
    s += `<defs><clipPath id="${cid}"><path d="${dOf(bp)}"/></clipPath></defs>${bp}<g clip-path="url(#${cid})">${rays(bx, by, 30, 900, C.violet, { op: 0.55 })}${GP.halftone(760, 0, 840, 900, 16, C.pink, { dir: 'radial', max: 5, op: 0.35 })}</g>`;
    s += hud(W, 50, { m: 'STAGE 01 - THE GULLY', px: 3.2 });
    // headline
    s += T('YOUR SNACK', 60, 232, { f: 'head', s: 150, tl: 690, c: INK });
    s += T('GAME IS ABOUT', 60, 372, { f: 'head', s: 122, tl: 690, c: INK });
    s += `<rect x="62" y="408" width="700" height="148" fill="${INK}"/><rect x="50" y="396" width="700" height="148" fill="${C.pink}" stroke="${INK}" stroke-width="6"/>`;
    s += T('TO CHANGE.', 400, 518, { f: 'head', s: 138, tl: 640, a: 'middle', c: '#fff', sc: INK, sw: 9, ex: 6, exc: INK });
    s += pixBox(56, 590, 'PLAYER 5 HAS ENTERED', 4.2, { a: 'start', c: C.green });
    s += T('POP KARO!', 60, 790, { f: 'sign', s: 74, c: C.orange, sc: INK, sw: 7, ex: 5, exc: INK });
    s += T('[LAUNCH DATE]  ·  @gullypop.in', 64, 838, { f: 'pixel', s: 20, c: INK });
    s += GP.logoAt('primary', 830, 54, 700, { face: C.yellow, pop: C.orange });
    [[1560, 180, 34, 7], [800, 520, 24, 9], [1580, 500, 26, 13], [1000, 470, 16, 17], [1380, 470, 18, 19]].forEach(([x, y, r, sd]) => (s += fly(x, y, r, bx, by, { seed: sd })));
    [['chillu', 905, 568, 1.12, 'gg'], ['dhamaka', 1252, 562, 1.12, 'hype'], ['tadka', 740, 586, 1.18, 'rage'], ['jugaad', 1386, 588, 1.18, 'deal'], ['makku', 1052, 528, 1.3, 'hype']]
      .forEach(([id, x, y, k, e]) => (s += mas(id, x, y, k, e)));
    s += GP.checker(0, 868, W, 32, 16, INK, '#fff');
    s += scan(W, H, 0.22);
    return GP.svg(W, H, s, { label: 'The Arrival 16:9 billboard: the headline set huge in ink on yellow with TO CHANGE on a hot-pink slab, PLAYER 5 HAS ENTERED and POP KARO on the left, the GULLY POP logo and the five mascots exploding out of a purple burst on the right.' });
  }

  /* ================= 12.2 THE ORIGIN ================= */
  function originHero() {
    const W = 800, H = 1000, B = 28, hz = 566;
    const id = { sky: GP.uid('sky'), wat: GP.uid('wat'), clip: GP.uid('oc') };
    let s = `<defs>${linG(id.sky, [[0, C.pink], [0.55, C.orange], [1, C.gold]])}${linG(id.wat, [[0, '#1E8466'], [1, '#0B3D2B']])}<clipPath id="${id.clip}"><rect x="${B}" y="${B}" width="${W - 2 * B}" height="${H - 2 * B}"/></clipPath></defs>`;
    s += `<g clip-path="url(#${id.clip})"><rect width="${W}" height="${hz}" fill="url(#${id.sky})"/>`;
    s += GP.halftone(B, B, W - 2 * B, 240, 12, '#fff', { dir: 'down', max: 3, op: 0.22 });
    s += mSun(590, 548, 128);
    s += skyline(B, W - B, hz - 4, C.purple, 4, { hmin: 34, hmax: 80, op: 0.5 }) + tower(716, hz - 4, 214, '#3A1590') + tank(338, hz - 4, '#3A1590');
    s += skyline(B, W - B, hz, '#3A1590', 9, { hmin: 14, hmax: 56, win: C.yellow });
    s += palm(70, hz, 96, '#2B0E6E') + palm(250, hz + 2, 84, '#2B0E6E') + palm(486, hz, 108, '#2B0E6E');
    s += `<rect x="0" y="${hz}" width="${W}" height="14" fill="${C.forest}"/><path d="M0,${hz + 4}H${W}M0,${hz + 9}H${W}" stroke="${RAW.cream}" stroke-width="1" opacity=".55"/>`;
    s += `<rect x="0" y="${hz + 14}" width="${W}" height="${H - hz}" fill="url(#${id.wat})"/>`;
    for (let i = 0; i < 9; i++) s += `<rect x="${f(590 - (150 - i * 15) / 2)}" y="${hz + 24 + i * 15}" width="${f(150 - i * 15)}" height="5" rx="2.5" fill="${C.cream}" opacity="${f(0.6 - i * 0.05)}"/>`;
    [[60, 640, 140], [250, 690, 120], [600, 790, 150], [60, 950, 180], [330, 980, 140]].forEach(([x, y, w]) => (s += ripple(x, y, w)));
    // far pads → near pads, flowers, boat, fish
    s += pad(112, 612, 44, '#2F8F4E') + pad(318, 604, 32, '#237A42') + pad(724, 618, 42, '#2F8F4E');
    s += pad(170, 708, 96, '#237A42') + pad(700, 716, 82, '#3BA35A');
    s += flower(236, 690, 0.7) + flower(98, 600, 0.45) + flower(744, 690, 0.62);
    s += boat(452, 706, 230, '#2B0E6E');
    s += folkFish(286, 818, 1.05, -8, INK, C.yellow) + folkFish(424, 860, 1.05, 172, INK, C.orange);
    s += pad(130, 900, 196, '#2F8F4E') + pad(640, 940, 230, '#237A42');
    s += flower(312, 876, 1.15) + flower(520, 842, 0.9);
    s += `</g>` + mBorder(W, H, B, INK, RAW.cream, C.orange);
    // type
    s += T('BORN IN', 62, 140, { f: 'head', s: 104, c: INK });
    s += T('A POND.', 56, 264, { f: 'head', s: 140, w: 92, c: '#fff', sc: INK, sw: 10, ex: 8, exc: INK });
    s += T('MADE TO POP.', 62, 372, { f: 'head', s: 104, c: INK });
    s += T('तालाब से पॉप तक', 64, 424, { f: 'desi', s: 34, c: INK });
    s += `<rect x="54" y="920" width="${GP.pixW('#BORNINAPOND', 2.2) + 24}" height="30" fill="${INK}"/>` + GP.pix('#BORNINAPOND', 66, 927, 2.2, C.yellow);
    s += GP.logoAt('primary', 590, 842, 160, { face: '#fff', pop: C.orange });
    return GP.svg(W, H, s, { label: 'The Origin poster: BORN IN A POND. MADE TO POP. over a pink-orange dawn with a folk-art sun and a low rooftop silhouette on the horizon, makhana ponds with giant round lily pads, purple-pink flowers, a harvest boat with baskets of seeds, and folk-art fish, inside a double-line border.' });
  }

  function originSlides() {
    const W = 800, H = 1000, PW = 2400, B = 28;
    const riv = GP.curve([[-40, 846], [300, 880], [800, 820], [1250, 862], [1650, 818], [2050, 880], [2440, 840]], false);
    let pano = `<rect width="${PW}" height="${H}" fill="${RAW.cream}"/>`;
    pano += GP.halftone(0, 470, PW, 530, 16, RAW.forest, { dir: 'up', max: 3, op: 0.1 });
    pano += [[150, INK], [143, '#1E8466'], [130, INK], [126, '#1E8466']].map(([w, c]) => `<path d="${riv}" fill="none" stroke="${c}" stroke-width="${w}"/>`).join('');
    const shore = 'M-20,560 Q200,490 520,530 C700,555 716,745 801,745', shore2 = 'M801,895 C740,900 720,960 700,1000';
    pano += `<path d="${shore} L801,895 C740,900 720,960 700,1000 L-20,1000Z" fill="#1E8466"/><path d="${shore} ${shore2}" fill="none" stroke="${INK}" stroke-width="4"/><path d="M-20,568 Q200,499 520,539 C690,563 706,753 801,753" fill="none" stroke="${INK}" stroke-width="1.4"/>`;
    [[60, 720, 160], [420, 700, 140], [980, 850, 160], [1460, 835, 150], [1880, 860, 140], [2250, 846, 110]].forEach(([x, y, w]) => (pano += ripple(x, y, w, 0.45)));
    pano += folkFish(1060, 830, 0.9, 4, INK, C.yellow) + folkFish(1780, 858, 0.9, -4, INK, C.orange) + folkFish(2190, 846, 0.8, 186, INK, C.yellow);
    [[1340, 838, 26, 3], [1430, 852, 20, 5], [1560, 832, 24, 7], [1690, 826, 18, 9]].forEach(([x, y, r, sd]) => (pano += GP.puff(x, y, r, { outline: 2.5, seed: sd })));
    pano += mBorder(PW, H, B, INK, RAW.cream, C.orange);
    const word = (str, c, o = {}) => T(str, 52, 380, { f: 'head', s: 330, c, sc: INK, sw: o.sw ?? 0, ex: o.ex, exc: INK, tl: o.tl });
    const step = (n, t) => GP.pix(`STEP ${n} / 03  ${t}`, 60, 62, 2.6, RAW.forest);
    const swipe = `<rect x="626" y="50" width="122" height="34" fill="${INK}"/>${GP.pix('SWIPE', 640, 59, 2.2, C.cream)}${GP.icon('arrow', 712, 57, 2.2, { '#': C.yellow })}`;
    const copy = (str) => T(str, 60, 446, { f: 'head', s: 40, c: INK });
    const slides = [
      // POND
      word('POND', RAW.forest, { tl: 682 }) + step('01', 'THE POND') + swipe + copy('EVERY PUFF STARTS IN A POND.') +
        pad(300, 650, 210, '#2F8F4E') + pad(610, 800, 104, '#3BA35A') + pad(96, 860, 80, '#237A42') +
        flower(500, 590, 1.6) + flower(150, 606, 1) + flower(668, 744, 0.8) + folkFish(400, 905, 1, -6, INK, C.yellow),
      // POP
      word('POP', C.orange, { sw: 10, ex: 8 }) + step('02', 'THE POP') + swipe + copy("SEED IN. PUFF OUT. THAT'S THE POP.") +
        `<circle cx="140" cy="612" r="56" fill="#2A1B14" stroke="${INK}" stroke-width="4"/><ellipse cx="122" cy="592" rx="16" ry="9" fill="#fff" opacity=".35" transform="rotate(-30 122 592)"/>` +
        GP.arrow(210, 600, 282, 600, INK, { w: 6, bend: -0.2, head: 18 }) +
        GP.burst(410, 600, 138, 16, C.yellow, { seed: 6, inner: 0.7, sc: INK, sw: 5 }) + GP.icon('flame', 380, 640, 6, { '#': C.orange, a: C.yellow }) + T('POP!', 410, 616, { f: 'sign', s: 62, a: 'middle', c: C.orange, sc: INK, sw: 6, ex: 4, exc: INK }) +
        GP.arrow(546, 600, 610, 600, INK, { w: 6, bend: -0.2, head: 18 }) + GP.puff(690, 604, 84, { outline: 4, seed: 23 }) +
        GP.pix('SEED', 140, 690, 3, INK, { a: 'middle' }) + GP.pix('HEAT', 410, 760, 3, INK, { a: 'middle' }) + GP.pix('PUFF', 690, 712, 3, INK, { a: 'middle' }),
      // PACK
      word('PACK', C.purple, { tl: 661 }) + step('03', 'THE PACK') + copy('FROM THE POND TO YOUR POCKET.') +
        pack(GP.flavour('peri'), 110, 560, 0.74, -9) + pack(GP.flavour('classic'), 330, 492, 0.9, 4) +
        [[86, 884, 18], [118, 912, 13], [650, 880, 20], [694, 908, 15], [622, 916, 12]].map(([x, y, r], i) => GP.puff(x, y, r, { outline: 2.4, roast: true, seed: 61 + i })).join('') +
        `<g transform="rotate(10 676 506)">${GP.burst(676, 506, 66, 14, C.yellow, { seed: 8, inner: 0.78, sc: INK, sw: 4 })}${T('POP', 676, 504, { f: 'sign', s: 26, a: 'middle', c: INK })}${T('KARO!', 676, 530, { f: 'sign', s: 24, a: 'middle', c: C.orange })}</g>`,
    ];
    const labels = ['Carousel slide 1, POND: giant word POND, EVERY PUFF STARTS IN A POND, a giant makhana lily pad with purple-pink flowers.', "Carousel slide 2, POP: a dark seed, a heat burst reading POP and a white puff, with SEED IN. PUFF OUT. THAT'S THE POP.", 'Carousel slide 3, PACK: two GULLY POP pouches standing at the river, FROM THE POND TO YOUR POCKET.'];
    return slides.map((c, i) => GP.svg(W, H, `<g transform="translate(${-W * i} 0)">${pano}<g transform="translate(${W * i} 0)">${c}</g></g>`, { label: labels[i] }));
  }

  /* ================= 12.3 THE FLAVOUR DROP ================= */
  const LOGO_C = { classic: { face: '#fff', pop: C.orange }, peri: { face: C.yellow, pop: '#fff' }, cream: { face: '#fff', pop: C.purple }, cheese: { face: C.yellow, pop: C.orange }, mint: { face: C.lime, pop: '#fff' } };
  const ON_INK = { classic: C.yellow, peri: C.orange, cream: C.green, cheese: C.gold, mint: C.lime };
  const dropTag = (x, y, fl, o = {}) => {
    const str = `DROP ${fl.no} / 05`, px = o.px || 3.6, w = GP.pixW(str, px) + px * 8, h = px * 13;
    return `<g transform="rotate(${o.r || 0} ${x} ${y})"><rect x="${x + 6}" y="${y + 6}" width="${f(w)}" height="${f(h)}" fill="${INK}"/><rect x="${x}" y="${y}" width="${f(w)}" height="${f(h)}" fill="${o.bg || '#fff'}" stroke="${INK}" stroke-width="3.5"/>${GP.pix(str, x + px * 4, y + px * 3, px, o.c || INK)}</g>`;
  };
  const dropTop = (fl, o = {}) => dropTag(36, 34, fl, o) + GP.logoAt('compact', 556, 36, 210, LOGO_C[fl.id]);
  const dropFoot = (fl) => GP.checker(0, 944, 800, 10, 10, INK, fl.bg) + band(800, 954, 46, [`NO.${fl.no} ${fl.name.toUpperCase()}`, '[DROP DATE]', '@GULLYPOP.IN'], { cols: [ON_INK[fl.id], C.cream, C.cream] });
  const dropSVG = (fl, s, headline) => GP.svg(800, 1000, s, { label: `Flavour Drop ${fl.no} of 05, ${fl.name}: ${headline} The ${fl.name} pouch with ${GP.M[fl.mascot].name} in the ${fl.name} colours.` });

  function dropClassic() {
    const fl = GP.flavour('classic');
    let s = `<rect width="800" height="1000" fill="${fl.bg}"/>` + GP.halftone(0, 90, 800, 420, 14, '#fff', { dir: 'down', max: 4.4, op: 0.6 });
    s += dropTop(fl);
    s += T('THE ORIGINAL', 36, 214, { f: 'head', s: 120, tl: 620, c: INK });
    s += T('NEVER LEFT', 36, 322, { f: 'head', s: 120, tl: 519, c: INK });
    s += T('THE CHAT.', 36, 432, { f: 'head', s: 124, tl: 459, c: '#fff', sc: INK, sw: 9, ex: 7, exc: INK });
    // group-chat window holding the pack
    s += `<g transform="rotate(3 570 680)"><rect x="372" y="446" width="400" height="476" rx="26" fill="${INK}" transform="translate(9 9)"/><rect x="372" y="446" width="400" height="476" rx="26" fill="#fff" stroke="${INK}" stroke-width="5"/>`;
    s += `<path d="M372,500 V472 Q372,446 398,446 H746 Q772,446 772,472 V500Z" fill="${INK}"/>${GP.mascotBadge('makku', 404, 473, 18, { bg: C.yellow, sw: 3, dy: 128 })}${GP.pix('THE GULLY GANG', 430, 463, 2, C.cream)}<circle cx="748" cy="473" r="7" fill="${C.green}"/>`;
    s += pack(fl, 432, 510, 0.84) + GP.pix('SEEN BY 4', 752, 896, 1.8, '#8A8290', { a: 'end' }) + `</g>`;
    s += mas('makku', -26, 596, 1.3, 'cool');
    s += GP.bubble(34, 478, 296, 78, ['ORIGINAL HOON,', 'COPY NAHI.'], { tail: 'bl', s: 28, lh: 29, shadow: true, r: -4 });
    s += GP.sparkle(612, 292, 18, '#fff', { sc: INK, sw: 3 }) + GP.sparkle(730, 392, 12, '#fff', { sc: INK, sw: 2.5 });
    s += GP.puff(340, 910, 22, { outline: 2.6, roast: true, seed: 4 }) + GP.puff(300, 930, 16, { outline: 2.4, roast: true, seed: 6 });
    s += dropFoot(fl);
    return dropSVG(fl, s, 'THE ORIGINAL NEVER LEFT THE CHAT.');
  }

  function dropPeri() {
    const fl = GP.flavour('peri');
    let s = `<rect width="800" height="1000" fill="${C.orange}"/>` + rays(400, 460, 24, 1000, C.red, { op: 0.32 });
    s += flames(-20, 980, 840, 7, 330, C.red, 7, { sc: INK, sw: 5 }) + flames(-10, 990, 820, 9, 170, C.yellow, 11);
    s += hazard(400, 196, 1100, -12, 'HOT DROP * MILD NOT INVITED * ', { px: 2.4 });
    s += pack(fl, 196, 176, 1.12, -8);
    s += mas('tadka', 486, 296, 1.12, 'spicy');
    s += hazard(520, 666, 900, 9, 'CAUTION * CONTENTS LOUD * ', { px: 2.4 });
    s += GP.icon('chili', 60, 560, 5, { '#': C.red, g: '#2FB24C', sh: INK }) + GP.icon('flame', 680, 200, 5, { '#': C.red, a: C.yellow, sh: INK });
    s += dropTop(fl, { r: -4 });
    s += T('MILD WAS', 40, 822, { f: 'head', s: 148, tl: 550, c: C.yellow, sc: INK, sw: 10, ex: 8, exc: INK });
    s += T('NEVER INVITED.', 40, 924, { f: 'head', s: 128, tl: 720, c: '#fff', sc: INK, sw: 10, ex: 8, exc: INK });
    s += dropFoot(fl);
    return dropSVG(fl, s, 'MILD WAS NEVER INVITED.');
  }

  function dropCream() {
    const fl = GP.flavour('cream'), hz = 650;
    let s = `<rect width="800" height="${hz}" fill="${C.green}"/>` + GP.halftone(0, 80, 800, hz - 80, 14, '#fff', { dir: 'up', max: 4.2, op: 0.5 });
    s += `<circle cx="400" cy="540" r="246" fill="${C.cream}" stroke="${INK}" stroke-width="5"/>` + GP.halftone(160, 300, 480, 340, 11, C.green, { dir: 'radial', max: 3.4, op: 0.5 });
    s += `<rect y="${hz}" width="800" height="${1000 - hz}" fill="${INK}"/>`;
    let g = '';
    for (let i = 1; i < 9; i++) { const y = hz + Math.pow(i / 8, 1.8) * 300; g += `M0,${f(y)}H800`; }
    for (let i = -8; i <= 8; i++) g += `M400,${hz}L${400 + i * 110},1000`;
    s += `<path d="${g}" stroke="${C.green}" stroke-width="2" opacity=".55"/><path d="M0,${hz}H800" stroke="${C.green}" stroke-width="4" filter="url(#gp-glow)"/>`;
    s += dropTop(fl, { bg: C.cream });
    s += T('LOW-KEY.', 400, 250, { f: 'head', s: 196, tl: 679, a: 'middle', c: INK });
    s += GP.pix('AFK? NEVER. JUST CHILLING.', 400, 276, 2.6, INK, { a: 'middle' });
    s += pack(fl, 196, 318, 1.0);
    s += mas('chillu', 508, 528, 1.04, 'chill');
    s += GP.icon('leaf', 92, 420, 5, { '#': '#1FA34A', g: INK }) + GP.icon('leaf', 706, 380, 4, { '#': '#1FA34A', g: INK });
    [[90, 600, 3], [748, 452, 5]].forEach(([x, y, sd]) => (s += GP.puff(x, y, 26, { outline: 2.6, roast: true, dust: fl.dust, seed: sd })));
    s += T('HIGH CRUNCH.', 400, 922, { f: 'head', s: 134, tl: 700, a: 'middle', c: C.green });
    s += dropFoot(fl);
    return dropSVG(fl, s, 'LOW-KEY. HIGH CRUNCH.');
  }

  function dropCheese() {
    const fl = GP.flavour('cheese');
    let s = `<rect width="800" height="1000" fill="${C.purple}"/>` + GP.halftone(0, 0, 800, 1000, 16, C.violet, { dir: 'radial', max: 5, op: 0.4 });
    s += `<path d="M40,-20 L200,-20 L560,860 L280,860Z" fill="${C.gold}" opacity=".18"/><path d="M780,-20 L640,-20 L300,860 L560,860Z" fill="${C.gold}" opacity=".14"/>`;
    s += `<ellipse cx="430" cy="872" rx="330" ry="66" fill="${INK}"/><ellipse cx="430" cy="856" rx="330" ry="66" fill="${C.gold}" stroke="${INK}" stroke-width="5"/><ellipse cx="430" cy="852" rx="290" ry="50" fill="none" stroke="${INK}" stroke-width="2" stroke-dasharray="3 9"/>`;
    s += pack(fl, 286, 430, 0.95, 3);
    s += GP.scatter(40, 300, 720, 420, 12, 9, (x, y, rnd, i) => (i % 2 ? GP.icon('cheese', f(x), f(y), 3, { '#': C.gold, h: '#E08600' }) : GP.star(f(x), f(y), 9, C.yellow, { sc: INK, sw: 2.5 })));
    s += dropTop(fl, { bg: C.gold });
    s += T('SAY CHEESE.', 40, 236, { f: 'head', s: 150, tl: 696, c: 'url(#gp-gold)', sc: INK, sw: 9, ex: 8, exc: INK });
    s += T('LOUDER.', 642, 290, { f: 'head', s: 188, tl: 590, c: C.orange, sc: INK, sw: 10, ex: 7, exc: INK, r: 90 });
    s += waves(600, 330, 30, 3, -150, -100, '#fff', { w: 6, gap: 22 });
    s += mas('dhamaka', -40, 568, 1.32, 'hype');
    s += GP.bubble(32, 470, 290, 64, ['VOLUME BADHAO!'], { tail: 'br', s: 34, shadow: true, r: -5, fill: C.yellow });
    s += dropFoot(fl);
    return dropSVG(fl, s, 'SAY CHEESE. LOUDER.');
  }

  function dropMint() {
    const fl = GP.flavour('mint');
    let s = `<rect width="800" height="1000" fill="${C.bottle}"/><path d="M0,1000 L0,780 L800,330 L800,1000Z" fill="${C.lime}"/>` + GP.halftone(0, 330, 800, 670, 14, C.bottle, { dir: 'up', max: 4, op: 0.28 });
    s += GP.scatter(20, 90, 760, 300, 10, 21, (x, y, rnd) => GP.icon('leaf', f(x), f(y), 2.6 + rnd() * 2, { '#': '#2FCB5F', g: C.bottle }));
    s += dropTop(fl, { bg: C.lime });
    s += T('MINT CONDITION.', 36, 204, { f: 'head', s: 112, tl: 724, c: C.lime, sc: INK, sw: 8, ex: 7, exc: INK });
    s += T('MASALA ATTITUDE.', 36, 302, { f: 'head', s: 100, tl: 716, c: '#fff', sc: INK, sw: 8, ex: 7, exc: INK });
    // collector slab
    s += `<g transform="rotate(-5 260 640)"><rect x="80" y="348" width="372" height="590" rx="22" fill="${INK}" transform="translate(10 10)"/><rect x="80" y="348" width="372" height="590" rx="22" fill="#DFF5E6" stroke="${INK}" stroke-width="5"/>`;
    s += `<rect x="96" y="364" width="340" height="88" rx="10" fill="${C.lime}" stroke="${INK}" stroke-width="3"/>${T('GULLY POP', 112, 398, { f: 'sign', s: 26, c: INK })}${GP.pix('NO.05 MINT MASALA', 113, 412, 1.8, INK)}${GP.pix('GRADE: MINT', 113, 430, 1.8, INK)}`;
    s += `<rect x="352" y="378" width="70" height="60" rx="6" fill="${INK}"/>${GP.pix('05', 387, 386, 3.4, C.lime, { a: 'middle' })}${GP.pix('OF 05', 387, 418, 1.4, C.cream, { a: 'middle' })}`;
    s += `<rect x="96" y="466" width="340" height="456" rx="12" fill="#BFE8CC" stroke="${INK}" stroke-width="2"/>${pack(fl, 106, 470, 1)}<path d="M120,486 L170,486 L110,560Z" fill="#fff" opacity=".35"/></g>`;
    s += mas('jugaad', 440, 556, 1.4, 'smooth');
    s += `<g transform="rotate(-12 690 470)"><circle cx="690" cy="470" r="62" fill="${C.lime}" stroke="${INK}" stroke-width="4"/><circle cx="690" cy="470" r="52" fill="none" stroke="${INK}" stroke-width="1.5" stroke-dasharray="4 4"/>${T('JUGAAD', 690, 466, { f: 'sign', s: 22, a: 'middle', c: INK })}${T('APPROVED', 690, 490, { f: 'pixel', s: 14, a: 'middle', c: INK })}</g>`;
    s += dropFoot(fl);
    return dropSVG(fl, s, 'MINT CONDITION. MASALA ATTITUDE.');
  }

  /* ================= 12.4 THE CRUNCH ================= */
  function crunchHero() {
    const W = 800, H = 1000, X = 430, Y = 610, R = 360, bg = GP.uid('cbg');
    let s = `<defs>${radG(bg, [[0, '#3C2615'], [0.55, '#1A1012'], [1, '#08060B']], 0.45, 0.45, 0.8)}</defs><rect width="${W}" height="${H}" fill="url(#${bg})"/>`;
    s += `<path d="M-40,0 L300,0 L860,760 L860,1000 L520,1000Z" fill="#FFE2B0" opacity=".07" filter="url(#gp-blur12)"/>`;
    s += `<g filter="url(#gp-blur2)" opacity=".6">${GP.puff(300, 236, 20, { roast: true, seed: 5 })}${GP.puff(520, 200, 14, { roast: true, seed: 7 })}${GP.puff(170, 410, 16, { roast: true, seed: 9 })}</g>`;
    s += macroPuff(X, Y, R, 77);
    // crack + crumbs + sound
    s += crack([[752, 392], [704, 420], [712, 452], [664, 470], [656, 508], [610, 522], [596, 560], [560, 572]], 15);
    s += crack([[704, 420], [672, 402], [650, 372], [632, 366]], 5) + crack([[664, 470], [628, 494], [614, 520]], 4) + crack([[656, 508], [672, 540], [664, 572]], 3.5);
    s += GP.arrow(752, 382, 788, 344, '#fff', { w: 3, bend: 0.1, head: 0 }) + crumb(766, 360, 11, 3) + crumb(792, 322, 7, 5) + crumb(748, 330, 6, 8) + crumb(784, 400, 5, 11);
    s += waves(728, 404, 54, 4, -95, -5, C.yellow, { w: 9, gap: 36 });
    s += specks(560, 250, 240, 260, 36, 4, ['#FFF6E0', '#fff', '#F3D9A6']) + specks(610, 300, 190, 200, 16, 9, [C.orange, '#C7231A'], { max: 5 });
    s += `<g filter="url(#gp-blur2)">${specks(80, 180, 640, 160, 24, 13, ['#FFF6E0', '#F3D9A6'], { max: 7 })}</g>`;
    // floating puffs: sharp, motion, depth of field
    s += `<g filter="url(#gp-shadow)">${GP.puff(112, 360, 42, { roast: true, seed: 21 })}</g>`;
    s += `<path d="M600,196 H460 M610,214 H500 M596,178 H520" stroke="#FFF6E0" stroke-width="4" stroke-linecap="round" opacity=".35"/><g filter="url(#gp-motion)">${GP.puff(630, 196, 30, { roast: true, seed: 23 })}</g>`;
    s += `<g filter="url(#gp-blur12)">${GP.puff(800, 700, 96, { roast: true, seed: 27 })}</g>`;
    s += `<g filter="url(#gp-blur12)" opacity=".95">${GP.puff(46, 930, 140, { roast: true, seed: 29 })}</g>`;
    // type + UI
    s += T('SMALL PUFF.', 38, 140, { f: 'head', s: 104, tl: 482, c: C.cream });
    s += GP.pix('CRUNCH METER', 42, 166, 2.4, C.cream);
    const mc = [C.green, C.green, C.green, C.lime, C.lime, C.yellow, C.yellow, C.gold, C.orange, C.red];
    mc.forEach((c, i) => (s += `<rect x="${42 + i * 22}" y="${f(222 - (10 + i * 3.6))}" width="16" height="${f(10 + i * 3.6)}" fill="${c}"/>`));
    s += GP.pix('MAX', 270, 204, 2.6, C.red);
    s += GP.logoAt('compact', 594, 36, 172, { face: C.yellow, pop: C.orange }) + GP.icon('note', 640, 92, 3, { '#': C.yellow }) + GP.pix('SOUND ON', 674, 96, 2, C.cream);
    s += T('BIG CRUNCH.', 400, 958, { f: 'head', s: 156, tl: 724, a: 'middle', c: C.yellow, sc: INK, sw: 10, ex: 7, exc: INK });
    s += grain(W, H, 0.22);
    return GP.svg(W, H, s, { label: 'The Crunch hero poster: one giant macro-lit makhana fills a dark studio frame, cracking at its edge with crumbs and yellow sound waves flying off, blurred puffs and seasoning around it, SMALL PUFF above and BIG CRUNCH below.' });
  }

  function crunchSquare() {
    const W = 800, H = 800, X = 400, Y = 400, fl = GP.flavour('peri'), bg = GP.uid('csq');
    let s = `<defs>${radG(bg, [[0, '#FF7A2E'], [0.7, C.orange], [1, '#B3140F']], 0.5, 0.5, 0.75)}</defs><rect width="${W}" height="${H}" fill="url(#${bg})"/>`;
    let bars = '';
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * PI2, e = Math.abs(Math.sin(i * 0.61) * Math.cos(i * 0.23)), len = 16 + e * 66 + (i % 12 === 3 ? 20 : 0), r0 = 250;
      bars += `M${f(X + Math.cos(a) * r0)},${f(Y + Math.sin(a) * r0)}L${f(X + Math.cos(a) * (r0 + len))},${f(Y + Math.sin(a) * (r0 + len))}`;
    }
    s += `<path d="${bars}" stroke="${INK}" stroke-width="9" stroke-linecap="round" transform="translate(4 5)"/><path d="${bars}" stroke="${C.yellow}" stroke-width="7" stroke-linecap="round"/>`;
    s += GP.ring(X, Y, 374, 'SMALL PUFF + BIG CRUNCH + '.repeat(4), { s: 19, c: INK, ls: 7.6 });
    s += macroPuff(X, Y, 226, 91, { dust: '#C7231A', dustN: 260, lx: 0.32, ly: 0.28 });
    s += specks(120, 120, 560, 560, 70, 31, ['#C7231A', '#8A1E0E', C.yellow], { min: 3, max: 9 }).replace(/<rect/g, '<rect opacity=".9"');
    [[118, 150, 22, 3], [690, 610, 26, 7], [120, 640, 18, 9]].forEach(([x, y, r, sd]) => (s += fly(x, y, r, X, Y, { seed: sd, dust: fl.dust, tc: C.yellow })));
    s += GP.logoAt('compact', 26, 26, 150, { face: C.yellow, pop: '#fff' }) + GP.icon('note', 690, 28, 3, { '#': INK }) + GP.pix('ON', 728, 34, 2.4, INK);
    s += GP.pix('NO.02 PERI PERI', 774, 760, 2.2, INK, { a: 'end' });
    return GP.svg(W, H, s, { label: 'The Crunch 1:1 post: a macro peri peri makhana at the centre of a circular audio-visualiser of yellow bars, ringed by the words SMALL PUFF BIG CRUNCH, with chilli seasoning flying outward.' });
  }

  function crunchStory() {
    const W = 540, H = 960, bg = GP.uid('cst'), vm = GP.uid('vm');
    let s = `<defs>${radG(bg, [[0, '#2E1C12'], [1, '#08060B']], 0.5, 0.55, 0.75)}<filter id="${vm}" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="0 7"/></filter></defs><rect width="${W}" height="${H}" fill="url(#${bg})"/>`;
    [[96, 120, 30, 3], [430, 70, 38, 5], [300, 200, 22, 7], [170, 330, 18, 9], [470, 330, 26, 11]].forEach(([x, y, r, sd]) =>
      (s += `<path d="M${x},${y - r * 1.2}V${y - r * 4}M${x - r * 0.5},${y - r}V${y - r * 2.8}M${x + r * 0.5},${y - r}V${y - r * 2.8}" stroke="#FFF6E0" stroke-width="3" stroke-linecap="round" opacity=".3"/><g filter="url(#${vm})">${GP.puff(x, y, r, { roast: true, seed: sd })}</g>`));
    s += T('SMALL', 270, 270, { f: 'head', s: 150, tl: 330, a: 'middle', c: C.cream });
    s += T('PUFF.', 270, 400, { f: 'head', s: 150, tl: 320, a: 'middle', c: C.cream });
    // oscilloscope line with a spike at the bite
    const cy = 590, pts = [];
    for (let x = 0; x <= W; x += 6) {
      const d = Math.abs(x - 270), env = Math.exp(-(d * d) / 9000);
      pts.push([x, cy + Math.sin(x * 0.21) * (6 + 150 * env) * (x % 12 ? 1 : -1)]);
    }
    const line = `M${pts.map((p) => `${f(p[0])},${f(p[1])}`).join('L')}`;
    s += `<path d="${line}" fill="none" stroke="${C.yellow}" stroke-width="8" opacity=".35" filter="url(#gp-blur2)"/><path d="${line}" fill="none" stroke="${C.yellow}" stroke-width="3.5" stroke-linejoin="round"/>`;
    s += macroPuff(270, cy, 118, 55, { shadow: true });
    s += crack([[364, 506], [330, 530], [336, 554], [304, 568], [296, 598], [272, 606]], 9) + crumb(372, 492, 7, 3) + crumb(390, 470, 5, 7) + crumb(360, 466, 4, 9);
    s += waves(352, 512, 40, 3, -95, -10, C.yellow, { w: 7, gap: 26 });
    s += specks(330, 430, 180, 120, 22, 5, ['#FFF6E0', '#fff']);
    s += T('BIG', 270, 806, { f: 'head', s: 140, tl: 210, a: 'middle', c: C.yellow, sc: INK, sw: 8, ex: 6, exc: INK });
    s += T('CRUNCH.', 270, 912, { f: 'head', s: 124, tl: 470, a: 'middle', c: C.yellow, sc: INK, sw: 8, ex: 6, exc: INK });
    s += GP.icon('note', 210, 88, 3, { '#': C.yellow }) + GP.pix('SOUND ON', 246, 92, 2.4, C.cream);
    s += grain(W, H, 0.2);
    return GP.svg(W, H, s, { label: 'The Crunch 9:16 reel cover: makhana falling with vertical motion blur, then a macro puff cracking on a yellow oscilloscope line that spikes at the crunch, SMALL PUFF above and BIG CRUNCH below.' });
  }

  /* ================= 12.5 STREET CULTURE ================= */
  const limited = (x, y, r, col = C.red) => `<g transform="rotate(${r} ${x} ${y})"><rect x="${x - 112}" y="${y - 30}" width="224" height="60" fill="none" stroke="${col}" stroke-width="5"/><rect x="${x - 104}" y="${y - 22}" width="208" height="44" fill="none" stroke="${col}" stroke-width="2"/>${T('LIMITED RUN', x, y + 12, { f: 'sign', s: 30, a: 'middle', c: col })}</g>`;
  const crop = (W, H) => {
    let d = '';
    [[24, 24, 1, 1], [W - 24, 24, -1, 1], [24, H - 24, 1, -1], [W - 24, H - 24, -1, -1]].forEach(([x, y, sx, sy]) => (d += `M${x - sx * 16},${y}h${sx * 10}M${x},${y - sy * 16}v${sy * 10}`));
    return `<path d="${d}" stroke="${INK}" stroke-width="1.5"/>`;
  };

  function streetSpec() {
    const W = 800, H = 1000;
    let s = `<rect width="${W}" height="${H}" fill="#F1EEE7"/><rect width="${W}" height="${H}" fill="url(#gp-grid)" opacity=".6"/>` + crop(W, H);
    const px = (t, x, y, sz, c = INK, a = 'start') => T(t, x, y, { f: 'pixel', s: sz, c, a });
    s += px('GULLY POP / SEASON 01 / CAPSULE', 44, 60, 17) + px('SERIAL 001/[RUN]', 760, 60, 17, INK, 'end');
    s += T('DROP 001', 38, 196, { f: 'head', s: 172, tl: 581, c: INK });
    s += T('GULLY GANG CAPSULE', 42, 252, { f: 'head', s: 54, tl: 434, c: C.orange });
    s += T('गली गैंग', 500, 252, { f: 'desi', s: 40, c: INK });
    s += limited(652, 112, -9);
    // lineup
    s += `<rect x="40" y="282" width="720" height="306" fill="#E6E1D6" stroke="${INK}" stroke-width="2"/>` + GP.halftone(40, 282, 720, 306, 12, INK, { dir: 'up', max: 2.2, op: 0.18 });
    GP.MASCOT_IDS.forEach((id, i) => {
      const fl = GP.flavour(id), cx = 112 + i * 144, m = GP.M[id];
      s += `<ellipse cx="${cx}" cy="${f(520)}" rx="58" ry="9" fill="${INK}" opacity=".18"/>` + mas(id, cx - 77, 352, 0.64, Object.keys(m.exprs)[0]);
      s += px(`GG-0${i + 1}`, cx, 552, 16, INK, 'middle') + px(m.name, cx, 567, 12, INK, 'middle');
      s += `<rect x="${cx - 26}" y="572" width="52" height="8" fill="${fl.bg}" stroke="${INK}" stroke-width="1.5"/>`;
    });
    s += px('FIG. A - THE LINE-UP', 48, 302, 12);
    // size chart
    const rows = [['SIZE', 'NET WT.', 'FITS'], ['POCKET', '[XX] G', '1 HUNGRY GAMER'], ['REGULAR', '[XX] G', 'THE GROUP CHAT'], ['PARTY', '[XX] G', 'THE WHOLE GULLY']];
    s += T('SIZE CHART', 40, 640, { f: 'head', s: 34, c: INK });
    rows.forEach((r, j) => {
      const y = 654 + j * 34;
      s += `<rect x="40" y="${y}" width="420" height="34" fill="${j ? '#fff' : INK}" stroke="${INK}" stroke-width="2"/>`;
      [[52, r[0]], [168, r[1]], [262, r[2]]].forEach(([x, t]) => (s += px(t, x, y + 23, 14, j ? INK : C.cream)));
    });
    // spec list
    const spec = [['ITEM', 'GULLY GANG CAPSULE'], ['CONTENTS', 'ROASTED MAKHANA'], ['ORIGIN', 'THE POND'], ['COLOURWAYS', '05'], ['FINISH', 'LOUD'], ['CARE', 'SHARE RARELY.']];
    s += T('SPEC', 492, 640, { f: 'head', s: 34, c: INK });
    spec.forEach(([k, v], j) => (s += px(k, 492, 676 + j * 22, 11, '#7A7280') + px(v, 610, 676 + j * 22, 11)));
    // swatches
    GP.F.forEach((fl, i) => (s += `<rect x="${492 + i * 52}" y="800" width="44" height="44" fill="${fl.bg}" stroke="${INK}" stroke-width="2.5"/>${px(fl.no, 514 + i * 52, 838, 12, fl.id === 'classic' || fl.id === 'cream' ? INK : '#fff', 'middle')}`));
    s += GP.arrow(118, 826, 92, 598, INK, { w: 3, bend: -0.2 }) + T('fits the whole gang', 112, 862, { f: 'tag', s: 34, c: C.pink, r: -3 });
    s += GP.tape(560, 268, 110, 12, 'rgba(255,232,26,.75)') + GP.tape(686, 590, 90, 14, 'rgba(255,62,143,.6)');
    s += GP.barcode(44, 900, 150, 34, 33) + px('FROM THE POND TO THE GULLY', 224, 926, 16) + px('@GULLYPOP.IN', 224, 948, 16);
    s += GP.logoAt('mono', 618, 868, 140, { ink: INK, knock: '#F1EEE7' });
    return GP.svg(W, H, s, { label: 'Street Culture poster 1, DROP 001 GULLY GANG CAPSULE: a streetwear product sheet with the five mascots lined up as items GG-01 to GG-05, a size chart, spec list, colourway swatches, a LIMITED RUN stamp, barcode and serial.' });
  }

  function streetDeck() {
    const W = 800, H = 1000, cx = 420, cy = 520, dw = 300, dh = 880, did = GP.uid('deck');
    let s = `<rect width="${W}" height="${H}" fill="#8E8983"/>` + grain(W, H, 0.5);
    s += `<g opacity=".5">${T('gully', 120, 230, { f: 'tag', s: 120, c: '#6E6A65', r: -14 })}${T('pop', 600, 860, { f: 'tag', s: 130, c: '#6E6A65', r: -10 })}</g>`;
    s += GP.spray(150, 760, 120, C.green, { op: 0.55 }) + GP.spray(660, 220, 110, C.pink, { op: 0.5 });
    const deckD = `M${cx - dw / 2},${cy - dh / 2 + dw / 2} A${dw / 2},${dw / 2} 0 0,1 ${cx + dw / 2},${cy - dh / 2 + dw / 2} V${cy + dh / 2 - dw / 2} A${dw / 2},${dw / 2} 0 0,1 ${cx - dw / 2},${cy + dh / 2 - dw / 2}Z`;
    let deck = `<path d="${deckD}" fill="${C.pink}"/>`;
    deck += GP.halftone(cx - dw / 2, cy - dh / 2, dw, dh, 12, C.purple, { dir: 'up', max: 4, op: 0.45 });
    deck += GP.checker(cx - dw / 2, cy - 250, dw, 24, 12, INK, '#fff');
    deck += flames(cx - dw / 2, cy + dh / 2 - 40, dw, 5, 150, C.orange, 3, { sc: INK, sw: 4 }) + flames(cx - dw / 2, cy + dh / 2 - 20, dw, 6, 80, C.yellow, 5);
    deck += `<g transform="rotate(-90 ${cx} ${cy + 20})">${T('GULLY POP', cx, cy + 56, { f: 'sign', s: 96, a: 'middle', c: C.yellow, sc: INK, sw: 8, ex: 6, exc: INK, tl: 470 })}</g>`;
    deck += GP.mascotBadge('makku', cx, cy - 330, 96, { bg: C.yellow, pattern: 'gp-ht-ink', sw: 6, dy: 122 });
    [cy - dh / 2 + 120, cy + dh / 2 - 120].forEach((y) => [[-24, -18], [24, -18], [-24, 18], [24, 18]].forEach(([dx, dy]) => (deck += `<circle cx="${cx + dx}" cy="${y + dy}" r="5" fill="#ccc" stroke="${INK}" stroke-width="2"/>`)));
    s += `<g transform="rotate(9 ${cx} ${cy})"><path d="${deckD}" fill="${INK}" transform="translate(12 12)"/><defs><clipPath id="${did}"><path d="${deckD}"/></clipPath></defs><g clip-path="url(#${did})">${deck}</g><path d="${deckD}" fill="none" stroke="${INK}" stroke-width="6"/></g>`;
    // sticker bomb
    const st = (x, y, w, h, r, fill, inner) => GP.sticker(x, y, w, h, inner, { fill, r, rad: 10 });
    s += st(70, 330, 190, 56, -10, C.yellow, T('POP KARO!', 165, 370, { f: 'sign', s: 30, a: 'middle', c: INK }));
    s += st(560, 380, 200, 50, 8, INK, GP.pix('PHOOL ATTITUDE', 660, 398, 2.2, C.yellow, { a: 'middle' }));
    s += st(520, 610, 116, 116, -6, C.orange, GP.mascotBadge('tadka', 578, 668, 50, { bg: C.orange, ring: false, dy: 112 }));
    s += st(110, 520, 110, 110, 12, C.green, GP.mascotBadge('chillu', 165, 575, 48, { bg: C.green, ring: false, dy: 118 }));
    s += st(590, 760, 150, 64, -14, C.lime, T('गली पॉप', 665, 806, { f: 'desi', s: 36, a: 'middle', c: C.bottle }));
    s += st(300, 120, 96, 96, 18, C.purple, GP.icon('heart', 318, 142, 6.6, { '#': C.pink }));
    s += st(456, 470, 148, 42, 20, '#fff', GP.pix('@GULLYPOP.IN', 530, 486, 1.6, INK, { a: 'middle' }));
    s += st(250, 640, 96, 96, -20, C.gold, GP.mascotBadge('dhamaka', 298, 688, 42, { bg: C.gold, ring: false, dy: 118 }));
    s += st(34, 60, 290, 54, -4, INK, GP.pix('DROP 002 - DECK', 179, 80, 2.4, C.cream, { a: 'middle' }));
    s += limited(640, 70, 6, C.yellow) + GP.pix('SERIAL 002/', 560, 118, 2, C.cream) + T('[RUN]', 698, 132, { f: 'pixel', s: 16, c: C.cream });
    s += T('Snack loud.', 40, 930, { f: 'tag', s: 118, c: C.yellow, sc: INK, sw: 10, ex: 5, exc: INK, r: -8 });
    return GP.svg(W, H, s, { label: 'Street Culture poster 2, DROP 002 DECK: a hot-pink GULLY POP skate deck with Makku and flames, sticker-bombed with POP KARO, PHOOL ATTITUDE, mascot stickers and a LIMITED RUN stamp on concrete, with a yellow graffiti tag reading Snack loud.' });
  }

  function streetArcade() {
    const W = 800, H = 1000, scr = GP.uid('scr'), sc = GP.uid('sclip');
    let s = `<defs>${radG(scr, [[0, '#2A2342'], [1, '#0B0814']], 0.5, 0.45, 0.7)}<clipPath id="${sc}"><rect x="150" y="270" width="500" height="430" rx="26"/></clipPath></defs>`;
    s += `<rect width="${W}" height="${H}" fill="#1B1030"/><rect width="${W}" height="${H}" fill="url(#gp-grid)" opacity=".5"/>`;
    s += GP.spray(90, 420, 120, C.pink, { op: 0.5 }) + GP.spray(720, 760, 120, C.green, { op: 0.45 });
    // cabinet
    s += `<path d="M110,130 L690,130 L716,240 L716,1010 L84,1010 L84,240Z" fill="${INK}" transform="translate(12 10)"/><path d="M110,130 L690,130 L716,240 L716,1010 L84,1010 L84,240Z" fill="${C.purple}" stroke="${INK}" stroke-width="6"/>`;
    s += `<rect x="120" y="140" width="560" height="96" fill="${C.yellow}" stroke="${INK}" stroke-width="5"/>` + GP.pix('WALL OF FAME', 146, 166, 5.6, C.pink, { sh: INK, shd: 4 });
    s += `<rect x="132" y="252" width="536" height="466" rx="34" fill="${INK}"/><rect x="150" y="270" width="500" height="430" rx="26" fill="url(#${scr})"/>`;
    let t = GP.pix('HIGH SCORES', 400, 296, 3.4, C.yellow, { a: 'middle' }) + GP.pix('RANK  NAME      SCORE', 184, 346, 2, C.cream);
    const sco = [['1ST', 'makku', '999990'], ['2ND', 'dhamaka', '987650'], ['3RD', 'tadka', '970120'], ['4TH', 'jugaad', '955555'], ['5TH', 'chillu', '000000']];
    sco.forEach(([r, id, sc0], i) => {
      const y = 386 + i * 56, c = ON_INK[GP.M[id].flavour];
      t += GP.pix(r, 184, y, 2.6, c) + GP.mascotBadge(id, 278, y + 9, 21, { bg: c, sw: 2.5, dy: 124 }) + GP.pix(GP.M[id].name, 310, y, 2.6, c) + GP.pix(sc0, 616, y, 2.6, c, { a: 'end' });
    });
    t += GP.pix('CHILLU WAS AFK', 400, 676, 1.8, '#8A8290', { a: 'middle' });
    s += `<g clip-path="url(#${sc})">${t}${scan(800, 1000, 0.6)}<rect x="150" y="270" width="500" height="430" fill="url(#gp-ht-white)" opacity=".04"/></g>`;
    s += `<path d="M180,290 Q300,276 420,286" stroke="#fff" stroke-width="5" opacity=".12" fill="none" stroke-linecap="round"/>`;
    // control panel
    s += `<path d="M84,740 L716,740 L760,850 L40,850Z" fill="${C.pink}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>`;
    s += `<rect x="226" y="770" width="12" height="44" fill="${INK}"/><circle cx="232" cy="768" r="22" fill="${C.red}" stroke="${INK}" stroke-width="4"/><circle cx="225" cy="761" r="6" fill="#fff" opacity=".6"/><ellipse cx="232" cy="818" rx="34" ry="10" fill="${INK}"/>`;
    [[430, 792, C.yellow], [490, 778, C.green], [550, 792, C.sky], [610, 778, C.orange]].forEach(([x, y, c]) => (s += `<ellipse cx="${x}" cy="${y + 6}" rx="22" ry="12" fill="${INK}"/><ellipse cx="${x}" cy="${y}" rx="22" ry="12" fill="${c}" stroke="${INK}" stroke-width="4"/>`));
    s += `<rect x="300" y="880" width="200" height="74" rx="8" fill="${INK}"/><rect x="384" y="896" width="32" height="42" rx="4" fill="${C.red}"/><rect x="396" y="902" width="8" height="30" fill="${INK}"/>` + GP.pix('INSERT COIN', 400, 966, 2.6, C.yellow, { a: 'middle' });
    s += GP.icon('coin', 520, 890, 5, { '#': C.gold, sh: INK }) + GP.pix('1 COIN : 1 POP', 120, 894, 2, C.cream) + GP.pix('DROP 003', 120, 920, 2.6, C.yellow) + GP.pix('LIMITED RUN', 568, 930, 2, C.cream) + GP.pix('SERIAL 003/', 568, 952, 1.6, C.cream) + T('[RUN]', 678, 963, { f: 'pixel', s: 13, c: C.cream });
    // characters crashing the poster
    s += mas('dhamaka', 548, -36, 0.86, 'hype');
    s += `<g transform="rotate(12 712 290)">${GP.burst(712, 290, 78, 14, C.yellow, { seed: 4, inner: 0.72, sc: INK, sw: 4 })}${T('NEW', 712, 286, { f: 'sign', s: 26, a: 'middle', c: INK })}${T('HI-SCORE!', 712, 310, { f: 'sign', s: 16, a: 'middle', c: C.red })}</g>`;
    s += mas('tadka', -60, 560, 0.98, 'rage') + GP.bubble(8, 452, 156, 54, ['REMATCH!'], { tail: 'bl', s: 30, shadow: true, r: -8 });
    s += GP.icon('star', 40, 60, 5, { '#': C.yellow, sh: INK });
    return GP.svg(W, H, s, { label: 'Street Culture poster 3, DROP 003 WALL OF FAME: an arcade cabinet whose CRT screen lists high scores for the five mascots, Makku on top and Chillu AFK at zero, with Dhamaka bursting over the marquee shouting NEW HI-SCORE and Tadka demanding a REMATCH, INSERT COIN and LIMITED RUN on the control panel.' });
  }

  /* ================= 12.0 overview: hashtag sheet ================= */
  function tagSheet() {
    const W = 1000, H = 380;
    let s = `<rect width="${W}" height="${H}" fill="${C.orange}"/>` + GP.halftone(0, 0, W, H, 14, INK, { dir: 'right', max: 3.4, op: 0.18 });
    s += GP.pix('CORE TAGS - ALWAYS ON', 32, 20, 2.4, INK) + GP.pix('ONE PER CAMPAIGN', 32, 178, 2.4, INK);
    [['#PopKaro', C.yellow, 34, -3, 0], ['#GullyPop', '#fff', 358, 2, 0], ['#PhoolAttitude', C.purple, 682, -2, 262]].forEach(([t, bg, x, r, tl]) =>
      (s += GP.sticker(x, 48, 284, 86, T(t, x + 142, 110, { f: 'head', s: 56, a: 'middle', c: bg === C.purple ? C.yellow : INK, w: 70, tl: tl || undefined }), { fill: bg, r, rad: 14 })));
    const small = [['01', '#Player5HasEntered', C.cream], ['02', '#BornInAPond', C.green, 16], ['03', '#FlavourDrop', C.cream], ['04', '#SmallPuffBigCrunch', C.yellow], ['05', '#GullyGang', C.cream]];
    let x = 34, y = 208;
    small.forEach(([n, t, bg, xw = 0], i) => {
      const w = t.length * 15.4 + 74 + xw; // xw: extra room for tags heavy in wide capitals
      if (x + w > W - 30) { x = 34; y += 86; }
      s += GP.sticker(x, y, w, 54, `<rect x="${x + 10}" y="${y + 12}" width="40" height="30" rx="6" fill="${INK}"/>${GP.pix(n, x + 30, y + 20, 2, bg === C.cream ? C.yellow : bg, { a: 'middle' })}${T(t, x + 62, y + 37, { f: 'body', s: 27, wt: 800, c: INK })}`, { fill: bg, r: i % 2 ? 2 : -2, rad: 27 });
      x += w + 22;
    });
    return GP.svg(W, H, s, { label: 'Campaign hashtag stickers: core tags PopKaro, GullyPop and PhoolAttitude, plus one tag per campaign: 01 Player5HasEntered, 02 BornInAPond, 03 FlavourDrop, 04 SmallPuffBigCrunch, 05 GullyGang.' });
  }

  /* ================= section ================= */
  GP.sections.campaign = function (el) {
    const plan = [
      ['01', 'THE ARRIVAL', 'Tease + reveal', 'Week 1', 'Announce the brand and the gang in one loud hit. Make GULLY POP impossible to miss.', 'YOUR SNACK GAME IS ABOUT TO CHANGE.', 'OOH billboards, Instagram feed + stories, short-video reels, campus posters'],
      ['02', 'THE ORIGIN', 'Meaning', 'Week 2', 'Root the fun in something real: every puff starts as a seed in a pond. Pond to pop to pack, told loud.', 'BORN IN A POND. MADE TO POP.', 'Instagram carousel, PR story, shelf talkers at [Store name], pack QR'],
      ['03', 'THE FLAVOUR DROP', 'Product launch', 'Weeks 3–4', 'Release the five flavours one at a time, like product drops, each led by its pack and its mascot.', 'FIVE DROPS. ONE GANG.', 'Instagram posts + countdown stories, [Platform] banners, sampling'],
      ['04', 'THE CRUNCH', 'Sensory proof', 'Week 5', 'Sell the texture. Make people hear the crunch before they taste it.', 'SMALL PUFF. BIG CRUNCH.', 'Sound-on reels, pre-roll, digital OOH, in-store screens'],
      ['05', 'STREET CULTURE', 'Culture + community', 'Weeks 6–8, then always on', 'Turn the brand into a badge: limited poster drops, stickers, skate and arcade pop-ups, local artist collabs.', 'PHOOL ATTITUDE.', 'Wheat-paste posters, sticker packs, pop-ups at [Venue], merch'],
    ];
    const rows = plan.map((r) => `<tr><td><span class="chip">${r[0]}</span></td><td><b>${r[1]}</b><br><span class="muted">${r[2]}</span></td><td>${r[3]}</td><td>${r[4]}</td><td><b>${r[5]}</b></td><td>${r[6]}</td></tr>`).join('');
    const [p1, p2, p3] = originSlides();
    el.innerHTML = `
      <div class="block">
        ${sub('12.0', 'Campaign overview', 'Five campaigns over roughly eight weeks, each with one job. The Arrival gets attention, the Origin gives it meaning, the Flavour Drop sells the range, the Crunch sells the texture, and Street Culture keeps it going after launch. Dates, budgets and media weights are for the team to set.')}
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>CAMPAIGN</th><th>TIMING</th><th>JOB</th><th>HERO LINE</th><th>CHANNELS</th></tr></thead><tbody>${rows}</tbody></table></div>
        ${fig(tagSheet(), 'Hashtag set', 'Three core tags run on everything; each campaign adds one of its own. Check every tag for existing use before launch.')}
      </div>

      <div class="block">
        ${sub('12.1', 'Campaign 01 — The Arrival', 'YOUR SNACK GAME IS ABOUT TO CHANGE. The launch looks like the title screen of a new game: the logo on a comic burst, the whole gang on screen, makhana flying everywhere and a pixel HUD announcing a new player.')}
        <div class="grid g3">
          ${fig(arrivalHero(), 'Hero launch poster · 4:5', 'Everything at full volume. The logo is the biggest thing on the page, the gang sits underneath it, and the HUD, scanlines and spray mist make it read as a game and the street at the same time.', { cls: 'span2' })}
          <div class="block">
            ${fig(arrivalStory(), 'Story · 9:16', 'A vertical cut of the same scene. Key type sits between the story UI zones, and the loading bar stopped at 99 percent is the tease.', { phone: true })}
            <dl class="spec"><dt>LINE</dt><dd>YOUR SNACK GAME IS ABOUT TO CHANGE.</dd><dt>DEVICE</dt><dd>PLAYER 5 HAS ENTERED</dd><dt>CTA</dt><dd>POP KARO! + [LAUNCH DATE]</dd><dt>TAG</dt><dd>#Player5HasEntered</dd></dl>
          </div>
        </div>
        ${fig(arrivalBoard(), 'Billboard / OOH · 16:9', 'Built for a three-second read from a moving vehicle: seven words on the left, the logo and characters on the right, with no small print except the date.')}
      </div>

      <div class="block">
        ${sub('12.2', 'Campaign 02 — The Origin', 'BORN IN A POND. MADE TO POP. Where makhana really comes from, told loud: the pond, the seed, the pop and the pack, drawn with hand-painted folk-art double lines, fish and lotus motifs, and set in the same bold type as everything else.')}
        <div class="split">
          ${fig(originHero(), 'Origin hero poster · 4:5', 'A dawn over the ponds: giant round makhana pads with purple-pink flowers, a harvest boat and folk-art fish inside a double-line border. Fresh and loud, not a postcard of the past.')}
          <div class="copy">
            <h4>How we tell it</h4>
            <ul>
              <li>The pond is the hero. Anything on the horizon stays generic and modern (rooftops, palms, a phone tower), never a named place or landmark.</li>
              <li>Hand-painted folk-art style is an accent (double-line borders, fish, lotus, sun) on top of the brand’s own bold type and colour. We don’t copy traditional paintings.</li>
              <li>Show harvest work with dignity, as backlit silhouettes, never as a sob story or a joke.</li>
              <li>No numbers, rankings or certification claims about makhana or where it is grown unless the team supplies verified facts.</li>
              <li>Hindi accents in Devanagari (तालाब से पॉप तक, पॉप करो!), short and correctly spelt.</li>
            </ul>
            <div class="callout"><span class="label">Carousel caption (draft)</span><p>Pond se pack tak. Every puff starts as a seed in a pond, gets popped, roasted and seasoned, then lands in your hands. Swipe the journey. #BornInAPond #PopKaro</p></div>
          </div>
        </div>
        <div class="grid g3">
          ${fig(p1, 'Carousel 1 / 3 · POND', 'One continuous river runs across all three slides, so the swipe feels like travelling downstream.')}
          ${fig(p2, 'Carousel 2 / 3 · POP', 'Seed, heat, puff: the transformation in three marks. No process claims, just the idea.')}
          ${fig(p3, 'Carousel 3 / 3 · PACK', 'The river ends at the packs. Same line, same place, now in your pocket.')}
        </div>
      </div>

      <div class="block">
        ${sub('12.3', 'Campaign 03 — The Flavour Drop', 'Five flavours, released like five drops. Each poster leads with the pack, gives the mascot a role, and has one line worth screenshotting. The layout changes every time; the DROP numbering, logo corner and footer stay the same.')}
        <div class="grid g3">
          ${fig(dropClassic(), 'Drop 01 · Classic Salted', 'THE ORIGINAL NEVER LEFT THE CHAT. The pack is posted in the group chat, and Makku is still online.')}
          ${fig(dropPeri(), 'Drop 02 · Peri Peri', 'MILD WAS NEVER INVITED. Hazard tape, flames and Tadka crashing the frame. The loudest of the five.')}
          ${fig(dropCream(), 'Drop 03 · Cream & Onion', 'LOW-KEY. HIGH CRUNCH. The calm one: symmetry, a moon, a neon grid floor and Chillu with his controller.')}
          ${fig(dropCheese(), 'Drop 04 · Cheese Blast', 'SAY CHEESE. LOUDER. The pack gets the spotlight on a gold stage while Dhamaka works the crowd.')}
          ${fig(dropMint(), 'Drop 05 · Mint Masala', 'MINT CONDITION. MASALA ATTITUDE. The pack sealed in a collector case, graded mint and approved by Jugaad.')}
          <div class="copy">
            <h4>Series rules</h4>
            <ul>
              <li>Pack first: the pouch is always the largest product element and never cropped.</li>
              <li>One headline, one mascot, one flavour palette per poster.</li>
              <li>Fixed: DROP 0X / 05 tag top left, compact logo top right, ink footer with [DROP DATE] and @gullypop.in.</li>
              <li>Changing: the composition. Chat window, hazard zone, chill room, stage and collector case.</li>
              <li>Roll out one drop every two to three days, each with a countdown story the day before.</li>
            </ul>
          </div>
        </div>
      </div>

      <div class="block">
        ${sub('12.4', 'Campaign 04 — The Crunch', 'SMALL PUFF. BIG CRUNCH. Texture as the hero, drawn like macro photography: one makhana filling the frame under hard side light, with depth of field, motion blur, seasoning dust and the crunch drawn as sound.')}
        <div class="grid g3">
          ${fig(crunchHero(), 'Crunch hero · 4:5', 'One puff, lit from the top left so every pore shows. The crack and the sound waves come from the same point, so the eye goes straight to the bite.', { cls: 'span2' })}
          <div class="block">
            ${fig(crunchSquare(), 'Crunch square · 1:1', 'Top-down macro in Peri Peri colours, inside a circular audio visualiser. The feed post you can almost hear.')}
            ${fig(crunchStory(), 'Crunch reel cover · 9:16', 'Puffs fall, the line spikes, the puff cracks. Built to open a sound-on reel.', { phone: true })}
          </div>
        </div>
      </div>

      <div class="block">
        ${sub('12.5', 'Campaign 05 — Street Culture', 'Three posters that look like limited streetwear drops, not snack ads: serial numbers, LIMITED RUN stamps, spec sheets, sticker bombs and arcade screens. Print them small, wheat-paste them, hand them out at pop-ups.')}
        <div class="grid g3">
          ${fig(streetSpec(), 'Drop 001 · Gully Gang Capsule', 'A product sheet for the whole gang: item codes, size chart, spec list and colourways, laid out like a streetwear lookbook.')}
          ${fig(streetDeck(), 'Drop 002 · The Deck', 'A GULLY POP skate deck, sticker-bombed on a concrete wall. Doubles as a real deck graphic for a collab.')}
          ${fig(streetArcade(), 'Drop 003 · Wall of Fame', 'An arcade high-score table where the gang compete for the top spot. Chillu went AFK, obviously.')}
        </div>
      </div>`;
  };
})();
