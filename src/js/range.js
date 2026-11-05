/* GULLY POP — chapters 07–10 + 16: the Gully Gang, five flavour packs, raw makhana,
   product collection (studio, shelf, flat artwork) and the launch key visual. */
(function () {
  const GP = window.GP, C = GP.C, INK = C.ink;
  const { sub, fig, block, lede, chips } = GP.H;

  /* the blank platform toy (not part of the gang list) */
  Object.defineProperty(GP.M, 'base', {
    enumerable: false,
    value: { name: 'BASE', role: 'Platform', color: C.cream, sneaker: ['#fff', INK], patches: [[150, 96, 13, 21], [72, 150, 11, 22], [160, 178, 9, 23]], exprs: { plain: { eyes: 'big', mouth: 'smile', arms: ['down', 'down'] } } },
  });

  /* pouches as <use> clones so big scenes stay light */
  const pouchDefs = (list) => {
    const ids = {};
    const defs = list.map((k) => {
      ids[k] = GP.uid('pk');
      const art = k === 'raw' ? GP.pouch(GP.rawFront(), { shadow: false }) : GP.pouch(GP.packFront(GP.flavour(k)), { shadow: false });
      return `<g id="${ids[k]}">${art}</g>`;
    }).join('');
    return { defs: `<defs>${defs}</defs>`, use: (k, x, y, s = 1, r = 0) => `<use href="#${ids[k]}" transform="translate(${x} ${y})${r ? ` rotate(${r} ${160 * s} ${228 * s})` : ''} scale(${s})"/>` };
  };
  const silhouette = () => {
    const id = GP.uid('sil');
    return { id, def: `<defs><filter id="${id}"><feFlood flood-color="${INK}"/><feComposite in2="SourceAlpha" operator="in"/></filter></defs>` };
  };

  /* ---------- 07 GANG ---------- */
  function stage() {
    const W = 1200, H = 560;
    let s = `<rect width="${W}" height="${H}" fill="${C.purple}"/>` + GP.halftone(0, 0, W, 300, 14, C.violet, { dir: 'down', max: 3, op: 0.5 });
    [[200, C.yellow], [600, C.pink], [1000, C.green]].forEach(([x, c]) => (s += `<path d="M${x - 30},0 L${x + 30},0 L${x + 220},470 L${x - 220},470Z" fill="${c}" opacity=".12"/>`));
    s += `<path d="M0,470 H${W} V${H} H0Z" fill="${INK}"/>` + GP.checker(0, 470, W, 18, 9, C.yellow, INK);
    const cast = [['chillu', 'chill', 30], ['tadka', 'rage', 260], ['makku', 'cool', 480], ['dhamaka', 'hype', 710], ['jugaad', 'smooth', 940]];
    cast.forEach(([id, ex, x]) => {
      const m = GP.M[id];
      s += `<ellipse cx="${x + 115}" cy="472" rx="96" ry="14" fill="#000" opacity=".35"/>`;
      s += GP.put(GP.mascot(id, { expr: ex }), x, 196, 0.96);
      s += `<rect x="${x + 30}" y="502" width="170" height="36" fill="${m.color === INK ? C.cream : m.color}" stroke="${C.cream}" stroke-width="3"/>` + GP.pix(m.name, x + 115, 512, 2.3, id === 'jugaad' || id === 'dhamaka' ? C.cream : INK, { a: 'middle' });
    });
    s += GP.pix('SELECT YOUR SNACK', 600, 30, 3.2, C.yellow, { a: 'middle', sh: INK, shd: 3 });
    s += GP.puff(120, 120, 22, { outline: 2.5, roast: true, seed: 3 }) + GP.puff(1090, 110, 26, { outline: 2.5, roast: true, seed: 7 }) + GP.sparkle(980, 60, 14, C.yellow) + GP.sparkle(230, 70, 10, C.pink);
    return GP.svg(W, H, s, { label: 'The five Gully Gang characters lined up on a stage with name plates' });
  }
  function platform() {
    let s = `<rect width="760" height="420" fill="#fff"/><rect width="760" height="420" fill="url(#gp-grid)"/>`;
    s += GP.put(GP.mascot('base', { expr: 'plain' }), 260, 50, 1.2);
    const call = (x1, y1, side, y2, lab, txt) => {
      const x2 = side === 'l' ? 210 : 560, tx = side === 'l' ? 20 : 572;
      return `<path d="M${x1},${y1} L${x2},${y2} H${side === 'l' ? 20 : 740}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-dasharray="4 3"/><circle cx="${x1}" cy="${y1}" r="5" fill="${C.pink}" stroke="${INK}" stroke-width="2"/>` + GP.t(lab, tx, y2 - 8, { f: 'pixel', s: 11, c: INK }) + GP.t(txt, tx, y2 + 16, { f: 'body', s: 11.5, c: '#5E5563' });
    };
    s += call(330, 110, 'l', 70, 'LUMPY MAKHANA BODY', 'One shared silhouette');
    s += call(345, 228, 'l', 190, 'SEED-COAT PATCHES', 'Unique per character');
    s += call(312, 296, 'l', 310, 'MITTEN HANDS', 'Simple, readable at 40 px');
    s += call(452, 112, 'r', 70, '5.5 PX INK OUTLINE', 'At 240 x 300 artboard');
    s += call(438, 180, 'r', 170, 'FACE ZONE', 'Eyes, shades, mouths swap in');
    s += call(452, 362, 'r', 330, 'CHUNKY HIGH-TOPS', 'Colourway = character');
    return GP.svg(760, 420, s, { label: 'Annotated blank platform-toy body shared by all characters' });
  }
  function silhouettes() {
    const sil = silhouette();
    let s = sil.def + `<rect width="1200" height="320" fill="${C.yellow}"/>`;
    GP.MASCOT_IDS.forEach((id, i) => (s += `<g filter="url(#${sil.id})">${GP.put(GP.mascot(id), 20 + i * 236, 20, 0.92)}</g>`));
    return GP.svg(1200, 320, s, { label: 'Silhouette test: all five characters in solid black' });
  }
  function gif(id, frames) {
    return `<div class="gif" role="img" aria-label="${GP.M[id].name} looping animation">${frames.map((ex, i) => GP.svg(240, 300, `<rect width="240" height="300" fill="${GP.M[id].color === INK ? C.cream : GP.M[id].color}"/>` + GP.put(GP.mascot(id, { expr: ex }), 0, i === 1 ? -10 : 0, 1), { cls: 'gf' + i })).join('')}</div>`;
  }
  GP.sections.gang = (el) => {
    const cards = GP.MASCOT_IDS.map((id, n) => {
      const m = GP.M[id], fl = GP.flavour(m.flavour);
      const bg = m.color;
      const hero = GP.svg(300, 340, `<rect width="300" height="340" fill="${bg}"/>${GP.halftone(0, 0, 300, 340, 12, id === 'dhamaka' || id === 'jugaad' ? '#fff' : INK, { dir: 'radial', max: 3.4, op: 0.22 })}${GP.burst(150, 180, 140, 14, fl.bg2, { seed: n + 3, inner: 0.8 })}${GP.put(GP.mascot(id), 20, 30, 1.08)}${GP.pix('0' + (n + 1), 18, 18, 4, id === 'dhamaka' || id === 'jugaad' ? C.cream : INK)}`, { label: `${m.name}, ${m.role}` });
      const ex = Object.keys(m.exprs).map((k) => `<figure class="art"><div class="frame flat">${GP.svg(240, 300, `<rect width="240" height="300" fill="${C.cream}"/>` + GP.mascot(id, { expr: k }), { label: `${m.name} ${k} expression` })}</div><figcaption><span class="label">${k}</span></figcaption></figure>`).join('');
      return `<article class="gang-card" style="--c:${bg}">
        <div class="frame gc-hero">${hero}</div>
        <div class="gc-copy">
          <div class="label">${fl.no} · ${fl.name.toUpperCase()}</div>
          <h4 class="gc-name">${m.name}</h4>
          <p class="gc-role">${m.role}</p>
          <p>${m.bio}</p>
          <blockquote class="gc-line">"${m.line}"<span>${m.lineEn}</span></blockquote>
          <dl class="spec"><dt>TRAITS</dt><dd>${m.traits.join(' · ')}</dd><dt>GEAR</dt><dd>${m.gear.join(' · ')}</dd><dt>COLOUR</dt><dd><span class="dot" style="background:${bg}"></span>${bg}</dd></dl>
          <div class="grid g3 keep2 gc-ex">${ex}</div>
        </div></article>`;
    }).join('');
    const stickers = GP.MASCOT_IDS.map((id, i) => {
      const m = GP.M[id];
      const s = `<rect width="220" height="240" fill="${C.paper}"/>` + `<g filter="url(#gp-shadow)"><circle cx="110" cy="104" r="92" fill="#fff"/>${GP.mascotBadge(id, 110, 104, 84, { bg: m.color === INK ? C.cream : m.color, dy: 128, expr: Object.keys(m.exprs)[1] })}</g>` + GP.sticker(36, 178, 148, 38, GP.t({ makku: 'OG ONLY.', tadka: 'TOO HOT.', chillu: 'BRB, AFK.', dhamaka: "LET'S GOOO!", jugaad: 'SORTED.' }[id], 110, 205, { f: 'head', s: 26, a: 'middle', c: INK }), { r: i % 2 ? 4 : -4, fill: [C.yellow, C.orange, C.green, C.gold, C.lime][i], border: 4 });
      return `<div class="frame flat">${GP.svg(220, 240, s, { label: `${m.name} sticker` })}</div>`;
    }).join('');
    el.innerHTML = [
      block(sub('7.1', 'Meet the Gully Gang'), lede('Five anthropomorphic makhana built like collectible vinyl toys: one shared body, swappable faces and gear, a signature colour and a flavour each. Streetwear illustration meets 8-bit player select.'), fig(stage(), 'Player select', 'The full line-up. Every asset uses these exact drawings, so the gang looks the same on a pack, a sticker or a hoodie.')),
      block(sub('7.2', 'One body, five attitudes'), `<div class="split">${fig(platform(), 'The platform toy', 'Like a designer-toy blank, the body never changes. Personality comes from faces, gear and sneakers. That keeps the gang consistent and makes new characters cheap to add.')}<div class="copy">
        <h4>Why this works</h4><ul><li>Instantly recognisable as makhana: the lumpy cream puff with brown seed-coat patches is the real product.</li><li>Each character has a single-feature silhouette (shades, flame, hood, cheese drip, bucket hat) so they read at thumbnail size.</li><li>Flat colour + thick outline animates cleanly as GIFs and reels, embroiders well and survives one-colour print.</li><li>Expressions are a swap of eyes and mouth, so stickers and reaction GIFs can be made in minutes.</li></ul></div></div>`),
      block(sub('7.3', 'Character profiles'), `<div class="gang-list">${cards}</div>`),
      block(sub('7.4', 'Silhouette test'), lede('Black them out and you can still name every one. That is the test for a mascot that has to work on a 2 cm sticker.'), fig(silhouettes(), '', '')),
      block(sub('7.5', 'Stickers, GIFs, ambassadors'), `<div class="grid g5 keep2">${stickers}</div>
        <div class="split"><div class="copy"><h4>Reaction GIFs</h4><p>Three-frame loops built from the expression set: a pose, a squash and a pop. Export at 480 x 600, 12 fps, for Instagram stickers and chat.</p><ul><li>MAKKU: cool → hype → shook ("wait, what?")</li><li>DHAMAKA: cheesy → hype → wow ("LET'S GOOO")</li><li>CHILLU: chill → gg → afk ("brb")</li></ul></div>
        <div class="grid g3 keep2">${fig(gif('makku', ['cool', 'hype', 'shook']), 'Makku', 'Live loop')}${fig(gif('dhamaka', ['cheesy', 'hype', 'wow']), 'Dhamaka', 'Live loop')}${fig(gif('chillu', ['chill', 'gg', 'afk']), 'Chillu', 'Live loop')}</div></div>`),
      block(sub('7.6', 'Character rules'), `<div class="grid g2"><div class="callout"><span class="label">DO</span><ul><li>Use the master drawings. Scale, flip and crop them; never redraw them.</li><li>Let them break frames: crop off edges, burst through type, overlap packs.</li><li>Keep each in their own colour and flavour world.</li><li>Give them lines in their own voice (see catchphrases).</li></ul></div><div class="callout"><span class="label">DON'T</span><ul><li>Change the body shape, outline weight or patch layout.</li><li>Show them eating other makhana. They're the snack, not cannibals.</li><li>Use them to make health or nutrition claims.</li><li>Put them in situations that mock a group, region or body type.</li></ul></div></div>`),
    ].join('');
  };

  /* ---------- 08 PACKS ---------- */
  function packAnatomy() {
    const fl = GP.F[0];
    let s = `<rect width="860" height="560" fill="${C.paper}"/>`;
    s += GP.put(GP.pouch(GP.packFront(fl)), 270, 40, 1.05);
    const X = (x) => 270 + x * 1.05, Y = (y) => 40 + y * 1.05;
    const call = (px, py, side, ty, lab, txt) => {
      const x1 = X(px), y1 = Y(py), x2 = side === 'l' ? 240 : 620, tx = side === 'l' ? 16 : 632;
      return `<path d="M${x1},${y1} L${x2},${ty} H${side === 'l' ? 16 : 844}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-dasharray="4 3"/><circle cx="${x1}" cy="${y1}" r="5.5" fill="${C.pink}" stroke="${INK}" stroke-width="2"/>` + GP.t(lab, tx, ty - 8, { f: 'pixel', s: 11, c: INK }) + GP.t(txt, tx, ty + 16, { f: 'body', s: 12, c: '#5E5563' });
    };
    s += call(40, 15, 'l', 40, 'SEAL + TEAR NOTCH', '"Tear - open - pop" micro-type');
    s += call(30, 35, 'l', 110, 'CHECKER STRIP', 'Family signature on every pack');
    s += call(42, 70, 'l', 180, 'NUMBER TAG', 'No.01-05: collectible series');
    s += call(100, 230, 'l', 260, 'FLAVOUR NAME', 'Compressed black, ink extrusion');
    s += call(90, 273, 'l', 330, 'PRODUCT IDENTITY', '"Roasted makhana - fox nuts"');
    s += call(60, 318, 'l', 400, 'TAGLINE BUBBLE', 'Flavour line in the mascot\'s voice');
    s += call(50, 400, 'l', 470, 'MAKHANA ILLUSTRATION', 'Seasoned per flavour');
    s += call(160, 95, 'r', 50, 'PRIMARY LOGO', 'Recoloured per flavour');
    s += call(282, 84, 'r', 120, 'ORIGIN STAMP', 'Darbhanga · Bihar');
    s += call(250, 370, 'r', 300, 'MASCOT', 'Breaks into the name zone');
    s += call(230, 418, 'r', 470, 'MANDATORY ZONE', 'Net qty + veg mark (placeholders)');
    return GP.svg(860, 560, s, { label: 'Annotated front of the Classic Salted pack' });
  }
  GP.sections.packs = (el) => {
    const tabs = GP.F.map((f, i) => `<button role="tab" id="pt-${f.id}" aria-controls="pp-${f.id}" aria-selected="${i === 0}">${f.no} ${f.name.toUpperCase()}</button>`).join('');
    const panels = GP.F.map((f, i) => {
      const m = GP.M[f.mascot];
      return `<div class="pack-panel" role="tabpanel" id="pp-${f.id}" aria-labelledby="pt-${f.id}"${i ? ' hidden' : ''}>
        <div class="pack-views">
          ${fig(GP.svg(320, 456, GP.pouchFlavour(f), { label: `${f.name} pouch front mockup` }), 'Front · mockup', 'Soft-touch matte pouch, spot gloss on logo, mascot and puffs.', { frame: 'bare' })}
          ${fig(GP.svg(320, 456, GP.packBack(f), { label: `${f.name} back panel` }), 'Back panel', 'Story, how-to, ingredients and nutrition placeholders, regulatory block.', { frame: 'flat' })}
          ${fig(GP.svg(100, 456, GP.packSide(f), { label: `${f.name} side gusset` }), 'Side', 'Gusset panel.', { frame: 'flat', cls: 'pv-side' })}
        </div>
        <dl class="spec pack-spec"><dt>FLAVOUR</dt><dd><b>${f.no} ${f.name}</b> · ${f.desc}</dd><dt>COLOURS</dt><dd><span class="dot" style="background:${f.bg}"></span>${f.bg} &nbsp; <span class="dot" style="background:${f.bg2}"></span>${f.bg2} &nbsp; <span class="dot" style="background:${INK}"></span>Ink</dd><dt>MASCOT</dt><dd>${m.name}, ${m.role}</dd><dt>FRONT LINE</dt><dd>${f.tag}</dd><dt>MOTIF</dt><dd>${{ classic: 'Salt crystals', peri: 'Pixel chillies + flames', cream: 'Onion rings + herb leaves', cheese: 'Pixel cheese wedges', mint: 'Pixel mint leaves' }[f.id]}</dd></dl>
      </div>`;
    }).join('');
    el.innerHTML = [
      block(sub('8.1', 'The range'), lede('Same grid, same logo, same checker strip, same number system. Colour, character and motif change. Line them up and they read as one family; pick one up and it has its own personality.'),
        `<div class="grid g5 keep2 range-row">${GP.F.map((f) => `<figure class="art"><div class="frame bare">${GP.svg(320, 456, GP.pouchFlavour(f), { label: f.name + ' pack' })}</div><figcaption><b>${f.no} ${f.name}</b>${f.tag}</figcaption></figure>`).join('')}</div>`),
      block(sub('8.2', 'Pack anatomy'), fig(packAnatomy(), 'Front panel system', 'Every front carries the same eleven elements in the same places. Product identity ("Roasted makhana, fox nuts") is always legible at arm\'s length.')),
      block(sub('8.3', 'Flavour by flavour'), `<div class="tabs" role="tablist" aria-label="Flavour">${tabs}</div>${panels}`),
      block(sub('8.4', 'Format and finish'), `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>ITEM</th><th>RECOMMENDATION</th><th>STATUS</th></tr></thead><tbody>
        <tr><td>Format</td><td>Stand-up pouch with side gussets, resealable zip, tear notches both sides</td><td>Design-ready</td></tr>
        <tr><td>Size / net quantity</td><td>[To be confirmed with converter and product team]</td><td>Placeholder</td></tr>
        <tr><td>Finish</td><td>Soft-touch matte lamination; spot UV gloss on logo, mascot, makhana and flavour name</td><td>Recommended</td></tr>
        <tr><td>Special effects</td><td>Optional metallic gold ink on Makku's chain (Classic) and Dhamaka's cheese (Cheese Blast)</td><td>Optional</td></tr>
        <tr><td>Material</td><td>[Laminate structure and barrier spec to be set by packaging supplier]</td><td>Placeholder</td></tr>
        <tr><td>Mandatory declarations</td><td>Product name, ingredients, nutrition, veg/non-veg mark, FSSAI logo + licence no., manufacturer details, net quantity, MRP, batch, dates, customer care, allergens: spaces reserved, content to be supplied and verified</td><td>Placeholder</td></tr>
        <tr><td>Print</td><td>Rotogravure, CMYK + spot ink + white underlay; proof all five flavour colours against the swatches in Chapter 04</td><td>Recommended</td></tr>
      </tbody></table></div>`),
    ].join('');
    const btns = [...el.querySelectorAll('[role="tab"]')];
    const show = (b) => {
      btns.forEach((x) => { const on = x === b; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; el.querySelector('#' + x.getAttribute('aria-controls')).hidden = !on; });
    };
    btns.forEach((b, i) => {
      b.tabIndex = i ? -1 : 0;
      b.addEventListener('click', () => show(b));
      b.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const n = btns[(i + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length];
        show(n); n.focus();
      });
    });
  };

  /* ---------- 09 RAW ---------- */
  GP.sections.raw = (el) => {
    const F = GP.RAW.forest;
    let det = `<rect width="900" height="300" fill="#F5EDDC"/>`;
    det += GP.mithilaFish(70, 150, 2.1, -6) + GP.mithilaLotus(470, 150, 2.3) + GP.makhanaLeaf(730, 190, 130, F);
    det += GP.puff(700, 170, 28, { outline: 3, patch: '#7A5230', seed: 41 }) + GP.puff(760, 196, 22, { outline: 3, patch: '#7A5230', seed: 43 });
    det += [['FISH', 'Plenty and good luck', 80], ['LOTUS', 'The flower, the phool', 410], ['MAKHANA LEAF + SEED', 'The giant pond leaf and the plain puff', 620]].map(([a, b, x]) => GP.t(a, x, 270, { f: 'pixel', s: 11, c: F }) + GP.t(b, x, 288, { f: 'body', s: 12, c: F })).join('');
    el.innerHTML = [
      block(sub('9.1', 'GULLY POP Raw Makhana'), lede('Premium, unseasoned makhana sourced from Darbhanga, Bihar, for people who cook with it, season it themselves or eat it plain. The flavoured range shouts; this one speaks softly and still sounds like us.'),
        `<div class="raw-views">${fig(GP.svg(320, 456, GP.pouch(GP.rawFront()), { label: 'Raw makhana pouch mockup' }), 'Front · mockup', 'Cream soft-touch with forest ink and one spot of lotus pink.', { frame: 'bare' })}${fig(GP.svg(320, 456, GP.rawBack(), { label: 'Raw makhana back panel' }), 'Back panel', 'Origin story, ingredient and nutrition placeholders, regulatory block.', { frame: 'flat' })}${fig(GP.svg(100, 456, GP.rawSide(), { label: 'Raw makhana side panel' }), 'Side', '"The original Bihar crunch."', { frame: 'flat', cls: 'pv-side' })}</div>`),
      block(sub('9.2', 'Family resemblance'), `<div class="split"><div class="grid g2 keep2">${fig(GP.svg(320, 456, GP.pouch(GP.rawFront()), { label: 'Raw makhana pack' }), 'No.00 Raw', '', { frame: 'bare' })}${fig(GP.svg(320, 456, GP.pouchFlavour(GP.F[0]), { label: 'Classic Salted pack' }), 'No.01 Classic Salted', '', { frame: 'bare' })}</div>
        <div class="copy"><h4>Shared</h4><ul><li>Same pouch, seal band and grid.</li><li>Same logo, in the one-colour forest version.</li><li>Same number system: Raw is No.00, the source of the series.</li><li>Same pixel micro-type for labels and the origin line.</li></ul><h4>Different</h4><ul><li>No mascot, no burst, no checker: restraint is the premium signal.</li><li>Gloock serif for the product name, the only place it appears.</li><li>Mithila-inspired double-line border, fish and lotus drawn in single-colour line-work.</li><li>The makhana is shown plain, never golden, roasted or seasoned.</li></ul>
        <h4>Lines</h4>${chips(['STRAIGHT FROM THE SOURCE.', 'THE ORIGINAL BIHAR CRUNCH.', 'FROM THE PONDS OF MITHILA.'])}</div></div>`),
      block(sub('9.3', 'Illustration details'), lede('Drawn after Mithila painting conventions (double outlines, line hatching, fish and lotus) but simplified to a modern single-colour line. A respectful nod to the region rather than a copy of any painting.'), fig(GP.svg(900, 300, det, { label: 'Raw line illustration details: fish, lotus, makhana leaf and seeds' }), '', '')),
    ].join('');
  };

  /* ---------- 10 COLLECTION ---------- */
  function studio() {
    const W = 1600, H = 900, P = pouchDefs(['classic', 'peri', 'cream', 'cheese', 'mint']);
    const g1 = GP.uid('st'), g2 = GP.uid('st'), g3 = GP.uid('st');
    let s = P.defs + `<defs><radialGradient id="${g1}" cx=".5" cy=".38" r=".75"><stop offset="0" stop-color="#4A2A9C"/><stop offset=".55" stop-color="#21114F"/><stop offset="1" stop-color="#0B0718"/></radialGradient>
      <linearGradient id="${g2}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF7E6"/><stop offset="1" stop-color="#CDBFA6"/></linearGradient>
      <linearGradient id="${g3}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset=".4" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient></defs>`;
    s += `<rect width="${W}" height="${H}" fill="url(#${g1})"/>`;
    s += `<rect x="0" y="700" width="${W}" height="200" fill="#08050F" opacity=".75"/>`;
    for (let i = 0; i < 7; i++) s += `<path d="M${200 + i * 200},0 L${260 + i * 200},0 L${120 + i * 200},700 L${60 + i * 200},700Z" fill="#fff" opacity=".025"/>`;
    s += `<ellipse cx="800" cy="360" rx="560" ry="250" fill="${C.yellow}" opacity=".14" filter="url(#gp-blur12)"/>`;
    s += GP.puffs(14, 40, 40, 1520, 300, 71, { rmin: 6, rmax: 12, roast: true }).replace(/<g>/g, '<g opacity=".5" filter="url(#gp-blur2)">');
    const set = [['classic', 250, 640], ['peri', 525, 590], ['cheese', 800, 530], ['cream', 1075, 590], ['mint', 1350, 640]];
    set.forEach(([k, cx, top]) => {
      const fl = GP.flavour(k);
      s += `<ellipse cx="${cx}" cy="${top - 170}" rx="150" ry="190" fill="${fl.bg === C.bottle ? C.lime : fl.bg}" opacity=".45" filter="url(#gp-blur12)"/>`;
      s += `<path d="M${cx - 120},${top} V780 A120,22 0 0,0 ${cx + 120},780 V${top}Z" fill="url(#${g2})"/><path d="M${cx - 120},${top} V780 A120,22 0 0,0 ${cx + 120},780 V${top}Z" fill="url(#${g3})"/><ellipse cx="${cx}" cy="${top}" rx="120" ry="22" fill="#FFFAF0"/>`;
      s += `<ellipse cx="${cx}" cy="${top + 2}" rx="105" ry="12" fill="#000" opacity=".3" filter="url(#gp-blur2)"/>`;
      s += P.use(k, cx - 125, top - 352, 0.78);
    });
    // mid-air puffs + seasoning
    [[390, 300, 24, 'peri'], [660, 250, 28, 'cheese'], [950, 270, 22, 'cream'], [1220, 320, 26, 'mint'], [130, 420, 30, 'classic'], [1470, 430, 28, 'peri'], [700, 640, 20, 'classic'], [930, 650, 18, 'cheese']].forEach(([x, y, r, k], i) => {
      const fl = GP.flavour(k);
      s += GP.puff(x, y, r, { roast: true, dust: fl.dust, seed: 200 + i, shadow: false });
      s += GP.scatter(x - 60, y - 40, 120, 80, 10, i + 9, (px, py, rnd) => `<circle cx="${GP.r1(px)}" cy="${GP.r1(py)}" r="${GP.r1(1 + rnd() * 2.2)}" fill="${fl.dust || '#F3E2BC'}" opacity=".8"/>`);
    });
    // foreground depth-of-field puffs
    s += `<g filter="url(#gp-blur12)">${GP.puff(80, 830, 90, { roast: true, seed: 5 })}${GP.puff(1530, 820, 100, { roast: true, seed: 9 })}${GP.puff(1380, 880, 60, { roast: true, seed: 12 })}</g>`;
    s += `<rect width="${W}" height="${H}" fill="#fff" filter="url(#gp-grain)" opacity=".18"/>`;
    return GP.svg(W, H, s, { label: 'Studio product shot: the five GULLY POP flavour pouches on cream plinths with coloured rim light and floating makhana' });
  }
  function hero(fl, n) {
    const P = pouchDefs([fl.id]), g = GP.uid('hg');
    let s = P.defs + `<defs><radialGradient id="${g}" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="${fl.bg === C.bottle ? '#1E7A4E' : fl.bg}"/><stop offset="1" stop-color="${fl.shade}"/></radialGradient></defs><rect width="400" height="500" fill="url(#${g})"/>`;
    s += `<path d="M0,380 Q200,350 400,380 V500 H0Z" fill="#000" opacity=".12"/>`;
    s += `<ellipse cx="200" cy="420" rx="150" ry="18" fill="#000" opacity=".35" filter="url(#gp-soft)"/>`;
    s += P.use(fl.id, 92, 80, 0.68, n % 2 ? 5 : -5);
    s += GP.puffs(7, 40, 400, 320, 70, 50 + n, { rmin: 12, rmax: 22, roast: true, dust: fl.dust, shadow: true });
    s += GP.puff(330, 140, 20, { roast: true, dust: fl.dust, seed: 70 + n }) + GP.puff(70, 200, 16, { roast: true, dust: fl.dust, seed: 80 + n });
    return GP.svg(400, 500, s, { label: `${fl.name} hero product shot` });
  }
  function shelf() {
    const W = 1400, H = 1060, P = pouchDefs(['classic', 'peri', 'cream', 'cheese', 'mint', 'raw']);
    let s = P.defs + `<rect width="${W}" height="${H}" fill="#E7DFD2"/><rect width="${W}" height="${H}" fill="url(#gp-grid)" opacity=".5"/>`;
    s += `<rect x="0" y="${H - 60}" width="${W}" height="60" fill="#CFC5B4"/>`;
    s += `<rect x="70" y="40" width="20" height="${H - 100}" fill="${INK}"/><rect x="${W - 90}" y="40" width="20" height="${H - 100}" fill="${INK}"/>`;
    // header board
    s += `<rect x="70" y="40" width="${W - 140}" height="150" fill="${INK}"/>` + GP.checker(70, 172, W - 140, 18, 9, C.yellow, INK);
    s += GP.logoAt('primary', 110, 52, 170, { spark: false });
    s += GP.t('THE SNACK AISLE', 330, 108, { f: 'head', s: 60, c: C.yellow }) + GP.t('JUST GOT LOUD.', 330, 160, { f: 'head', s: 60, c: '#fff' });
    s += GP.put(GP.mascot('dhamaka', { expr: 'hype' }), 1010, 30, 0.55) + GP.put(GP.mascot('chillu', { expr: 'gg' }), 1150, 40, 0.5);
    s += GP.pix('ROASTED MAKHANA - FOX NUTS - FROM DARBHANGA', 1290, 26, 1.6, INK, { a: 'end' });
    const rows = [[['classic', 4], ['peri', 3]], [['cream', 3], ['cheese', 4]], [['mint', 4], ['raw', 3]]];
    const sc = 0.5, pw = 320 * sc, ph = 456 * sc;
    rows.forEach((row, r) => {
      const base = 450 + r * 255;
      let i = 0;
      row.forEach(([k, n]) => { for (let j = 0; j < n; j++) { s += P.use(k, 110 + i * 168, base - ph + 6, sc); i++; } });
      s += `<rect x="90" y="${base}" width="${W - 180}" height="14" fill="#2A2430"/><rect x="90" y="${base + 14}" width="${W - 180}" height="30" fill="${C.yellow}" stroke="${INK}" stroke-width="2"/>`;
      let x = 110;
      row.forEach(([k, n]) => {
        const name = k === 'raw' ? 'RAW MAKHANA' : GP.flavour(k).name.toUpperCase();
        s += GP.t(name, x + 6, base + 34, { f: 'pixel', s: 11, c: INK }) + `<rect x="${x + n * 168 - 96}" y="${base + 18}" width="80" height="22" fill="#fff" stroke="${INK}" stroke-width="1.5"/>` + GP.t('₹[MRP]', x + n * 168 - 56, base + 34, { f: 'body', s: 12, wt: 800, c: INK, a: 'middle' });
        x += n * 168;
      });
    });
    // wobbler + standee
    s += `<path d="M720,705 L720,640" stroke="#9AA6B8" stroke-width="3"/><g transform="rotate(-10 720 600)"><circle cx="720" cy="600" r="54" fill="${C.pink}" stroke="${INK}" stroke-width="4"/>${GP.t('NEW!', 720, 592, { f: 'sign', s: 26, c: '#fff', a: 'middle', sc: INK, sw: 4 })}${GP.t('5 FLAVOURS', 720, 618, { f: 'pixel', s: 10, c: INK, a: 'middle' })}</g>`;
    s += `<ellipse cx="150" cy="1020" rx="130" ry="16" fill="#000" opacity=".25"/>` + GP.put(GP.mascot('makku', { expr: 'cool' }), 10, 640, 1.28);
    s += GP.bubble(220, 640, 200, 56, ['TAKE TWO.', "I'LL WAIT."], { tail: 'bl', s: 20, lh: 21, shadow: true, r: 3 });
    return GP.svg(W, H, s, { label: 'Retail shelf display with colour-blocked GULLY POP pouches, header board, price strips, wobbler and Makku standee' });
  }
  function flatArt(fl) {
    let s = `<rect width="1000" height="640" fill="#fff"/><rect width="1000" height="640" fill="url(#gp-grid)" opacity=".6"/>`;
    const y = 80, panels = [['SIDE GUSSET', 40, 100, GP.packSide(fl)], ['FRONT', 140, 320, GP.packFront(fl)], ['SIDE GUSSET', 460, 100, GP.packSide(fl)], ['BACK', 560, 320, GP.packBack(fl)]];
    s += `<rect x="30" y="${y - 10}" width="860" height="476" fill="none" stroke="${C.red}" stroke-width="1.5" stroke-dasharray="6 4"/>`;
    panels.forEach(([lab, x, w, art]) => {
      const cid = GP.uid('fa');
      s += `<defs><clipPath id="${cid}"><rect x="0" y="0" width="${w}" height="456"/></clipPath></defs><g transform="translate(${x} ${y})"><g clip-path="url(#${cid})">${art}</g><rect width="${w}" height="456" fill="none" stroke="${INK}" stroke-width="1"/></g>`;
      s += GP.t(lab, x + w / 2, y - 22, { f: 'pixel', s: 11, c: INK, a: 'middle' });
    });
    [140, 460, 560].forEach((x) => (s += `<path d="M${x},${y - 14} V${y + 470}" stroke="${C.purple}" stroke-width="1.5" stroke-dasharray="8 5"/>`));
    s += `<path d="M30,${y + 30} H890" stroke="${C.sky}" stroke-width="1.5" stroke-dasharray="3 3"/><path d="M30,${y + 48} H890" stroke="${C.green}" stroke-width="2"/>`;
    const leg = [[C.red, 'dash', 'BLEED 3 MM'], [C.purple, 'dash', 'FOLD / GUSSET'], [C.sky, 'dot', 'HEAT SEAL'], [C.green, 'line', 'ZIP LINE']];
    leg.forEach(([c, t, l], i) => (s += `<path d="M${910},${y + 20 + i * 40} H${950}" stroke="${c}" stroke-width="2" stroke-dasharray="${t === 'dash' ? '6 4' : t === 'dot' ? '3 3' : '0'}"/>` + GP.t(l, 910, y + 38 + i * 40, { f: 'pixel', s: 8, c: INK })));
    s += GP.t('Artwork is scaled. Final dimensions to be set with the converter; keep text 5 mm inside folds and seals.', 30, 600, { f: 'body', s: 13, c: INK });
    return GP.svg(1000, 640, s, { label: `${fl.name} flat artwork with dieline marks` });
  }
  GP.sections.collection = (el) => {
    el.innerHTML = [
      block(sub('10.1', 'The collection'), lede('Hero photography direction for the range: deep purple studio, cream plinths, each pack backlit in its own colour, makhana suspended mid-air with seasoning dust.'), fig(studio(), 'Studio collection shot', 'Rendered as a styled vector comp. Brief for the photographer: three-quarter height plinths, coloured rim gels per pack, puffs on fishing line, shallow depth of field in the foreground.')),
      block(sub('10.2', 'Individual mockups'), `<div class="grid g5 keep2">${GP.F.map((f, i) => fig(hero(f, i), f.name, `On its own colour, with a spill of ${f.id === 'classic' ? 'lightly salted' : 'seasoned'} makhana.`)).join('')}</div>`),
      block(sub('10.3', 'Retail shelf'), lede('Colour-blocked by flavour so the range builds one loud wall. Header board, price strips, a NEW! wobbler and a Makku standee to stop shoppers mid-aisle.'), fig(shelf(), 'Shelf display', 'Prices are placeholders. The raw makhana block sits at eye level for planned shoppers; flavours own the impulse zones.')),
      block(sub('10.4', 'Flat packaging artwork'), fig(flatArt(GP.F[1]), 'Peri Peri · print layout', 'Front, back and both gussets on one sheet with bleed, fold, seal and zip guides. All five flavours share this dieline.'),
        `<div class="grid g6 keep2">${GP.F.map((f) => `<div class="frame flat">${GP.svg(320, 456, GP.packFront(f), { label: f.name + ' flat front artwork' })}</div>`).join('')}<div class="frame flat">${GP.svg(320, 456, GP.rawFront(), { label: 'Raw makhana flat front artwork' })}</div></div>`),
    ].join('');
  };

  /* ---------- 16 LAUNCH ---------- */
  function keyVisual() {
    const W = 1600, H = 1000, P = pouchDefs(['classic', 'peri', 'cream', 'cheese', 'mint']);
    let s = P.defs + `<rect width="${W}" height="${H}" fill="${C.orange}"/>`;
    const cx = 800, cy = 520;
    let rays = '';
    for (let i = 0; i < 32; i++) {
      const a0 = (i / 32) * Math.PI * 2, a1 = ((i + 0.5) / 32) * Math.PI * 2, R = 1400;
      if (i % 2 === 0) rays += `M${cx},${cy} L${GP.r1(cx + Math.cos(a0) * R)},${GP.r1(cy + Math.sin(a0) * R)} L${GP.r1(cx + Math.cos(a1) * R)},${GP.r1(cy + Math.sin(a1) * R)}Z `;
    }
    s += `<path d="${rays}" fill="${C.yellow}" opacity=".85"/>`;
    s += GP.halftone(0, 0, W, H, 16, INK, { dir: 'radial', max: 1.2, min: 4.5, op: 0.14 });
    s += GP.burst(cx, 470, 470, 26, '#fff', { sc: INK, sw: 7, inner: 0.84, seed: 12 });
    s += GP.checker(0, 0, W, 26, 13, INK, C.cream);
    // flying makhana with speed lines
    [[180, 200, 40], [1420, 180, 46], [1490, 520, 34], [110, 560, 36], [430, 120, 26], [1180, 110, 28], [330, 380, 22], [1300, 380, 24]].forEach(([x, y, r], i) => {
      const dx = x < cx ? -1 : 1;
      s += `<path d="M${x - dx * r * 1.2},${y - r * 0.4} h${-dx * r * 2.4} M${x - dx * r * 1.2},${y + r * 0.2} h${-dx * r * 1.6}" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
      s += GP.puff(x, y, r, { outline: 3.2, roast: true, dust: GP.F[i % 5].dust, seed: 300 + i });
    });
    s += GP.put(GP.mascot('tadka', { expr: 'spicy' }), 210, 150, 1.0) + GP.put(GP.mascot('dhamaka', { expr: 'hype' }), 1150, 140, 1.0);
    s += GP.logoAt('primary', 520, 70, 560, { face: C.yellow, pop: C.orange });
    // pouch fan
    [['classic', -16, 470], ['peri', -8, 610], ['cheese', 0, 740], ['cream', 8, 870], ['mint', 16, 1010]].forEach(([k, r, x], i) => {
      const y = [520, 480, 460, 480, 520][i];
      s += P.use(k, x - 120, y, 0.75, r);
    });
    s += GP.put(GP.mascot('chillu', { expr: 'gg' }), 60, 470, 1.25) + GP.put(GP.mascot('jugaad', { expr: 'deal' }), 1250, 470, 1.25) + GP.put(GP.mascot('makku', { expr: 'hype' }), 702, 672, 0.82);
    // HUD + type
    s += GP.pix('1UP  GULLY GANG', 40, 50, 3.4, INK) + GP.pix('HI-SCORE 999999', W - 40, 50, 3.4, INK, { a: 'end' });
    s += GP.t('pop karo', 1110, 486, { f: 'tag', s: 70, c: C.pink, sc: INK, sw: 8, a: 'middle', r: -12 });
    s += GP.t('पॉप करो!', 418, 488, { f: 'desi', s: 50, c: C.purple, sc: '#fff', sw: 8, a: 'middle', r: -8 });
    s += `<rect x="0" y="${H - 120}" width="${W}" height="120" fill="${INK}"/>` + GP.checker(0, H - 132, W, 12, 6, C.yellow, INK);
    s += GP.t('PHOOL ATTITUDE.', 40, H - 34, { f: 'head', s: 104, c: C.yellow, tl: 640 });
    s += GP.t('ROASTED MAKHANA FROM DARBHANGA, BIHAR', W - 40, H - 72, { f: 'pixel', s: 16, c: C.cream, a: 'end' }) + GP.t('5 FLAVOURS · NOW POPPING [DATE] · @GULLYPOP', W - 40, H - 40, { f: 'pixel', s: 16, c: C.green, a: 'end' });
    return GP.svg(W, H, s, { label: 'Launch key visual: GULLY POP logo, all five characters and five pouches exploding out of a yellow and orange sunburst' });
  }
  GP.sections.launch = (el) => {
    el.innerHTML = [
      block(sub('16.1', 'The key visual'), lede('Every part of the system in one frame: the logo, the gang, the five packs, the sunburst, flying makhana, pixel HUD, graffiti and Devanagari. Use it for the launch day post, the website hero and out-of-home.'), fig(keyVisual(), 'GULLY POP · Launch', 'Crops: 16:9 web hero and billboards as shown; centre-crop to 4:5 for the feed (logo + packs + Makku), 9:16 for stories with the gang stacked above and below.')),
      `<div class="signoff"><p class="label">THE LAST WORD</p><p class="signoff-line">GULLY POP.<br><span>POP DIFFERENT.</span></p><p class="lede">Built to be impossible to ignore. Now go make it loud.</p></div>`,
    ].join('');
  };
})();
