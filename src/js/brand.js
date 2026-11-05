/* GULLY POP — chapters 01–06: cover, concept, logo lab, logo system, colour, type, graphic language.
   Also defines chapter kickers + header art used by the page shell. */
(function () {
  const GP = window.GP, C = GP.C, INK = C.ink;

  /* ---------- shared page helpers ---------- */
  const H = (GP.H = {
    sub: (k, t) => `<h3 class="sub"><span class="k">${k}</span>${t}</h3>`,
    fig: (svg, title, cap, o = {}) =>
      `<figure class="art${o.cls ? ' ' + o.cls : ''}"${o.style ? ` style="${o.style}"` : ''}><div class="frame${o.frame ? ' ' + o.frame : ''}">${svg}</div>${title || cap ? `<figcaption>${title ? `<b>${title}</b>` : ''}${cap || ''}</figcaption>` : ''}</figure>`,
    block: (...parts) => `<div class="block">${parts.join('')}</div>`,
    lede: (t) => `<p class="lede">${t}</p>`,
    chips: (arr) => `<div class="chips">${arr.map((c) => `<span class="chip">${c}</span>`).join('')}</div>`,
  });
  const { sub, fig, block, lede, chips } = H;

  /* ---------- chapter kickers + header art ---------- */
  GP.KICKERS = {
    concept: "Bihar's legendary makhana, handed a mic. A street-culture snack brand that is loud on purpose.",
    logoLab: 'Five routes, from arcade cabinet to spray tag. What we kept, what we binned, and why.',
    logoSystem: 'One loud primary, a compact lockup, a pixel coin, a mascot roundel and a one-colour workhorse.',
    colour: 'Five core colours carry the brand. Each flavour then owns a loud pair of its own.',
    type: 'Signboard shouts, compressed headlines, pixel captions, a graffiti hand and a Devanagari accent.',
    graphics: 'The Gully Kit: stickers, bursts, pixels, halftone and spray. Pick three per layout, never all of them.',
    gang: 'Five makhana on one platform-toy body, with five very different attitudes.',
    packs: 'One family, five personalities. Matte stand-up pouches built to win the shelf and the camera roll.',
    raw: 'The quiet sibling. Unseasoned makhana from Darbhanga in cream, forest green and Mithila line-work.',
    collection: 'All five together: the studio shot, the retail shelf and the flat artwork for print.',
    instagram: 'A feed that looks like one brand and never like one template.',
    campaign: 'Five campaigns that take GULLY POP from teaser to street culture.',
    reels: 'Covers, hooks and storyboards for ten launch reels. Fast cuts, pixel wipes, loud crunch.',
    posters: 'Ten posters, ten different ideas, one unmistakable brand.',
    merch: 'Wear it, stick it, collect it. GULLY POP as a lifestyle brand.',
    launch: 'Everything at once. The key visual that opens the door.',
  };
  const mini = (inner, w = 200, h = 200) => GP.svg(w, h, inner);
  GP.CH_ART = {
    concept: () => mini(GP.puffO(100, 100, 70)),
    logoLab: () => mini(GP.icon('star', 19, 19, 18, { '#': C.yellow, sh: C.pink })),
    logoSystem: () => GP.logoSVG('monogram'),
    colour: () => mini([C.yellow, C.orange, C.pink, C.green, C.cream].map((c, i) => `<circle cx="${50 + (i % 3) * 50}" cy="${60 + Math.floor(i / 3) * 70}" r="40" fill="${c}" stroke="${INK}" stroke-width="5"/>`).join('')),
    type: () => mini(GP.t('Aa', 100, 140, { f: 'sign', s: 110, c: C.yellow, a: 'middle', sc: INK, sw: 8, ex: 6 })),
    graphics: () => mini(GP.burst(100, 100, 92, 14, C.yellow, { sc: INK, sw: 6 }) + GP.bolt(76, 52, 96, C.pink, { sc: INK, sw: 5 })),
    gang: () => mini(GP.mascotBadge('chillu', 100, 100, 92, { bg: C.yellow, dy: 124, sw: 6 })),
    packs: () => GP.svg(320, 456, GP.pouchFlavour(GP.F[1])),
    raw: () => mini(GP.mithilaLotus(100, 110, 1.6, '#F5EDDC', GP.RAW.lotus)),
    collection: () => mini(GP.icon('crown', 10, 46, 20, { '#': C.ink, w: C.pink })),
    instagram: () => mini(GP.icon('heart', 10, 18, 20, { '#': C.ink, w: C.yellow })),
    campaign: () => mini(GP.burst(100, 100, 94, 12, C.yellow, { sc: INK, sw: 6 }) + GP.t('POP!', 100, 122, { f: 'sign', s: 54, c: INK, a: 'middle', r: -8 })),
    reels: () => mini(GP.icon('play', 34, 30, 20, { '#': C.green })),
    posters: () => mini(`<rect x="38" y="20" width="124" height="164" fill="${C.pink}" stroke="${INK}" stroke-width="6" transform="rotate(-6 100 100)"/>` + GP.tape(58, 12, 80, -12) + GP.t('POP', 100, 120, { f: 'head', s: 64, c: C.yellow, a: 'middle', sc: INK, sw: 5, r: -6 })),
    merch: () => mini(GP.icon('bag', 30, 20, 20, { '#': C.yellow, o: C.yellow, w: C.pink })),
    launch: () => mini(GP.icon('sparkle', 30, 30, 20, { '#': C.ink })),
  };

  /* ---------- COVER ---------- */
  function lineup(w = 800, h = 560) {
    let s = GP.burst(400, 300, 300, 22, '#fff', { sc: INK, sw: 5, inner: 0.82, seed: 4 });
    s += `<circle cx="400" cy="300" r="190" fill="url(#gp-ht-yellow)" opacity=".9"/>`;
    s += GP.puff(70, 90, 26, { outline: 3, roast: true, seed: 2 }) + GP.puff(720, 120, 30, { outline: 3, roast: true, seed: 4 }) + GP.puff(760, 360, 20, { outline: 3, roast: true, seed: 6 }) + GP.puff(40, 330, 18, { outline: 3, roast: true, seed: 9 });
    s += GP.sparkle(640, 60, 18, C.pink, { sc: INK, sw: 3 }) + GP.sparkle(150, 40, 12, C.orange, { sc: INK, sw: 3 }) + GP.icon('star', 680, 420, 4, { '#': C.purple });
    s += `<ellipse cx="400" cy="532" rx="360" ry="20" fill="${INK}" opacity=".18"/>`;
    s += GP.put(GP.mascot('tadka', { expr: 'rage' }), 132, 8, 0.95) + GP.put(GP.mascot('dhamaka', { expr: 'hype' }), 440, 0, 0.95);
    s += GP.put(GP.mascot('chillu', { expr: 'chill' }), 18, 236, 0.95) + GP.put(GP.mascot('jugaad', { expr: 'smooth' }), 556, 236, 0.95) + GP.put(GP.mascot('makku', { expr: 'cool' }), 262, 176, 1.16);
    s += GP.bubble(300, 120, 120, 44, ['SUP, BIHAR.'], { tail: 'br', s: 20, shadow: true, r: -5 });
    return GP.svg(w, h, s, { label: 'The Gully Gang: Makku, Tadka, Chillu, Dhamaka and Jugaad posing together with flying makhana' });
  }
  GP.lineup = lineup;
  GP.sections.cover = (el) => {
    el.innerHTML = `<div class="cover"><div class="cover-ht"></div><div class="cover-in">
      <div class="cover-copy">
        <div class="label cover-meta"><span>BRAND BOOK V1.0</span><span>NOV 2026</span><span>DARBHANGA, BIHAR</span></div>
        <div class="cover-logo">${GP.logoSVG('primary', { face: '#fff', label: 'GULLY POP primary logo' })}</div>
        <p class="pull">Phool attitude.</p>
        <p class="lede">Identity, characters, packaging and launch campaign for GULLY POP, a makhana snack brand that treats a Bihar classic like a streetwear drop.</p>
        <div class="chips"><span class="chip">16 CHAPTERS</span><span class="chip">5 FLAVOURS + RAW</span><span class="chip">5 CHARACTERS</span><span class="chip">PRESS START &#9656; SCROLL</span></div>
      </div>
      <div class="cover-art">${lineup()}</div>
    </div></div>`;
  };

  /* ---------- 01 CONCEPT ---------- */
  function beforeAfter() {
    let a = `<rect x="0" y="0" width="300" height="300" fill="#D9D3CA"/>`;
    a += `<rect x="96" y="96" width="108" height="140" rx="14" fill="#BFB8AE" stroke="#6E675F" stroke-width="4"/><rect x="88" y="80" width="124" height="26" rx="6" fill="#A39C92" stroke="#6E675F" stroke-width="4"/><rect x="110" y="140" width="80" height="40" fill="#E6E1DA" stroke="#6E675F" stroke-width="2"/>`;
    a += GP.t('MAKHANA', 150, 166, { f: 'body', s: 13, wt: 600, c: '#6E675F', a: 'middle' }) + GP.t('z z z', 222, 92, { f: 'pixel', s: 14, c: '#6E675F' });
    a += GP.t('BEFORE', 18, 34, { f: 'pixel', s: 14, c: '#6E675F' }) + GP.t('Quiet jar. Back of the shelf.', 150, 276, { f: 'body', s: 14, c: '#6E675F', a: 'middle' });
    let b = `<rect x="300" y="0" width="300" height="300" fill="${C.yellow}"/>` + GP.burst(450, 160, 150, 16, '#fff', { sc: INK, sw: 4, seed: 2 });
    b += GP.put(GP.mascot('makku', { expr: 'hype' }), 372, 52, 0.66) + GP.puff(330, 220, 16, { outline: 2.5, roast: true, seed: 3 }) + GP.puff(572, 90, 18, { outline: 2.5, roast: true, seed: 5 });
    b += GP.t('AFTER', 318, 34, { f: 'pixel', s: 14, c: INK }) + GP.t('POP!', 540, 238, { f: 'sign', s: 40, c: C.orange, sc: INK, sw: 5, a: 'middle', r: -10, ex: 3 });
    b += `<rect x="300" y="256" width="300" height="44" fill="${INK}"/>` + GP.t('Same seed. New energy.', 450, 284, { f: 'head', s: 22, w: 75, c: C.yellow, a: 'middle' });
    return GP.svg(600, 300, a + b + `<path d="M300,0 V300" stroke="${INK}" stroke-width="5"/>`, { label: 'Before: a plain makhana jar on a grey shelf. After: Makku bursting out in yellow with POP' });
  }
  function sliders() {
    const rows = [['POLITE', 'LOUD', 9], ['SERIOUS', 'FUNNY', 8], ['TRADITIONAL', 'STREET', 8], ['GATEKEEP', 'SHARE', 9], ['PREMIUM', 'GULLY', 5]];
    let s = `<rect width="560" height="300" fill="${INK}"/>`;
    rows.forEach(([l, r, v], i) => {
      const y = 34 + i * 54;
      s += GP.t(l, 20, y + 14, { f: 'pixel', s: 12, c: '#9C93A3' }) + GP.t(r, 540, y + 14, { f: 'pixel', s: 12, c: C.yellow, a: 'end' });
      for (let k = 0; k < 10; k++) s += `<rect x="${20 + k * 52}" y="${y + 22}" width="46" height="14" fill="${k < v ? [C.yellow, C.orange, C.pink, C.green, C.cream][i] : '#2E2733'}"/>`;
    });
    return GP.svg(560, 300, s, { label: 'Personality sliders: loud 9 of 10, funny 8, street 8, share 9, premium-to-gully 5' });
  }
  function taglineLockup() {
    let s = `<rect width="600" height="300" fill="${INK}"/>` + GP.halftone(300, 0, 300, 300, 12, C.purple, { dir: 'right', max: 4.5 });
    s += GP.icon('lotus', 40, 44, 6, { '#': C.pink });
    s += GP.t('PHOOL', 120, 150, { f: 'sign', s: 92, c: C.yellow, sc: INK, sw: 6, ex: 6, exc: C.orange, sk: -7 });
    s += GP.t('ATTITUDE.', 40, 240, { f: 'head', s: 108, c: '#fff', tl: 520 });
    s += GP.t('phool makhana + full attitude', 560, 280, { f: 'pixel', s: 11, c: C.green, a: 'end' });
    return GP.svg(600, 300, s, { label: 'Master tagline lockup: PHOOL ATTITUDE.' });
  }
  GP.sections.concept = (el) => {
    const pillars = [
      ['LOUD ON PURPOSE', 'Big type, big colour, big jokes. We would rather be screenshotted than ignored.', C.yellow],
      ['BIHAR, UNAPOLOGETICALLY', 'Darbhanga is our origin story, told with pride and without clichés.', C.orange],
      ['MADE FOR THE FEED', 'Every pack, post and character is designed to be shared, collected and remixed.', C.pink],
      ['SNACK, NOT SERMON', 'We talk taste, crunch and culture. No wellness lectures, no guilt trips, no claims.', C.green],
    ];
    const people = [
      ['THE HOSTEL CREW', '18–22', 'Late nights, shared packs, group chats that never sleep.', 'Something new to pass around.', 'Reels, campus stalls, quick-commerce'],
      ['THE DESK SNACKER', '22–28', 'First job, a drawer stash, Friday plans.', "A snack that doesn't feel like a compromise.", 'LinkedIn memes, office pantries, online orders'],
      ['THE GYM REGULAR', '18–30', 'Tracks everything, snacks between sessions.', "A crunchy snack they actually look forward to. (The nutrition panel lives on the back; we don't sell on it.)", 'Gym-floor posters, creator collabs'],
      ['THE CURIOUS SCROLLER', '16–25', 'Finds brands through memes and packaging.', 'Something worth posting about.', 'Instagram, YouTube Shorts, friends'],
    ];
    const tags = [
      ['POP DIFFERENT.', 'Clear and confident, but any brand could say it.', 'SIGN-OFF'],
      ['FROM THE GULLY. TO THE WORLD.', 'Great origin story; too long for a pack front.', 'CAMPAIGN LINE'],
      ['SNACK LOUD.', 'Punchy. Easy for a competitor to borrow.', 'SOCIAL ONLY'],
      ['NO BORING BITES.', 'Defines us by what we are not.', 'BINNED'],
      ['THE CRUNCH CULTURE.', 'Sounds like a café chain.', 'BINNED'],
      ['BORN TO POP.', 'Fun, a little generic.', 'BINNED'],
      ['SMALL SEED. BIG MOUTH.', 'Product truth and personality in four words.', 'CAMPAIGN LINE'],
      ['POP KARO!', 'Hinglish for "go on, pop it". Chantable, works as a CTA and a hashtag.', 'RALLY CRY'],
      ['PHOOL ATTITUDE.', 'Phool makhana + the Hinglish "full attitude". Only makhana can say it.', 'MASTER TAGLINE'],
    ];
    el.innerHTML = [
      block(sub('1.1', 'The idea'), `<div class="split"><div class="copy">
        <p class="pull">Taking Bihar's legendary makhana and giving it a completely new street-culture identity.</p>
        <p>Makhana has always been the quiet one: puja thalis, fasting plates, nani's steel dabba. Meanwhile the snack aisle got loud. GULLY POP takes the same humble puff from the ponds of Darbhanga and hands it the mic: street swagger, internet humour, a gang of characters and five flavours with attitude.</p>
        <p><b>Positioning.</b> For Gen Z snackers bored of the same chips and namkeen, GULLY POP is the makhana brand from Darbhanga that is loud, funny and made for sharing, because it sells a Bihar classic on flavour, fun and attitude, not on a diet plan.</p>
      </div>${fig(beforeAfter(), 'The glow-up', 'The whole brand in one comic: the same seed, re-introduced with confidence.')}</div>`),
      block(sub('1.2', 'Brand pillars'), `<div class="grid g4">${pillars.map(([t, d, c]) => `<div class="pillar" style="--c:${c}"><span class="label">PILLAR</span><h4>${t}</h4><p>${d}</p></div>`).join('')}</div>`),
      block(sub('1.3', 'Who it is for'), lede('Gen Z, college students, young professionals, fitness regulars and anyone hunting for a more interesting snack. Four mindsets we design for:'),
        `<div class="grid g4">${people.map(([n, a, who, want, where]) => `<div class="persona"><div class="label">${a}</div><h4>${n}</h4><p>${who}</p><dl class="spec"><dt>WANTS</dt><dd>${want}</dd><dt>FINDS US</dt><dd>${where}</dd></dl></div>`).join('')}</div>`),
      block(sub('1.4', 'Personality'), `<div class="split">${fig(sliders(), 'Where we sit', 'Bold, playful, unapologetic, street-smart. Premium in craft, gully in attitude.')}<div class="copy">
        <h4>We are</h4>${chips(['BOLD', 'PLAYFUL', 'UNAPOLOGETIC', 'QUIRKY', 'STREET-SMART', 'YOUTHFUL', 'SLIGHTLY REBELLIOUS', 'FUNNY', 'INSTAGRAMMABLE'])}
        <h4>We are not</h4>${chips(['PREACHY', 'MEAN', 'TRADITIONAL NAMKEEN', 'BEIGE "HEALTH FOOD"', 'TRYING TOO HARD'])}
        <p class="muted">Rebellious means breaking snack-aisle rules, never punching down at people, places or communities.</p></div></div>`),
      block(sub('1.5', 'Tagline'), lede('We tested the brief\'s lines and wrote our own. The winner is a pun only makhana can own; the rest each get a job.'),
        `<div class="split">${fig(taglineLockup(), 'Master tagline: PHOOL ATTITUDE.', 'Makhana is sold as "phool makhana". Say it with a Bihari accent and "phool" becomes "full". Full attitude, from the flower seed.')}
        <div class="tbl-wrap"><table class="tbl" style="min-width:0"><thead><tr><th>LINE</th><th>READ</th><th>JOB</th></tr></thead><tbody>${tags.map(([l, r, v]) => `<tr><td><b>${l}</b></td><td>${r}</td><td><span class="chip"${v === 'MASTER TAGLINE' ? ' style="background:var(--yellow)"' : v === 'BINNED' ? ' style="opacity:.55"' : ''}>${v}</span></td></tr>`).join('')}</tbody></table></div></div>`),
      block(sub('1.6', 'Tone of voice'), `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>SAY</th><th>NOT</th><th>WHY</th></tr></thead><tbody>
        <tr><td><b>"Heat on. Boring off."</b></td><td>"A delicious spicy snack for the whole family."</td><td>Short, rhythmic, a little cocky.</td></tr>
        <tr><td><b>"Bihar has entered the chat."</b></td><td>"An authentic traditional heritage product."</td><td>Pride through confidence, not museum words.</td></tr>
        <tr><td><b>"Tear. Pour. Repeat."</b></td><td>"Guilt-free healthy munching!"</td><td>We never sell on health or guilt.</td></tr>
        <tr><td><b>"Bro, lag mat kar."</b></td><td>Slang that mocks a group, region or body type.</td><td>Hinglish is welcome; punching down is not.</td></tr>
        <tr><td><b>"Original hoon, copy nahi."</b></td><td>"Best quality guaranteed."</td><td>Character lines beat empty superlatives.</td></tr>
      </tbody></table></div>`),
    ].join('');
  };

  /* ---------- 02 LOGO LAB ---------- */
  GP.sections.logoLab = (el) => {
    const routes = [
      ['xArcade', 'A · ARCADE CABINET', 'Full bitmap lettering with HUD details.', 'Instantly gamer; pixels scale cleanly.', 'An all-pixel GULLY feels cold and techy, and loses the street.', 'BORROWED: the pixel P'],
      ['xSign', 'B · SIGNPAINTER', 'Signboard letters with Devanagari, framed like a hand-painted shop board.', 'Rooted in Indian street signage, warm, legible from across the road.', 'On its own it reads as a local dhaba, not a global drop.', 'BORROWED: signboard GULLY'],
      ['xChrome', 'C · CHROME DRIP', 'Y2K chrome compressed type with candy drips.', 'Instant "drop" energy; great on merch.', 'Chrome fights a matte pouch, and the trend will date fast.', 'KEPT FOR MERCH'],
      ['xTag', 'D · SPRAY TAG', 'Graffiti handstyle with drips and spray mist.', 'Raw, rebellious, authentic.', "Illegible small; a tag can't be a trademark lockup.", 'KEPT AS ACCENT'],
      ['xGlitch', 'E · GLITCH STACK', 'RGB-split compressed stack with scanlines.', 'Scroll-stopping in motion.', "Vibrates in print and can't go one colour.", 'KEPT FOR MOTION'],
    ];
    el.innerHTML = [
      block(sub('2.1', 'Five routes'), lede('We pushed five deliberately different directions before converging. None of them looks like a food company, which was the point.'),
        `<div class="grid g3">${routes.map(([v, t, idea, good, bad, verdict]) => `<figure class="art"><div class="frame">${GP.logoSVG(v, { label: `Logo route ${t}` })}</div><figcaption><b>${t}</b>${idea}<dl class="spec" style="margin-top:8px"><dt>WORKS</dt><dd>${good}</dd><dt>FAILS</dt><dd>${bad}</dd></dl><div class="chips" style="margin-top:8px"><span class="chip" style="background:var(--yellow)">${verdict}</span></div></figcaption></figure>`).join('')}
        <div class="callout"><span class="label">SYNTHESIS</span><p class="pull" style="font-size:clamp(28px,3.4vw,44px)">Signboard GULLY + pixel P's + a makhana for the O.</p><p>Street (B), arcade (A) and the product itself, in one lockup. Routes C, D and E stay in the toolbox for merch, accents and motion.</p></div></div>`),
    ].join('');
  };

  /* ---------- 03 LOGO SYSTEM ---------- */
  function anatomy() {
    let s = `<rect width="760" height="440" fill="${C.cream}"/>` + `<rect width="760" height="440" fill="url(#gp-grid)"/>`;
    s += GP.logoAt('primary', 220, 90, 320, { spark: true });
    const call = (x1, y1, side, y2, lab, sub2) => {
      const x2 = side === 'l' ? 200 : 560, tx = side === 'l' ? 20 : 572;
      return `<path d="M${x1},${y1} L${x2},${y2} H${side === 'l' ? 20 : 740}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-dasharray="4 3"/><circle cx="${x1}" cy="${y1}" r="5" fill="${C.pink}" stroke="${INK}" stroke-width="2"/>` +
        GP.t(lab, tx, y2 - 8, { f: 'pixel', s: 11, c: INK }) + GP.t(sub2, tx, y2 + 16, { f: 'body', s: 11.5, c: '#5E5563' });
    };
    s += call(262, 128, 'l', 70, 'SIGNBOARD GULLY', 'Bungee, -7° skew, ink extrusion');
    s += call(248, 236, 'l', 300, 'BOLD PIXEL P', 'Custom 6 x 7 bitmap');
    s += call(522, 104, 'r', 70, 'POP SPARK', 'Optional, never on packs');
    s += call(398, 270, 'r', 380, 'THE MAKHANA O', 'Lumpy, patched, smiling');
    s += call(500, 214, 'r', 260, 'INK OUTLINE', 'Holds it on any colour');
    return GP.svg(760, 440, s, { label: 'Primary logo anatomy with callouts' });
  }
  function clearSpace() {
    let s = `<rect width="560" height="380" fill="#fff"/>`;
    s += `<rect x="70" y="60" width="420" height="280" fill="none" stroke="${C.pink}" stroke-width="2" stroke-dasharray="6 4"/>`;
    s += GP.logoAt('primary', 100, 80, 360, { spark: false });
    const X = (x, y) => `<rect x="${x}" y="${y}" width="26" height="26" fill="${C.pink}" opacity=".35"/>` + GP.t('X', x + 13, y + 18, { f: 'pixel', s: 12, c: INK, a: 'middle' });
    s += X(72, 62) + X(462, 62) + X(72, 312) + X(462, 312);
    s += GP.t('X = two pixel blocks of the P. Keep this space clear of type, edges and other marks.', 280, 368, { f: 'body', s: 13, c: INK, a: 'middle' });
    return GP.svg(560, 380, s, { label: 'Clear space diagram: margin X equals two pixel blocks of the P' });
  }
  function minSizes() {
    let s = `<rect width="560" height="260" fill="#fff"/>`;
    s += GP.logoAt('primary', 20, 30, 110, { spark: false }) + GP.t('PRIMARY', 20, 130, { f: 'pixel', s: 11, c: INK }) + GP.t('≥ 22 mm / 110 px', 20, 146, { f: 'body', s: 12, c: INK });
    s += GP.logoAt('compact', 170, 52, 140) + GP.t('COMPACT', 170, 130, { f: 'pixel', s: 11, c: INK }) + GP.t('≥ 28 mm / 140 px', 170, 146, { f: 'body', s: 12, c: INK });
    s += GP.logoAt('monogram', 360, 44, 34) + GP.t('MONOGRAM', 360, 130, { f: 'pixel', s: 11, c: INK }) + GP.t('≥ 8 mm / 32 px', 360, 146, { f: 'body', s: 12, c: INK });
    s += GP.logoAt('badge', 470, 30, 64, { label: 'badge' }) + GP.t('BADGE', 470, 130, { f: 'pixel', s: 11, c: INK }) + GP.t('≥ 18 mm', 470, 146, { f: 'body', s: 12, c: INK });
    s += `<path d="M20,186 H540" stroke="${INK}" stroke-width="1" opacity=".2"/>` + GP.t('Below the minimum, switch to the monogram. Under 8 mm, use the makhana O on its own.', 20, 214, { f: 'body', s: 13, c: INK });
    return GP.svg(560, 260, s, { label: 'Minimum sizes for each logo version' });
  }
  function misuse(kind) {
    let inner = '';
    if (kind === 0) inner = `<g transform="translate(20 70) scale(.62 .36)">${GP.logo('primary', { spark: false })}</g>`;
    if (kind === 1) inner = GP.logoAt('primary', 30, 40, 200, { spark: false, puffFill: C.pink });
    if (kind === 2) inner = GP.logoAt('primary', 30, 40, 200, { spark: false, ink: '#FFD84A', face: C.yellow, pop: C.orange });
    if (kind === 3) inner = `<g transform="rotate(-22 130 110)">${GP.logoAt('primary', 30, 40, 200, { spark: false })}</g>`;
    const s = `<rect width="260" height="210" fill="#fff"/>${inner}<g stroke="${C.red}" stroke-width="7" stroke-linecap="round"><path d="M214,16 L244,46 M244,16 L214,46"/></g>`;
    return GP.svg(260, 210, s, { label: 'Logo misuse example' });
  }
  GP.sections.logoSystem = (el) => {
    const ways = [
      [INK, { face: C.yellow, pop: C.orange }], [C.yellow, { face: '#fff', pop: C.orange }], [C.orange, { face: C.yellow, pop: '#fff' }], [C.purple, { face: C.yellow, pop: C.orange }],
      [C.green, { face: '#fff', pop: C.purple }], [C.bottle, { face: C.lime, pop: '#fff' }], [C.cream, { face: C.yellow, pop: C.orange }], [C.pink, { face: C.yellow, pop: INK }],
    ];
    el.innerHTML = [
      block(sub('3.1', 'Primary logo'), `<div class="split">${fig(GP.logoSVG('primary', { bg: INK, label: 'GULLY POP primary logo on ink' }), 'Primary · on ink', 'The hero lockup for packs, posters and anything with room to shout.')}${fig(GP.logoSVG('primary', { bg: C.yellow, face: '#fff', label: 'GULLY POP primary logo on yellow' }), 'Primary · on Pop Yellow', 'On yellow, GULLY flips to white so the yellow never sits on yellow.')}</div>`,
        fig(anatomy(), 'Anatomy', 'Every part of the mark is drawn, not typed, so it reproduces exactly at any size.')),
      block(sub('3.2', 'Secondary, monogram, character'), `<div class="grid g3">
        ${fig(GP.logoSVG('compact', { bg: '#fff', label: 'Compact horizontal logo' }), 'Secondary · compact', 'One line for tight horizontal spaces: pack sides, web headers, shipping tape, sleeves.')}
        ${fig(GP.logoSVG('monogram', { bg: C.purple, label: 'GP pixel-coin monogram' }), 'Monogram · the GP coin', 'An arcade token. Profile pictures, embroidery, favicons, bottle caps of the future.')}
        ${fig(GP.logoSVG('badge', { bg: C.cream, label: 'Character badge logo with Makku' }), 'Character logo · Makku roundel', 'Makku in a skate-brand roundel. Stickers, merch, shop windows, delivery boxes.')}</div>`),
      block(sub('3.3', 'Single colour'), lede('For one-colour print, stamps, embossing, receipts and the raw makhana line. The ink does all the work; the face knocks out to the material.'),
        `<div class="grid g3">${fig(GP.logoSVG('mono', { bg: '#fff', label: 'One-colour logo, ink on white' }), 'Ink on white', 'Default one-colour.')}${fig(GP.logoSVG('mono', { bg: INK, ink: '#fff', knock: INK, label: 'One-colour logo, white on ink' }), 'Reversed', 'White on ink or any dark ground.')}${fig(GP.logoSVG('mono', { bg: '#F5EDDC', ink: C.forest, knock: '#F5EDDC', label: 'One-colour logo in forest green' }), 'Forest · raw line', 'The raw makhana pack uses this version.')}</div>`),
      block(sub('3.4', 'Clear space and minimum size'), `<div class="split">${fig(clearSpace(), 'Clear space', '')}${fig(minSizes(), 'Minimum sizes', '')}</div>`),
      block(sub('3.5', 'Colourways'), lede('The primary logo works on every brand and flavour colour. Use these pairings; don\'t invent new ones.'),
        `<div class="grid g4 keep2">${ways.map(([bg, o]) => `<div class="frame flat">${GP.logoSVG('primary', { bg, ...o, spark: false, label: 'Logo colourway' })}</div>`).join('')}</div>`),
      block(sub('3.6', "Don'ts"), `<div class="grid g4 keep2">${['Don\'t stretch or squash it.', 'Don\'t recolour the makhana O. It is always makhana cream.', 'Don\'t drop the ink outline or set it tone-on-tone.', 'Don\'t rotate the lockup. Tilt the sticker it sits on instead.'].map((t, i) => fig(misuse(i), '', t, { frame: 'flat' })).join('')}</div>`),
    ].join('');
  };

  /* ---------- 04 COLOUR ---------- */
  const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lum = (h) => {
    const [r, g, b] = hexRgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  GP.contrast = contrast;
  GP.sections.colour = (el) => {
    const core = [
      ['POP YELLOW', C.yellow, 'Hero colour. The brand\'s voice in one hue.', INK],
      ['GULLY INK', INK, 'Outlines, type, shadows. Holds everything together.', C.yellow],
      ['MAKHANA CREAM', C.cream, 'The colour of the product itself. Grounds and the O.', INK],
      ['ELECTRIC ORANGE', C.orange, 'Energy, heat, the P in POP.', INK],
      ['DEEP PURPLE', C.purple, 'Night-time, gaming, depth behind the brights.', C.cream],
    ];
    const acc = [['HOT PINK', C.pink, 'Tongues, hearts, highlights.'], ['NEON GREEN', C.green, 'Glitches, UI, Chillu.'], ['ACID LIME', C.lime, 'Mint Masala, stickers.']];
    const sw = ([n, hex, role, fg]) => `<div class="sw" style="--c:${hex};--t:${fg || INK}"><div class="sw-chip"><span>${n}</span></div><div class="sw-meta"><code>${hex}</code><code>RGB ${hexRgb(hex).join(' ')}</code><p>${role}</p></div></div>`;
    const ratio = [['POP YELLOW', C.yellow, 35], ['GULLY INK', INK, 25], ['MAKHANA CREAM', C.cream, 20], ['ELECTRIC ORANGE', C.orange, 12], ['DEEP PURPLE', C.purple, 8]];
    const pairs = [[INK, C.yellow], [INK, C.cream], [INK, C.orange], [C.cream, C.purple], [C.yellow, C.purple], [C.lime, C.bottle], [INK, C.green], [INK, C.pink], ['#FFFFFF', C.orange], [C.yellow, C.cream], [C.pink, C.yellow]];
    const names = { [INK]: 'Ink', [C.yellow]: 'Yellow', [C.cream]: 'Cream', [C.orange]: 'Orange', [C.purple]: 'Purple', [C.lime]: 'Lime', [C.bottle]: 'Bottle', [C.green]: 'Green', [C.pink]: 'Pink', '#FFFFFF': 'White' };
    const flav = GP.F.map((f) => `<div class="flv"><div class="flv-pack">${GP.svg(320, 456, GP.pouchFlavour(f), { label: f.name + ' pack' })}</div><div class="flv-chips">${[f.bg, f.bg2, f.hi, INK].map((c) => `<span style="background:${c}" title="${c}"></span>`).join('')}</div><b>${f.no} ${f.name.toUpperCase()}</b><code>${f.bg} · ${f.bg2}</code></div>`).join('');
    el.innerHTML = [
      block(sub('4.1', 'Core palette'), `<div class="grid g5">${core.map(sw).join('')}</div>`),
      block(sub('4.2', 'Balance'), lede('Rough share of colour across the brand, measured over a typical feed or shelf. Flavour colours replace yellow on their own packs.'),
        `<div class="ratio">${ratio.map(([n, c, p]) => `<div style="flex:${p};background:${c};color:${c === INK || c === C.purple ? C.cream : INK}"><span class="label">${p}%</span><span class="label rn">${n}</span></div>`).join('')}</div>`),
      block(sub('4.3', 'Accents'), lede('Spice, not the meal. Accents appear in small doses: a sticker, a tongue, a glitch line.'), `<div class="grid g3">${acc.map(sw).join('')}</div>`),
      block(sub('4.4', 'Flavour colours'), lede('Each flavour owns a dominant colour so the range reads across a shop at ten metres: yellow, orange, neon green, purple, bottle green. Raw makhana steps out of the colour race in cream and forest.'),
        `<div class="grid g6 flvs">${flav}<div class="flv"><div class="flv-pack">${GP.svg(320, 456, GP.pouch(GP.rawFront()), { label: 'Raw makhana pack' })}</div><div class="flv-chips">${['#F5EDDC', C.forest, GP.RAW.lotus].map((c) => `<span style="background:${c}"></span>`).join('')}</div><b>00 RAW MAKHANA</b><code>#F5EDDC · ${C.forest}</code></div></div>`),
      block(sub('4.5', 'Contrast check'), lede('Calculated WCAG contrast for the pairings we use most. Body copy needs 4.5:1; big headlines need 3:1.'),
        `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>SAMPLE</th><th>TEXT / GROUND</th><th>RATIO</th><th>BODY TEXT</th><th>HEADLINES</th></tr></thead><tbody>${pairs.map(([fg, bg]) => {
          const r = contrast(fg, bg);
          return `<tr><td><span class="cpair" style="background:${bg};color:${fg}">Pop karo!</span></td><td>${names[fg]} on ${names[bg]}</td><td><b>${r.toFixed(1)}:1</b></td><td>${r >= 4.5 ? 'Yes' : '<span class="no">No</span>'}</td><td>${r >= 3 ? 'Yes' : '<span class="no">No</span>'}</td></tr>`;
        }).join('')}</tbody></table></div>`),
    ].join('');
  };

  /* ---------- 05 TYPE ---------- */
  GP.sections.type = (el) => {
    const roles = [
      ['SIGNBOARD', 'Bungee', 'var(--f-sign)', 'GULLY POP', 'Logo, shouty one-liners, chapter titles. Inspired by street signage. All caps, short words, skew -7° when it needs swagger.', 'font-size:clamp(40px,6vw,76px)'],
      ['HEADLINE', 'Archivo Compressed Black', 'var(--f-head)', 'HEAT ON. BORING OFF.', 'Flavour names and poster headlines. Width 62%, weight 900, tight leading, all caps. Fits big words into narrow packs.', 'font-size:clamp(40px,6vw,80px);font-stretch:62%;font-weight:900;line-height:.92'],
      ['PIXEL', 'Silkscreen + custom bitmap', 'var(--f-pixel)', 'NO.02 · PRESS START', 'Labels, numbers, UI, micro-copy and game moments. The custom bitmap alphabet is used for logos and big pixel headlines.', 'font-size:clamp(22px,3vw,36px);font-weight:700'],
      ['TAG', 'Sedgwick Ave Display', 'var(--f-tag)', 'Pop karo', 'Graffiti handstyle for one or two words at a time: a scribble on a poster, a name on a wall. Never for information.', 'font-size:clamp(44px,6vw,80px)'],
      ['DESI', 'Yatra One', 'var(--f-desi)', 'गली पॉप · पॉप करो!', 'Devanagari accent with a hand-painted shop-sign feel. Pairs with English, never translates it word for word.', 'font-size:clamp(34px,5vw,60px)'],
      ['BODY', 'Archivo', 'var(--f-body)', 'Roasted makhana from Darbhanga, Bihar, tossed in peri peri seasoning.', 'Back-of-pack, captions, long copy. Regular 400 to Bold 700, normal width, 1.5 line height.', 'font-size:clamp(18px,2vw,24px);line-height:1.4'],
      ['RESERVE', 'Gloock', 'var(--f-reserve)', 'Raw Makhana', 'Only for the raw makhana line, where the brand speaks softly.', 'font-size:clamp(40px,6vw,72px)'],
    ];
    let alpha = `<rect width="900" height="250" fill="${INK}"/>`;
    alpha += GP.pix('ABCDEFGHIJKLM', 30, 26, 7, C.yellow, { sh: C.pink, shd: 3 }) + GP.pix('NOPQRSTUVWXYZ', 30, 90, 7, C.yellow, { sh: C.pink, shd: 3 }) + GP.pix('0123456789!?&#@', 30, 154, 7, C.green, { sh: C.purple, shd: 3 });
    alpha += GP.pix('GULLY POP', 870, 210, 3, '#fff', { font: 'bold', a: 'end' }) + GP.t('BOLD LOGO CUT', 30, 230, { f: 'pixel', s: 11, c: '#9C93A3' });
    let hier = `<rect width="420" height="525" fill="${C.orange}"/>` + GP.halftone(0, 300, 420, 225, 12, INK, { dir: 'up', max: 4, op: 0.25 });
    hier += GP.t('DROP 02 / 05', 30, 46, { f: 'pixel', s: 14, c: INK });
    hier += GP.t('HEAT ON.', 30, 150, { f: 'head', s: 112, c: C.yellow, sc: INK, sw: 6, ex: 5, tl: 300 }) + GP.t('BORING OFF.', 30, 250, { f: 'head', s: 112, c: '#fff', sc: INK, sw: 6, ex: 5, tl: 360 });
    hier += GP.t('Tadka', 300, 316, { f: 'tag', s: 52, c: INK, r: -8, a: 'middle' });
    hier += GP.t('तड़का लगाओ', 30, 330, { f: 'desi', s: 30, c: INK });
    hier += GP.lines(['Roasted makhana in smoky, tangy peri peri.', 'From Darbhanga, Bihar.'], 30, 380, 20, { f: 'body', s: 15, c: INK });
    hier += GP.logoAt('compact', 30, 446, 220, { face: C.yellow, pop: '#fff' });
    el.innerHTML = [
      block(sub('5.1', 'Type roles'), `<div class="type-roles">${roles.map(([r, name, ff, sample, use, st]) => `<div class="type-role"><div class="tr-meta"><span class="label">${r}</span><b>${name}</b><p>${use}</p></div><div class="tr-sample" style="font-family:${ff};${st}">${sample}</div></div>`).join('')}</div>`),
      block(sub('5.2', 'Custom pixel lettering'), lede('A 5 x 7 bitmap alphabet drawn for GULLY POP, plus a bold 6 x 7 cut used in the logo. It renders as real pixels at any size, so headlines and HUDs stay crisp.'), fig(GP.svg(900, 250, alpha, { label: 'Custom pixel alphabet specimen' }), 'Bitmap alphabet', 'Use for game moments, big numbers, stickers and anything that should feel 8-bit.')),
      block(sub('5.3', 'Hierarchy in action'), `<div class="split">${fig(GP.svg(420, 525, hier, { label: 'Type hierarchy example on a peri peri poster' }), 'All roles, one layout', 'Pixel label, compressed headline, one graffiti word, a Devanagari accent, body copy, compact logo.')}<div class="copy">
        <h4>Rules</h4><ul>
        <li>One headline face per layout: compressed black or signboard, not both at headline size.</li>
        <li>Graffiti tag: max two words, always decorative, never carries information.</li>
        <li>Pixel type carries numbers, labels and UI. Never set paragraphs in it.</li>
        <li>Devanagari sits beside English as a wink, never as a literal translation.</li>
        <li>Headlines get an ink outline or extrusion on busy grounds; body copy always sits on a flat colour.</li>
        <li>All fonts are on Google Fonts with open licences. The pixel lettering and logo are drawn assets.</li></ul></div></div>`),
    ].join('');
  };

  /* ---------- 06 GRAPHIC LANGUAGE ---------- */
  GP.sections.graphics = (el) => {
    const T = (inner, bg = '#fff') => GP.svg(200, 200, `<rect width="200" height="200" fill="${bg}"/>${inner}`);
    const tiles = [
      ['Pixel stars', T(GP.icon('star', 30, 30, 8, { '#': C.yellow, sh: INK }) + GP.icon('sparkle', 120, 110, 7, { '#': C.pink }), C.purple)],
      ['Lightning', T(GP.bolt(60, 24, 150, C.yellow, { sc: INK, sw: 5 }) + GP.bolt(130, 110, 60, C.orange, { sc: INK, sw: 4 }))],
      ['Comic burst', T(GP.burst(100, 100, 86, 14, C.orange, { sc: INK, sw: 5 }) + GP.t('POP!', 100, 116, { f: 'sign', s: 42, c: C.yellow, sc: INK, sw: 5, a: 'middle', r: -8 }))],
      ['Arrows', T(GP.arrow(30, 160, 160, 50, INK, { w: 6, bend: 0.35 }) + GP.icon('arrow', 110, 140, 5, { '#': C.pink }))],
      ['Speech bubbles', T(GP.bubble(20, 30, 150, 60, ['BRO.'], { s: 34, tail: 'bl', shadow: true }) + GP.bubble(70, 120, 110, 44, ['OK.'], { s: 24, tail: 'tr', fill: C.yellow }), C.cream)],
      ['Cartoon eyes', T(GP.eyes(100, 100, 2.2, { look: [4, 3] }), C.yellow)],
      ['Checkerboard', T(GP.checker(0, 0, 200, 200, 25, INK, C.cream) + GP.sticker(50, 70, 100, 60, GP.t('GULLY', 100, 112, { f: 'sign', s: 26, a: 'middle' }), { r: -6 }))],
      ['Halftone', T(GP.halftone(0, 0, 200, 200, 12, C.pink, { dir: 'radial', max: 6 }), C.yellow)],
      ['Spray + drips', T(GP.spray(100, 80, 60, C.pink, { op: 0.85 }) + GP.drips(50, 110, 100, C.pink, 4, { len: 50, dw: 6 }), '#8E8A85')],
      ['Stickers', T(GP.sticker(26, 36, 120, 50, GP.t('POP KARO!', 86, 70, { f: 'head', s: 30, a: 'middle', c: INK }), { r: -8, fill: C.green }) + GP.sticker(70, 116, 100, 50, GP.pix('NO.01', 120, 134, 2.4, C.yellow, { a: 'middle' }), { r: 6, fill: INK }), C.cream)],
      ['Doodles', T(GP.squiggle(20, 60, 160, INK, { w: 5 }) + `<path d="M40,130 l10,-24 l10,18 l12,-22 l10,22 l10,-18 l8,24Z" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>` + GP.sparkle(150, 140, 22, C.yellow, { sc: INK, sw: 3 }))],
      ['8-bit icons', T(GP.icon('heart', 20, 22, 6, { '#': C.pink }) + GP.icon('coin', 120, 22, 7, { '#': C.gold }) + GP.icon('controller', 18, 120, 6, { o: INK, a: C.green }) + GP.icon('crown', 120, 126, 7, { '#': C.yellow, w: C.pink }), C.cream)],
      ['Graffiti tag', T(GP.t('gully', 100, 120, { f: 'tag', s: 60, c: C.yellow, sc: INK, sw: 6, a: 'middle', r: -8 }), '#8E8A85')],
      ['Scanlines', T(GP.t('GAME', 100, 90, { f: 'head', s: 70, c: C.green, a: 'middle' }) + GP.t('ON', 100, 160, { f: 'head', s: 70, c: C.green, a: 'middle' }) + `<rect width="200" height="200" fill="url(#gp-scan)"/>`, INK)],
      ['Makhana O', T(GP.puffO(100, 100, 70), C.orange)],
      ['Tape + paste-up', T(`<rect x="40" y="40" width="120" height="130" fill="${C.yellow}" stroke="${INK}" stroke-width="3" transform="rotate(4 100 100)"/>` + GP.tape(30, 30, 70, -24, 'rgba(255,255,255,.7)') + GP.tape(110, 150, 70, -20, 'rgba(255,255,255,.7)') + GP.t('NEW', 100, 120, { f: 'head', s: 48, a: 'middle', r: 4 }), '#D8D2C8')],
    ];
    const pat = (kind) => {
      let s = '';
      if (kind === 'toss') { s = `<rect width="300" height="300" fill="${C.cream}"/>` + GP.puffs(22, 0, 0, 300, 300, 31, { rmin: 10, rmax: 20, outline: 2.4, roast: true }) + GP.scatter(0, 0, 300, 300, 10, 8, (x, y) => GP.sparkle(x, y, 8, C.orange, { sc: INK, sw: 2 })); }
      if (kind === 'stars') { s = `<rect width="300" height="300" fill="${C.purple}"/>`; for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) s += GP.icon(i % 2 ? 'sparkle' : 'star', i * 52 + (j % 2) * 24 + 4, j * 52 + 8, 3, { '#': i % 2 ? C.pink : C.yellow }); }
      if (kind === 'checker') { s = GP.checker(0, 0, 300, 300, 50, INK, C.yellow); for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) if ((i + j) % 2 && (i * 3 + j) % 4 === 1) s += GP.puffO(i * 50 + 25, j * 50 + 25, 18); }
      if (kind === 'fish') { s = `<rect width="300" height="300" fill="#F5EDDC"/>`; for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) s += GP.mithilaFish(i * 100 + 20 + (j % 2) * 40, j * 75 + 40, 0.55, j % 2 ? 180 : 0, C.forest, '#F5EDDC'); }
      if (kind === 'bomb') { s = `<rect width="300" height="300" fill="${C.pink}"/>`; const rnd = GP.rng(5); for (let i = 0; i < 9; i++) { const x = (i % 3) * 100 + 10 + rnd() * 20, y = Math.floor(i / 3) * 100 + 18 + rnd() * 20; s += GP.sticker(x, y, 70, 50, i % 3 === 0 ? GP.puffO(x + 35, y + 25, 18) : GP.t(['POP', 'GULLY', 'BOOM', 'OG', 'KARO', 'LOL'][i % 6], x + 35, y + 35, { f: 'head', s: 26, a: 'middle', c: INK }), { r: (rnd() - 0.5) * 30, fill: [C.yellow, C.green, C.orange, '#fff'][i % 4], border: 4 }); } }
      return GP.svg(300, 300, s, { label: 'Brand pattern' });
    };
    const busy = () => {
      let good = `<rect width="400" height="300" fill="${C.yellow}"/>` + GP.burst(300, 170, 120, 14, '#fff', { sc: INK, sw: 4 }) + GP.put(GP.mascot('tadka'), 220, 70, 0.72) + GP.t('HEAT ON.', 24, 90, { f: 'head', s: 64, c: INK }) + GP.halftone(0, 200, 200, 100, 10, INK, { dir: 'up', max: 3.5, op: 0.3 });
      let bad = `<rect width="400" height="300" fill="${C.yellow}"/>` + GP.checker(0, 0, 400, 40, 20, INK, '#fff') + GP.halftone(0, 0, 400, 300, 10, C.pink, { dir: 'radial', max: 4 }) + GP.spray(120, 160, 70, C.green) + GP.burst(300, 170, 120, 14, C.orange, { sc: INK, sw: 4 }) + GP.put(GP.mascot('tadka'), 220, 70, 0.72);
      bad += GP.t('HEAT ON.', 24, 90, { f: 'tag', s: 54, c: C.purple }) + GP.bolt(30, 120, 80, C.pink, { sc: INK }) + GP.sparkle(180, 60, 20, '#fff', { sc: INK }) + GP.icon('coin', 120, 220, 5, { '#': C.gold }) + GP.eyes(80, 250, 1) + `<rect width="400" height="300" fill="url(#gp-scan)"/>` + GP.drips(240, 0, 120, C.purple, 3);
      const x = `<g stroke="${C.red}" stroke-width="8" stroke-linecap="round"><path d="M356,16 L386,46 M386,16 L356,46"/></g>`;
      const tick = `<path d="M354,32 L366,44 L388,18" fill="none" stroke="${C.bottle}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
      return `<div class="grid g2">${fig(GP.svg(400, 300, good + tick, { label: 'Good: three kit elements' }), 'Three elements', 'Burst, halftone, character. The headline wins.')}${fig(GP.svg(400, 300, bad + x, { label: 'Bad: too many kit elements' }), 'Thirteen elements', 'Everything shouts, so nothing does.')}</div>`;
    };
    el.innerHTML = [
      block(sub('6.1', 'The Gully Kit'), lede('Sixteen reusable elements drawn in one style: ink outlines, flat colour, hard offset shadows. They work across packs, posters, reels and merch.'),
        `<div class="grid g4 keep2">${tiles.map(([n, svg]) => `<figure class="art"><div class="frame flat">${svg}</div><figcaption><span class="label">${n}</span></figcaption></figure>`).join('')}</div>`),
      block(sub('6.2', 'Patterns'), `<div class="grid g5 keep2">${[['toss', 'Makhana toss', 'Default fill for tissue paper, box insides, backdrops.'], ['stars', 'Pixel night', 'Gaming and late-night content.'], ['checker', 'Checker pop', 'Racing-flag energy for drops and merch.'], ['bomb', 'Sticker bomb', 'Social backgrounds and laptop skins.'], ['fish', 'Mithila fish', 'Raw makhana and origin stories only.']].map(([k, n, d]) => fig(pat(k), n, d, { frame: 'flat' })).join('')}</div>`),
      block(sub('6.3', 'The rule of three'), lede('Maximalist does not mean everything at once. Each layout gets one hero (character, pack or headline) plus at most three kit elements.'), busy()),
    ].join('');
  };
})();
