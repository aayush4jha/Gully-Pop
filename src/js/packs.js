/* GULLY POP — packaging. All panels are 320 x 440 artwork (pouch adds a 10px gusset curve).
   GP.packFront(f) / GP.packBack(f) / GP.packSide(f) / GP.rawFront() / GP.rawBack() / GP.rawSide()
   GP.pouch(art) wraps any front/back artwork in a stand-up pouch mockup (320 x 456 box). */
(function () {
  const GP = window.GP, C = GP.C, INK = C.ink;
  const f1 = GP.r1;

  GP.wrap = (text, n) => {
    const out = [];
    let line = '';
    String(text).split(/\s+/).forEach((w) => {
      if ((line + ' ' + w).trim().length > n) { out.push(line.trim()); line = w; } else line += ' ' + w;
    });
    if (line.trim()) out.push(line.trim());
    return out;
  };
  const fit = (str, max, cap, k = 0.47) => {
    const size = Math.min(cap, max / (str.length * k));
    return { s: f1(size), tl: f1(Math.min(max, str.length * k * size)) };
  };

  /* flavour motif scattered in the background */
  function motif(fl, seed) {
    const rnd = GP.rng(seed);
    let s = '';
    const spots = [[24, 160], [292, 168], [22, 238], [296, 246], [276, 300], [36, 310], [150, 152]];
    spots.forEach(([x, y], i) => {
      const r = rnd();
      if (fl.id === 'classic') s += `<rect x="${x}" y="${y}" width="9" height="9" fill="#fff" stroke="${INK}" stroke-width="2" transform="rotate(${r * 60} ${x + 4} ${y + 4})"/>`;
      if (fl.id === 'peri') s += i % 2 ? GP.icon('chili', x - 9, y - 9, 2.2, { '#': C.red, g: '#2FB24C' }) : GP.icon('flame', x - 9, y - 9, 2.2, { '#': C.red, a: C.yellow });
      if (fl.id === 'cream') s += i % 2 ? `<circle cx="${x}" cy="${y}" r="8" fill="none" stroke="#fff" stroke-width="4"/><circle cx="${x}" cy="${y}" r="8" fill="none" stroke="${INK}" stroke-width="1.5"/>` : GP.icon('leaf', x - 8, y - 8, 2, { '#': '#1FA34A', g: INK });
      if (fl.id === 'cheese') s += GP.icon('cheese', x - 10, y - 7, 2.1, { '#': C.gold, h: '#E08600' });
      if (fl.id === 'mint') s += GP.icon('leaf', x - 9, y - 8, 2.2, { '#': C.lime, g: '#2FCB5F' });
    });
    return s;
  }

  GP.packFront = function (fl, o = {}) {
    const m = GP.M[fl.mascot];
    let s = `<rect width="320" height="456" fill="${fl.bg}"/>`;
    s += GP.burst(206, 372, 168, 18, fl.bg2, { seed: +fl.no * 7, inner: 0.8 });
    s += GP.halftone(0, 300, 160, 156, 9, INK, { dir: 'up', max: 3.2, op: 0.16 });
    s += GP.halftone(190, 40, 130, 110, 9, fl.id === 'cheese' || fl.id === 'mint' ? '#fff' : INK, { dir: 'radial', max: 2.6, op: 0.18 });
    s += motif(fl, +fl.no * 3);
    // seal band + checker
    s += `<rect width="320" height="30" fill="${fl.shade}"/>` + GP.checker(0, 30, 320, 10, 5, INK, '#fff');
    s += GP.pix('TEAR - OPEN - POP', 160, 11, 1.3, fl.id === 'cheese' || fl.id === 'mint' ? '#fff' : INK, { a: 'middle' });
    // logo
    const logoCols = fl.id === 'classic' ? { face: '#fff', pop: C.orange } : fl.id === 'peri' ? { face: C.yellow, pop: '#fff' } : fl.id === 'cream' ? { face: '#fff', pop: C.purple } : fl.id === 'cheese' ? { face: C.yellow, pop: C.orange } : { face: C.lime, pop: '#fff' };
    s += GP.logoAt('primary', 92, 46, 136, { ...logoCols, spark: false });
    // number tag + origin stamp
    s += `<g transform="rotate(-9 44 70)"><rect x="12" y="56" width="66" height="28" rx="4" fill="${INK}"/>${GP.pix('NO.' + fl.no, 45, 63, 2, fl.hi, { a: 'middle' })}</g>`;
    s += `<g transform="rotate(12 282 84)"><circle cx="282" cy="84" r="29" fill="${fl.hi}" stroke="${INK}" stroke-width="3.5"/>${GP.ring(282, 84, 21, 'PHOOL • MAKHANA • ', { s: 6.6, c: INK, ls: 1.1 })}${GP.icon('lotus', 282 - 11, 84 - 8, 2, { '#': fl.id === 'classic' ? C.orange : fl.bg === INK ? C.yellow : fl.shade })}</g>`;
    // flavour name
    const a = fit(fl.l1, 284, 66), b = fit(fl.l2, 284, 66);
    const nameO = { f: 'head', c: fl.hi, a: 'middle', sc: INK, sw: 7, ex: 6, exc: INK };
    s += GP.t(fl.l1, 158, 196, { ...nameO, s: a.s, tl: a.tl });
    s += GP.t(fl.l2, 158, 252, { ...nameO, s: b.s, tl: b.tl });
    // descriptor pill — clear product identity
    s += `<rect x="46" y="263" width="228" height="20" rx="10" fill="${INK}"/>` + GP.pix('ROASTED MAKHANA - FOX NUTS', 160, 268.5, 1.35, '#fff', { a: 'middle' });
    // mascot
    s += GP.put(GP.mascot(fl.mascot, { expr: o.expr }), 122, 270, 0.68);
    // tagline bubble
    s += GP.bubble(14, 300, 112, 54, fl.tagL, { tail: 'r', s: 18, lh: 19, shadow: true, r: -4 });
    // puffs pile
    const pf = { outline: 2.6, roast: true, dust: fl.dust };
    s += GP.puff(30, 420, 21, { ...pf, seed: 3 }) + GP.puff(70, 432, 19, { ...pf, seed: 5 }) + GP.puff(48, 384, 17, { ...pf, seed: 8 }) + GP.puff(104, 418, 16, { ...pf, seed: 12 });
    s += GP.puff(290, 412, 18, { ...pf, seed: 14 }) + GP.puff(262, 436, 15, { ...pf, seed: 16 });
    // front-of-pack mandatory zone (placeholders)
    s += `<g><rect x="176" y="410" width="112" height="18" rx="9" fill="${C.cream}" stroke="${INK}" stroke-width="2"/>${GP.pix('NET WT. XX G', 223, 416, 1.15, INK, { a: 'middle' })}<rect x="270" y="414" width="10" height="10" fill="none" stroke="${INK}" stroke-width="1.4" stroke-dasharray="2 1.5"/></g>`;
    return s;
  };

  /* ---------- back panel ---------- */
  GP.packBack = function (fl) {
    const m = GP.M[fl.mascot];
    let s = `<rect width="320" height="456" fill="#FFF8EA"/>`;
    s += `<rect width="320" height="30" fill="${fl.shade}"/>` + GP.checker(0, 30, 320, 10, 5, INK, '#fff');
    s += `<rect x="0" y="40" width="320" height="76" fill="${fl.bg}"/>` + GP.halftone(160, 40, 160, 76, 8, INK, { dir: 'right', max: 2.4, op: 0.18 });
    s += GP.mascotBadge(fl.mascot, 278, 76, 30, { bg: fl.bg2, dy: 130, sw: 3.5 });
    s += GP.t(`NO.${fl.no} / ${fl.name.toUpperCase()}`, 16, 66, { f: 'pixel', s: 9, c: fl.fg });
    s += GP.t(`MEET ${m.name}.`, 16, 100, { f: 'head', s: 34, c: fl.hi, sc: INK, sw: 5, ex: 3, exc: INK });
    // left column
    let y = 136;
    s += GP.t("WHAT'S IN THE BAG?", 16, y, { f: 'head', s: 17, c: INK, w: 75 });
    GP.wrap(fl.desc, 40).forEach((l, i) => (s += GP.t(l, 16, y + 15 + i * 11.5, { f: 'body', s: 9, c: INK })));
    s += GP.t('Phool makhana. Full attitude.', 16, y + 15 + GP.wrap(fl.desc, 40).length * 11.5 + 2, { f: 'body', s: 9, c: INK, wt: 700 });
    y = 214;
    s += GP.t('HOW TO POP', 16, y, { f: 'head', s: 17, c: INK, w: 75 });
    const steps = [['scissors', 'TEAR'], ['play', 'POUR'], ['heart', 'REPEAT']];
    steps.forEach(([ic, lab], i) => {
      const x = 16 + i * 60;
      s += `<rect x="${x}" y="${y + 8}" width="52" height="44" rx="6" fill="${i === 1 ? fl.bg : '#fff'}" stroke="${INK}" stroke-width="2.5"/>`;
      s += ic === 'scissors' ? GP.icon('bolt', x + 18, y + 14, 2, { '#': INK }) : GP.icon(ic, x + 17, y + 14, 2, { '#': ic === 'heart' ? C.pink : INK });
      s += GP.pix(`${i + 1}.${lab}`, x + 26, y + 40, 1.1, INK, { a: 'middle' });
    });
    // ingredients placeholder
    s += `<rect x="16" y="276" width="172" height="46" rx="4" fill="#fff" stroke="${INK}" stroke-width="1.5" stroke-dasharray="4 3"/>`;
    s += GP.t('INGREDIENTS:', 22, 290, { f: 'body', s: 8, wt: 800, c: INK }) + GP.t('[Final ingredient list, in descending order', 22, 302, { f: 'body', s: 7.5, c: INK }) + GP.t('by weight, to be supplied by manufacturer]', 22, 312, { f: 'body', s: 7.5, c: INK });
    // nutrition table placeholder
    const nx = 198, ny = 128, nw = 108;
    s += `<rect x="${nx}" y="${ny}" width="${nw}" height="194" fill="#fff" stroke="${INK}" stroke-width="2"/>`;
    s += GP.t('NUTRITION', nx + 6, ny + 16, { f: 'head', s: 15, c: INK, w: 75 }) + GP.t('INFORMATION', nx + 6, ny + 30, { f: 'head', s: 15, c: INK, w: 75 });
    s += GP.t('Per 100 g  |  Per serve', nx + 6, ny + 42, { f: 'body', s: 6.5, c: INK });
    s += `<rect x="${nx}" y="${ny + 46}" width="${nw}" height="3" fill="${INK}"/>`;
    const rows = ['Energy (kcal)', 'Protein (g)', 'Carbohydrate (g)', '  Total sugars (g)', '  Added sugars (g)', 'Total fat (g)', '  Saturated fat (g)', '  Trans fat (g)', 'Sodium (mg)'];
    rows.forEach((r, i) => {
      const ry = ny + 60 + i * 14.4;
      s += GP.t(r, nx + 6, ry, { f: 'body', s: 6.8, c: INK }) + GP.t('[ — ]', nx + nw - 6, ry, { f: 'body', s: 6.8, c: INK, a: 'end' });
      s += `<path d="M${nx + 4},${ry + 4} H${nx + nw - 4}" stroke="${INK}" stroke-width=".6" opacity=".4"/>`;
    });
    s += GP.t('Values to be lab-verified', nx + 6, ny + 188, { f: 'body', s: 6, c: INK, ital: true });
    // regulatory block
    const ry0 = 334;
    s += `<rect x="16" y="${ry0}" width="290" height="70" rx="4" fill="#fff" stroke="${INK}" stroke-width="1.5"/>`;
    const reg = [
      'MANUFACTURED & PACKAGED AT: [Unit name & full address], Darbhanga, Bihar',
      'FSSAI LIC. NO.: [14-digit licence no.]   [FSSAI logo]',
      'BATCH NO.: [ ]   MFG. DATE: [ ]   BEST BEFORE: [ ]',
      'NET QTY.: [ ] g     MRP: ₹[ ] (incl. of all taxes)',
      'CUSTOMER CARE: [phone / email / address]',
      'ALLERGEN INFO: [ ]    STORE IN A COOL, DRY PLACE.',
    ];
    reg.forEach((l, i) => (s += GP.t(l, 22, ry0 + 13 + i * 10.4, { f: 'body', s: 6.9, c: INK, wt: i < 2 ? 700 : 500 })));
    // bottom row: barcode, marks, QR
    s += GP.barcode(18, 412, 88, 22, +fl.no * 5);
    s += `<rect x="124" y="410" width="22" height="22" fill="none" stroke="${INK}" stroke-width="1.5" stroke-dasharray="3 2"/>${GP.t('VEG/NON-VEG', 135, 441, { f: 'body', s: 5, c: INK, a: 'middle' })}${GP.t('MARK', 135, 447, { f: 'body', s: 5, c: INK, a: 'middle' })}`;
    s += `<rect x="156" y="410" width="22" height="22" fill="none" stroke="${INK}" stroke-width="1.5" stroke-dasharray="3 2"/>${GP.t('RECYCLE', 167, 441, { f: 'body', s: 5, c: INK, a: 'middle' })}${GP.t('INFO', 167, 447, { f: 'body', s: 5, c: INK, a: 'middle' })}`;
    // QR placeholder (pixel noise)
    const rnd = GP.rng(+fl.no * 11);
    let q = '';
    for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) if (rnd() > 0.5 || (i < 3 && j < 3) || (i > 5 && j < 3) || (i < 3 && j > 5)) q += `<rect x="${262 + i * 4}" y="${404 + j * 4}" width="4" height="4"/>`;
    s += `<rect x="258" y="400" width="44" height="44" fill="#fff" stroke="${INK}" stroke-width="1.5"/><g fill="${INK}" shape-rendering="crispEdges">${q}</g>`;
    s += GP.t('BORED? SCAN', 252, 418, { f: 'pixel', s: 6.5, c: INK, a: 'end' }) + GP.t('TO PLAY', 252, 427, { f: 'pixel', s: 6.5, c: INK, a: 'end' }) + GP.t('[QR placeholder]', 252, 437, { f: 'body', s: 5.5, c: INK, a: 'end' });
    return s;
  };

  /* ---------- side gusset panel (100 x 440) ---------- */
  GP.packSide = function (fl) {
    let s = `<rect width="100" height="456" fill="${fl.bg}"/><rect width="100" height="30" fill="${fl.shade}"/>` + GP.checker(0, 30, 100, 10, 5, INK, '#fff');
    s += GP.halftone(0, 40, 100, 400, 9, INK, { dir: 'down', max: 2.2, op: 0.14 });
    s += GP.mascotBadge(fl.mascot, 50, 86, 34, { bg: fl.bg2, dy: 128, sw: 3.5 });
    s += `<g transform="rotate(-90 50 290)">${GP.t('GULLY POP', 50, 290 + 16, { f: 'sign', s: 44, c: fl.hi, a: 'middle', sc: INK, sw: 5, ex: 3, exc: INK, tl: 250 })}</g>`;
    s += `<g transform="rotate(-90 22 290)">${GP.t(fl.tag, 22, 293, { f: 'pixel', s: 8, c: fl.fg, a: 'middle' })}</g>`;
    s += `<g transform="rotate(-90 82 290)">${GP.t('PHOOL ATTITUDE', 82, 293, { f: 'pixel', s: 8, c: fl.fg, a: 'middle' })}</g>`;
    s += `<rect x="18" y="404" width="64" height="22" rx="4" fill="${INK}"/>` + GP.pix('NO.' + fl.no, 50, 410, 1.5, fl.hi, { a: 'middle' });
    s += GP.t('@gullypop.in', 50, 444, { f: 'pixel', s: 7, c: fl.fg, a: 'middle' });
    return s;
  };

  /* ---------- pouch mockup ---------- */
  GP.pouch = function (art, o = {}) {
    const notch = (x) => `<path d="M${x},18 l${x < 100 ? 7 : -7},4 l${x < 100 ? -7 : 7},4Z" fill="${o.bg || '#000'}" opacity="${o.bg ? 1 : 0.35}"/>`;
    return `<g>${o.shadow !== false ? `<ellipse cx="160" cy="446" rx="148" ry="11" fill="#000" opacity=".38" filter="url(#gp-soft)"/>` : ''}
      <g clip-path="url(#gp-pouch-clip)">${art}
        <rect width="320" height="456" fill="url(#gp-pouch-h)"/><rect width="320" height="456" fill="url(#gp-pouch-v)"/>
        <rect width="320" height="29" fill="url(#gp-crimp)"/>
        <path d="M0,29 H320" stroke="#000" stroke-opacity=".25" stroke-width="1.5"/>
        <path d="M6,47 H314" stroke="#000" stroke-opacity=".2" stroke-width="2.4"/><path d="M6,50 H314" stroke="#fff" stroke-opacity=".3" stroke-width="1.2"/>
        <path d="M52,120 Q70,250 50,400" stroke="#fff" stroke-opacity=".16" stroke-width="22" fill="none" filter="url(#gp-soft)"/>
        <path d="M270,90 Q282,240 268,380" stroke="#000" stroke-opacity=".1" stroke-width="26" fill="none" filter="url(#gp-soft)"/>
        <path d="M20,412 Q160,428 300,412" stroke="#000" stroke-opacity=".16" stroke-width="10" fill="none" filter="url(#gp-soft)"/>
        <path d="M120,30 Q140,60 128,90 M200,30 Q186,52 196,70" stroke="#fff" stroke-opacity=".14" stroke-width="5" fill="none" filter="url(#gp-blur2)"/>
      </g>
      <path d="${GP.POUCH_D}" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="1.4"/>${notch(8)}${notch(312)}</g>`;
  };
  GP.pouchFlavour = (fl, o = {}) => GP.pouch(GP.packFront(fl, o), o);

  /* ---------- RAW MAKHANA — premium line ---------- */
  const RAW = (GP.RAW = { cream: '#F5EDDC', forest: C.forest, deep: '#163A29', lotus: '#D9668F', ochre: '#C98B2B' });

  /* folk-art double-line fish */
  GP.mithilaFish = (x, y, s, rot, col = RAW.forest, fill = RAW.cream) => {
    let hatch = '';
    for (let i = 0; i < 6; i++) hatch += `<path d="M${14 + i * 7},-7 v14" stroke="${col}" stroke-width="1.1"/>`;
    return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
      <path d="M0,0 L-18,-15 Q-11,0 -18,15Z" fill="${fill}" stroke="${col}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M-4,0 L-14,-8 M-4,0 L-14,8" stroke="${col}" stroke-width="1.1"/>
      <path d="M0,0 Q32,-24 66,-4 Q72,0 66,4 Q32,24 0,0Z" fill="${fill}" stroke="${col}" stroke-width="2.2"/>
      <path d="M6,0 Q32,-17 60,-3 Q64,0 60,3 Q32,17 6,0Z" fill="none" stroke="${col}" stroke-width="1.1"/>
      ${hatch}
      <circle cx="56" cy="-1" r="3.4" fill="${fill}" stroke="${col}" stroke-width="1.4"/><circle cx="56.6" cy="-1" r="1.4" fill="${col}"/>
      <path d="M30,-14 Q36,-24 46,-14" fill="${fill}" stroke="${col}" stroke-width="1.6"/></g>`;
  };
  /* folk-art lotus */
  GP.mithilaLotus = (x, y, s, col = RAW.forest, petal = RAW.lotus) => {
    const pet = (a, len, w) => `<g transform="rotate(${a})"><path d="M0,0 Q${-w},${-len * 0.55} 0,${-len} Q${w},${-len * 0.55} 0,0Z" fill="${petal}" stroke="${col}" stroke-width="1.8"/><path d="M0,-4 Q${-w * 0.5},${-len * 0.5} 0,${-len * 0.82} Q${w * 0.5},${-len * 0.5} 0,-4Z" fill="none" stroke="${col}" stroke-width=".9"/></g>`;
    return `<g transform="translate(${x} ${y}) scale(${s})">${pet(-62, 34, 11)}${pet(62, 34, 11)}${pet(-32, 40, 12)}${pet(32, 40, 12)}${pet(0, 46, 13)}<path d="M-26,2 Q0,14 26,2" fill="none" stroke="${col}" stroke-width="2"/><path d="M0,6 V60" stroke="${col}" stroke-width="2.2"/></g>`;
  };
  GP.folkFish = GP.mithilaFish;
  GP.folkLotus = GP.mithilaLotus;
  /* giant makhana (Euryale ferox) lily pad */
  GP.makhanaLeaf = (x, y, r, col = RAW.forest) => {
    let veins = '';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      veins += `M${x},${y} L${f1(x + Math.cos(a) * r * 0.92)},${f1(y + Math.sin(a) * r * 0.92 * 0.42)} `;
    }
    return `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.42}" fill="${col}"/><ellipse cx="${x}" cy="${y}" rx="${r - 5}" ry="${r * 0.42 - 4}" fill="none" stroke="${RAW.cream}" stroke-width="1" opacity=".5"/><path d="${veins}" stroke="${RAW.cream}" stroke-width="1.2" opacity=".45"/><path d="M${x},${y} L${x + r},${y - 4} L${x + r},${y + 4}Z" fill="${RAW.cream}"/>`;
  };
  function mithilaBorder(x, y, w, h, col) {
    let tri = '';
    const step = 10;
    for (let i = x + 6; i < x + w - 6; i += step) tri += `M${i},${y + 4} l${step / 2},6 l${step / 2},-6 M${i},${y + h - 4} l${step / 2},-6 l${step / 2},6 `;
    for (let j = y + 6; j < y + h - 6; j += step) tri += `M${x + 4},${j} l6,${step / 2} l-6,${step / 2} M${x + w - 4},${j} l-6,${step / 2} l6,${step / 2} `;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${col}" stroke-width="2"/><rect x="${x + 12}" y="${y + 12}" width="${w - 24}" height="${h - 24}" fill="none" stroke="${col}" stroke-width="1.2"/><path d="${tri}" fill="none" stroke="${col}" stroke-width="1.1"/>`;
  }
  GP.rawFront = function () {
    const F = RAW.forest;
    let s = `<rect width="320" height="456" fill="${RAW.cream}"/><rect width="320" height="30" fill="${F}"/>`;
    s += GP.t('STRAIGHT FROM THE SOURCE', 160, 19, { f: 'pixel', s: 7, c: RAW.cream, a: 'middle', ls: 1.5 });
    s += mithilaBorder(14, 40, 292, 392, F);
    s += GP.logoAt('mono', 110, 62, 100, { ink: F, knock: RAW.cream });
    s += GP.t('No.00 — THE SOURCE', 160, 148, { f: 'pixel', s: 7, c: F, a: 'middle', ls: 1 });
    s += GP.t('Raw', 160, 214, { f: 'reserve', s: 74, c: F, a: 'middle' });
    s += GP.t('MAKHANA', 160, 246, { f: 'head', s: 30, w: 125, wt: 800, c: F, a: 'middle', ls: 6 });
    s += GP.t('Phool makhana · Fox nuts · Unseasoned', 160, 264, { f: 'reserve', s: 10.5, c: F, a: 'middle', ital: true });
    // pond vignette
    s += `<path d="M38,300 H282" stroke="${F}" stroke-width="1" opacity=".5"/>`;
    s += GP.makhanaLeaf(104, 352, 62, F);
    s += GP.mithilaLotus(222, 334, 0.78);
    s += GP.mithilaFish(150, 392, 0.72, -8) + GP.mithilaFish(254, 398, 0.62, 188);
    const raw = { outline: 2, patch: '#7A5230' };
    s += GP.puff(196, 360, 14, { ...raw, seed: 41 }) + GP.puff(170, 372, 11, { ...raw, seed: 43 }) + GP.puff(214, 380, 10, { ...raw, seed: 47 });
    s += GP.t('Straight from the pond', 160, 418, { f: 'reserve', s: 11, c: F, a: 'middle' });
    s += `<rect x="208" y="436" width="96" height="14" rx="7" fill="${F}"/>${GP.pix('NET WT. XX G', 248, 440, 1, RAW.cream, { a: 'middle' })}<rect x="290" y="439" width="8" height="8" fill="none" stroke="${RAW.cream}" stroke-width="1" stroke-dasharray="1.5 1"/>`;
    return s;
  };
  GP.rawBack = function () {
    const F = RAW.forest;
    let s = `<rect width="320" height="456" fill="${RAW.cream}"/><rect width="320" height="30" fill="${F}"/>`;
    s += mithilaBorder(14, 40, 292, 392, F);
    s += GP.t('Straight from', 34, 86, { f: 'reserve', s: 26, c: F }) + GP.t('the pond.', 34, 114, { f: 'reserve', s: 26, c: F });
    const story = 'Makhana grows in shallow freshwater ponds. The seeds are gathered from the pond bed, sun-dried and popped into the light, crunchy puffs you know. This is that puff, as it is: nothing added, nothing taken away. Season it, roast it, toss it in kheer, or eat it straight.';
    GP.wrap(story, 50).forEach((l, i) => (s += GP.t(l, 34, 136 + i * 13, { f: 'body', s: 9.4, c: F })));
    s += GP.mithilaFish(196, 106, 0.55, -6);
    s += `<rect x="34" y="232" width="252" height="52" fill="none" stroke="${F}" stroke-width="1.2" stroke-dasharray="4 3"/>${GP.t('INGREDIENTS: [Makhana / fox nuts — to be confirmed]', 42, 252, { f: 'body', s: 8, c: F, wt: 700 })}${GP.t('NUTRITION INFORMATION: [Panel to be supplied —', 42, 266, { f: 'body', s: 8, c: F })}${GP.t('lab-verified values per 100 g and per serve]', 42, 277, { f: 'body', s: 8, c: F })}`;
    const reg = ['MANUFACTURED & PACKAGED AT:', '[Unit name & full address], Darbhanga, Bihar', 'FSSAI LIC. NO.: [ ]   [FSSAI logo]', 'BATCH: [ ]  PACKED ON: [ ]  BEST BEFORE: [ ]', 'NET QTY.: [ ] g   MRP: ₹[ ] (incl. of all taxes)', 'CUSTOMER CARE: [ ]   STORE IN A COOL, DRY PLACE.'];
    reg.forEach((l, i) => (s += GP.t(l, 34, 304 + i * 12, { f: 'body', s: 7.8, c: F, wt: i < 2 ? 700 : 500 })));
    s += GP.barcode(36, 380, 90, 22, 77);
    s += `<rect x="146" y="378" width="22" height="22" fill="none" stroke="${F}" stroke-width="1.3" stroke-dasharray="3 2"/>${GP.t('VEG MARK', 157, 410, { f: 'body', s: 5, c: F, a: 'middle' })}`;
    s += GP.logoAt('compact', 186, 384, 100, { ink: F, face: RAW.cream, pop: F, puffFill: RAW.cream });
    return s;
  };
  GP.rawSide = function () {
    const F = RAW.forest;
    let s = `<rect width="100" height="456" fill="${F}"/>`;
    s += `<g transform="rotate(-90 50 240)">${GP.t('Raw Makhana', 50, 252, { f: 'reserve', s: 40, c: RAW.cream, a: 'middle' })}</g>`;
    s += GP.mithilaLotus(50, 70, 0.6, RAW.cream, RAW.lotus);
    s += `<g transform="rotate(-90 86 240)">${GP.t('THE ORIGINAL CRUNCH.', 86, 243, { f: 'pixel', s: 7, c: RAW.cream, a: 'middle', ls: 1 })}</g>`;
    s += GP.t('PHOOL', 50, 410, { f: 'pixel', s: 8, c: RAW.cream, a: 'middle' }) + GP.t('MAKHANA', 50, 422, { f: 'pixel', s: 8, c: RAW.cream, a: 'middle' });
    return s;
  };
})();
