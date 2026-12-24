/* One cobalt circle, one playhead.
   Wide screens: the drawings move into a sticky stage and share a single timeline. Scroll only decides where its playhead
   should be: inside a project it steps from beat to beat (every beat is a finished picture), between projects it follows the
   scroll. Smaller screens: the same acts play once, in place, when they come into view. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- copy the address ---------- */
  const mail = $('.mail'), copy = $('#copy'), said = $('#copied');
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(mail.textContent); said.textContent = 'Address copied.'; }
    catch { said.textContent = 'Copying is blocked here. The address is selected instead.'; getSelection().selectAllChildren(mail); }
  });

  if (!window.gsap) return;
  gsap.registerPlugin(ScrollTrigger, SplitText, DrawSVGPlugin, MorphSVGPlugin);
  gsap.defaults({ ease: 'power4.out', duration: .5 });
  const MOVE = 'power3.inOut', FALL = 'power2.in', POP = 'back.out(1.7)', OFF = { immediateRender: false };

  const root = document.documentElement, main = $('main'), film = $('#film'), stage = $('.stage'), dot = $('#dot');
  const scenes = $$('.scene'), arts = scenes.map(s => $('.art', s)), heroArt = $('.hero .art');

  /* ---------- acts: what happens inside each project ----------
     rig() reads the drawing's own positions; each act sets its opening pose, then calls beat() at every resting point. */
  const rig = svg => $$('g[transform]', svg).forEach(g => {
    const m = g.transform.baseVal.consolidate().matrix;
    gsap.set(g, { transformOrigin: '50% 50%', smoothOrigin: false, x: m.e, y: m.f, scale: m.a });
  });
  const look = el => ({ x: +gsap.getProperty(el, 'x'), y: +gsap.getProperty(el, 'y'), s: +gsap.getProperty(el, 'scaleX') });
  const pill = (w = 200) => ({ x: -w / 2, width: w });
  const land = (tl, el, s, at) => tl.to(el, { scaleX: s * 1.14, scaleY: s * .86, duration: .07, ease: 'power2.out' }, at).to(el, { scaleX: s, scaleY: s, duration: .3, ease: POP }, at + .07);

  const acts = [
    function schedula(q, tl, beat) {
      const [d] = q('.dot'), days = q('.day'), slots = q('.slot'), pick = { x: 500, y: 315 };
      const spots = slots.map(look); spots.splice(4, 0, pick);
      days.forEach(el => { // the picked date shoulders its neighbours aside
        const p = look(el), dx = p.x - 632, dy = p.y - 400, l = Math.hypot(dx, dy);
        if (l < 200) gsap.set(el, { x: p.x + dx / l * 15, y: p.y + dy / l * 15 });
      });
      gsap.set(q('.slot rect'), { attr: pill(124) });
      gsap.set(q('.slot text'), { opacity: 0 });
      // the month folds into the times of one day
      tl.to(q('.day text'), { opacity: 0, duration: .15 }, .05)
        .to(days, { x: i => spots[Math.floor(i * .4)].x, y: i => spots[Math.floor(i * .4)].y, scale: 1.148, ease: MOVE, stagger: { amount: .12, from: 'end' } }, 0)
        .to(d, { ...pick, scale: .66, ease: MOVE }, 0)
        .to(q('.say1'), { opacity: 0, duration: .1 }, .1)
        .set(q('.slots'), { visibility: 'visible' }, .63).set(q('.days'), { visibility: 'hidden' }, .63)
        .to(q('.slot rect'), { attr: pill(280), duration: .4, stagger: .012 }, .64)
        .to(q('.slot text'), { opacity: 1, duration: .18, stagger: .012 }, .72)
        .to(q('.dot rect'), { attr: pill(424), duration: .4 }, .6)
        .to(q('.say2'), { autoAlpha: 1, duration: .15 }, .7);
      beat();
      // confirm: everything folds under the one that was picked
      const t = tl.duration();
      tl.to([q('.slot text'), q('.say2')], { opacity: 0, duration: .1 }, t)
        .to(slots, { x: 500, y: 400, duration: .45, ease: MOVE, stagger: { amount: .1, from: 'edges' } }, t)
        .to(q('.slot rect'), { attr: pill(124), duration: .4, ease: MOVE }, t)
        .to(q('.dot rect'), { attr: pill(), duration: .4, ease: MOVE }, t)
        .to(d, { y: 400, duration: .4, ease: MOVE }, t)
        .to(d, { scale: 2.5, duration: .5, ease: 'back.out(1.5)' }, t + .4)
        .set(q('.slots'), { visibility: 'hidden' }, t + .62)
        .set(q('.tick'), { visibility: 'visible' }, t + .62)
        .fromTo(q('.tick'), { drawSVG: '0%' }, { drawSVG: '100%', duration: .3, ease: 'power2.out' }, t + .62);
      beat();
    },

    function scheduler(q, tl, beat) {
      const [d] = q('.dot'), [r] = q('.rival'), shelf = [q('.bar'), q('.week'), q('.taken')], s = 1.05;
      const say = (el, cls, at) => tl.set($$('text', el), { autoAlpha: 0 }, at).set($(cls, el), { autoAlpha: 1 }, at + .001);
      const knock = at => tl.to(shelf, { y: 12, duration: .07, ease: 'power2.out' }, at).to(shelf, { y: 0, duration: .35, ease: POP }, at + .07);
      gsap.set(d, { x: 108, y: 150 }); gsap.set(r, { x: 352, y: 150 });
      gsap.set(q('.say1'), { autoAlpha: 1 }); gsap.set([q('.say2'), q('.say3')], { autoAlpha: 0 });
      // both want Monday, one is a hair faster
      tl.to(d, { x: 230, duration: .36, ease: 'power1.inOut' }, .05).to(d, { y: 470, duration: .36, ease: FALL }, .05);
      land(tl, d, s, .41); knock(.41); say(d, '.say2', .41);
      tl.to(r, { x: 252, duration: .4, ease: 'power1.inOut' }, .08).to(r, { y: 268, duration: .4, ease: FALL }, .08);
      land(tl, r, s, .48); say(r, '.say2', .48);
      tl.to(r, { x: 380, duration: .46, ease: 'none' }, .5).to(r, { y: 190, duration: .22, ease: 'power2.out' }, .5).to(r, { y: 323, duration: .24, ease: FALL }, .72)
        .to(q('.taken'), { x: 8, duration: .09 }, .96).to(q('.taken'), { x: 0, duration: .3, ease: POP }, 1.05);
      beat();
      // next free day: over Tuesday, into Wednesday
      const t = tl.duration();
      tl.to(r, { scaleY: s * .84, scaleX: s * 1.1, y: 336, duration: .14, ease: 'power2.out' }, t)
        .to(r, { scaleX: s, scaleY: s, duration: .2 }, t + .14)
        .to(r, { x: 830, duration: .56, ease: 'none' }, t + .14)
        .to(r, { y: 110, duration: .27, ease: 'power2.out' }, t + .14).to(r, { y: 470, duration: .29, ease: FALL }, t + .41);
      land(tl, r, s, t + .7); knock(t + .7); say(r, '.say3', t + .7);
      beat();
    },

    function shoplive(q, tl, beat) {
      const stops = [158, 113, 67, 22], at = (R, a) => ({ x: 500 + R * Math.cos(a * Math.PI / 180), y: 800 - R * Math.sin(a * Math.PI / 180) });
      const along = (R, i) => { const p = Array.from({ length: 13 }, (_, k) => at(R, stops[i] + (stops[i + 1] - stops[i]) * k / 12)); return { x: p.map(v => v.x), y: p.map(v => v.y), easeEach: 'none' }; };
      const words = q('.word');
      gsap.set(q('.dot'), at(395, 158)); gsap.set(q('.buyer'), at(240, 158));
      gsap.set(q('.band'), { svgOrigin: '500 800' });
      gsap.set(words, { visibility: 'visible', y: i => i ? 95 : 0 });
      for (let i = 0; i < 3; i++) { // the admin moves it, the server says so, the buyer's side follows
        const t = tl.duration(), a = at(395, stops[i + 1]), b = at(240, stops[i + 1]);
        tl.to(q('.dot'), { keyframes: along(395, i), duration: .46, ease: MOVE }, t)
          .set(q('.ping'), { x: a.x, y: a.y, visibility: 'visible' }, t + .4)
          .to(q('.ping'), { x: b.x, y: b.y, duration: .2, ease: 'power2.out' }, t + .41)
          .to(q('.buyer'), { keyframes: along(240, i), duration: .4, ease: MOVE }, t + .5)
          .set(q('.ping'), { visibility: 'hidden' }, t + .86)
          .to(words[i], { y: -130, duration: .3, ease: MOVE }, t + .58).to(words[i + 1], { y: 0, duration: .3, ease: MOVE }, t + .62);
        beat();
      }
    },

    function struxa(q, tl, beat, wide) {
      const blocks = q('.block');
      gsap.set(blocks, { transformOrigin: '50% 100%', y: wide ? -1100 : -260, autoAlpha: 0 });
      blocks.forEach((b, i) => {
        if (i === 4) beat();
        const t = i === 4 ? tl.duration() : i && tl.duration() - .3;
        tl.set(b, { autoAlpha: 1 }, t + .01).to(b, { y: 0, duration: wide ? .34 : .24, ease: FALL }, t + .01)
          .to(b, { scaleY: .9, scaleX: 1.04, duration: .06, ease: 'power2.out' }).to(b, { scaleY: 1, scaleX: 1, duration: .3, ease: POP });
      });
      beat();
    },

    function persona(q, tl, beat) {
      const [d] = q('.dot'), [one, two] = q('.head'), eyes = q('.eyes'), mouths = q('.mouth'), s = .75;
      const tops = [{ x: 250, y: 230 }, { x: 760, y: 236 }];
      const gaze = (i, x, y, at, duration) => tl.to(eyes[i], { x, y, duration, ease: 'power2.inOut' }, at);
      const talk = (i, open, at) => tl.to(mouths[i], { attr: { ry: open ? 50 : 11 }, duration: .12, ease: 'power2.out' }, at);
      const bump = (el, at) => tl.to(el, { scaleY: .94, scaleX: 1.03, duration: .07, ease: 'power2.out' }, at).to(el, { scaleY: 1, scaleX: 1, duration: .35, ease: POP }, at + .07);
      const hop = (to, up, at, len) => tl.to(d, { x: to.x, duration: len, ease: 'none' }, at)
        .to(d, { y: up, duration: len / 2, ease: 'power2.out' }, at).to(d, { y: to.y, duration: len / 2, ease: FALL }, at + len / 2);
      gsap.set([one, two], { transformOrigin: '50% 100%' });
      gsap.set(two, { x: 1300 });
      gsap.set(d, { ...tops[0], scale: s });
      gsap.set(eyes, { transformOrigin: '50% 50%' });
      gsap.set(eyes[0], { x: -44, y: 34, scaleY: .06, autoAlpha: 0 }); gsap.set(eyes[1], { x: 0, y: 26 });
      gsap.set(mouths[0], { attr: { ry: 11 }, x: -30, autoAlpha: 0 });
      // written: one tap and the blank head is somebody
      hop(tops[0], 60, .02, .5); land(tl, d, s, .52); bump(one, .52);
      tl.to(eyes[0], { autoAlpha: 1, scaleY: 1, duration: .16, ease: 'power2.out' }, .56).to(mouths[0], { autoAlpha: 1, duration: .08 }, .56);
      talk(0, true, .7); talk(0, false, .95); gaze(0, -44, -16, .76, .22);
      beat();
      // argued with: a second one rolls in and the point goes back and forth
      let t = tl.duration();
      tl.to(two, { x: 0, duration: .55, ease: 'power3.out' }, t);
      t += .3;
      [[0, 1], [1, 0], [0, 1]].forEach(([a, b]) => {
        talk(a, true, t); hop(tops[b], 40, t, .46); bump([one, two][b], t + .46); land(tl, d, s, t + .46); talk(a, false, t + .4);
        gaze(0, b ? 0 : -44, b ? 0 : -16, t + .04, .4); gaze(1, b ? 92 : 0, b ? -8 : 0, t + .04, .4);
        t += .47;
      });
      talk(1, false, t); talk(0, true, t); // and it hangs there, unsettled
      tl.to(d, { x: 505, duration: .28, ease: 'power1.out' }, t).to(d, { y: 130, duration: .28, ease: 'power3.out' }, t);
      gaze(0, 0, 0, t, .25); gaze(1, 0, 0, t, .25);
      beat();
    },
  ];
  function build(i, wide) {
    const q = gsap.utils.selector(arts[i]), tl = gsap.timeline({ paused: true }), beats = [0];
    rig(arts[i]);
    acts[i](q, tl, () => beats.push(tl.duration()), wide);
    return { q, tl, beats };
  }

  /* ---------- the film ---------- */
  function shoot() {
    root.classList.add('film');
    stage.append(...arts);
    const W = stage.clientWidth, H = innerHeight, F = gsap.timeline({ paused: true });

    // where a round thing in some drawing sits on the stage, and back
    const frames = new Map([heroArt, ...arts].map(svg => { const m = svg.getScreenCTM(), o = (svg === heroArt ? film : stage).getBoundingClientRect(); return [svg, { k: m.a, x: m.e - o.left, y: m.f - o.top }]; }));
    const frame = svg => frames.get(svg);
    const onStage = (svg, p) => { const f = frame(svg); return { x: f.x + p.x * f.k, y: f.y + p.y * f.k, r: 100 * p.s * f.k }; };
    const into = (svg, c) => { const f = frame(svg); return { x: (c.x - f.x) / f.k, y: (c.y - f.y) / f.k, scale: c.r / 100 / f.k }; };
    const reach = c => Math.hypot(Math.max(c.x, W - c.x), Math.max(c.y, H - c.y)) + 4;

    // full-screen colour: plain rounded boxes, laid out at their largest and only ever scaled or moved
    const ground = (color, x, y, w, h, radius = '50%') => {
      const g = document.createElement('div');
      g.className = 'ground'; g.append(document.createElement('i'));
      gsap.set(g, { left: x, top: y, width: w, height: h, borderRadius: radius, color: `var(--${color})`, visibility: 'hidden' });
      return stage.insertBefore(g, arts[0]);
    };
    const disc = (color, c) => { const R = reach(c); return ground(color, c.x - R, c.y - R, 2 * R, 2 * R); };

    const cast = arts.map((art, i) => {
      const a = build(i, true), all = $$('g[transform]', art), poses = () => new Map(all.map(e => [e, look(e)]));
      a.art = art; a.start = poses(); a.tl.progress(1); a.end = poses(); a.tl.progress(0);
      return a;
    });

    // hand a circle, or any path, from one drawing to the next without the eye noticing
    const carry = (c, a, from, b, to, at, duration, ease = MOVE) => {
      const n = b.start.get(to);
      c.set(to, { visibility: 'hidden' }, .001).set(from, { visibility: 'hidden' }, at + .001).set(to, { visibility: 'visible' }, at)
        .fromTo(to, into(b.art, onStage(a.art, a.end.get(from))), { x: n.x, y: n.y, scale: n.s, duration, ease, ...OFF }, at);
    };
    const morph = (c, a, from, b, to, at, duration, d = to.getAttribute('d')) => {
      const f = frame(a.art), g = frame(b.art), raw = MorphSVGPlugin.stringToRawPath(from.getAttribute('d'));
      for (const seg of raw) for (let i = 0; i < seg.length; i += 2) { seg[i] = (seg[i] * f.k + f.x - g.x) / g.k; seg[i + 1] = (seg[i + 1] * f.k + f.y - g.y) / g.k; }
      c.set(to, { visibility: 'hidden' }, .001).set(from, { visibility: 'hidden' }, at + .001).set(to, { visibility: 'visible', attr: { d: MorphSVGPlugin.rawPathToString(raw) } }, at)
        .to(to, { morphSVG: { shape: d, shapeIndex: 'auto' }, duration, ease: MOVE }, at + .002);
    };
    const wipe = (c, g, from, at, duration, ease = 'power2.inOut') => c.set(g, { visibility: 'visible' }, at).fromTo(g, from, { x: 0, y: 0, scale: 1, duration, ease, ...OFF }, at);
    const enter = (c, el, from, to, at, duration, ease = 'power3.out') => c.set(el, from, .001).fromTo(el, from, { ...to, duration, ease, ...OFF }, at);

    const hero = { art: heroArt, end: new Map([[heroArt, { x: 0, y: 0, s: 1 }]]) };
    const cuts = [
      function sunrise(c, _, b) {
        const { q } = b, days = q('.day'), p = { x: W * .78, y: H * 1.25 };
        wipe(c, disc('lemon', p), { scale: H * .22 / reach(p) }, 0, .8, 'power1.inOut');
        c.to('.hero .intro > div', { opacity: 0, duration: .16, ease: 'none' }, .3); // the month needs that corner
        carry(c, hero, heroArt, b, q('.dot')[0], .002, .92, 'power2.inOut');
        enter(c, q('.days'), { visibility: 'hidden' }, { visibility: 'visible' }, .4, .001);
        enter(c, days, { x: 632, y: 400, scale: .6 }, { x: (i, e) => b.start.get(e).x, y: (i, e) => b.start.get(e).y, scale: 1, stagger: { amount: .12, from: 'center' } }, .4, .45);
        enter(c, q('.say1'), { opacity: 0 }, { opacity: 1 }, .84, .1);
      },
      function iris(c, a, b) {
        const { q } = b, [d] = a.q('.dot'), p = onStage(a.art, a.end.get(d));
        c.to(a.q('.tick'), { drawSVG: '100% 100%', duration: .14, ease: 'power2.inOut' }, 0).set(a.q('.tick'), { visibility: 'hidden' }, .14);
        wipe(c, disc('tomato', p), { scale: p.r * .98 / reach(p) }, .08, .6);
        carry(c, a, d, b, q('.dot')[0], .15, .68);
        enter(c, [q('.bar'), q('.week'), q('.taken')], { x: W / frame(b.art).k }, { x: 0 }, .42, .5);
        enter(c, q('.rival'), { y: -420 }, { y: 150 }, .58, .4);
        enter(c, q('.say1'), { opacity: 0 }, { opacity: 1 }, .8, .1);
      },
      function rods(c, a, b) {
        const { q } = b, h = H / 5;
        [2, 0, 3, 1, 4].forEach((row, i) => wipe(c, ground('pink', -h * .6, row * h - 1, W + h * 1.2, h + 2, `${h}px`), { x: W + h * .7 }, i * .05, .5));
        c.to([a.q('.week'), a.q('.say2'), a.q('.say3')], { opacity: 0, duration: .07 }, 0)
          .to(a.q('.taken'), { y: 620, duration: .4, ease: FALL }, .06);
        // the shelf of days becomes the buyer's half circle: same ten curves, left to right, so nothing twists
        const f = frame(a.art), g = frame(b.art), hub = q('.hub')[0], done = hub.getAttribute('d'), arc = k => [Math.cos(k), Math.sin(k)];
        const shelf = [40, 800, 40, 710, 40, 620, 40, 530, 40, 497, 67, 470, 100, 470, 104, 470, 109, 470, 113, 470, 113, 626, 347, 626, 347, 470, 369, 470, 391, 470, 413, 470,
          413, 626, 647, 626, 647, 470, 669, 470, 691, 470, 713, 470, 713, 626, 947, 626, 947, 470, 1700, 470, 2450, 470, 3200, 470, 3200, 580, 3200, 690, 3200, 800];
        const dome = [350, 800], step = Math.PI / 10, bow = 4 / 3 * Math.tan(step / 4);
        for (let k = 0; k < 10; k++) {
          const [c0, s0] = arc(Math.PI - k * step), [c1, s1] = arc(Math.PI - (k + 1) * step);
          dome.push(...[c0 + bow * s0, s0 - bow * c0, c1 - bow * s1, s1 + bow * c1, c1, s1].map((v, i) => i % 2 ? 800 - 150 * v : 500 + 150 * v));
        }
        const path = p => ({ attr: { d: `M${p.slice(0, 2)} C${p.slice(2)} Z`.replace(/,/g, ' ') } });
        const here = p => path(p.map((v, i) => i % 2 ? (v * f.k + f.y - g.y) / g.k : (v * f.k + f.x - g.x) / g.k));
        c.set(a.q('.bar'), { visibility: 'hidden' }, .021).set(hub, here(shelf), .001)
          .to(hub, { ...here(shelf.map(v => v === 626 ? 470 : v)), duration: .2, ease: 'power2.inOut' }, .06)
          .to(hub, { ...path(dome), duration: .52, ease: MOVE }, .24).set(hub, { attr: { d: done } }, .77);
        carry(c, a, a.q('.rival')[0], b, q('.buyer')[0], .1, .74);
        carry(c, a, a.q('.dot')[0], b, q('.dot')[0], .08, .7);
        enter(c, q('.band'), { rotation: -180 }, { rotation: 0, stagger: .06 }, .32, .55);
        enter(c, q('.word')[0], { y: 95 }, { y: 0 }, .8, .18);
      },
      function everyone(c, a, b) { // delivered: the one circle fills the room, then shrinks to the first block
        const [d] = a.q('.dot'), [e] = b.q('.dot'), p = onStage(a.art, a.end.get(d)), n = b.start.get(e);
        c.to(a.q('.word')[3], { y: 95, duration: .12, ease: FALL }, 0)
          .to(a.q('.band'), { rotation: 180, duration: .5, ease: MOVE, stagger: { each: .05, from: 'end' } }, .02)
          .to(a.q('.buyer'), { y: 1100, duration: .3, ease: FALL }, .04)
          .set(d, { visibility: 'hidden' }, .021).set(e, { visibility: 'visible' }, .02).set(b.q('.plan'), { visibility: 'hidden' }, .001)
          .fromTo(e, into(b.art, p), { ...into(b.art, { ...p, r: reach(p) }), duration: .4, ease: 'power2.in', ...OFF }, .02)
          .set([a.art, ...$$('.ground', stage)], { autoAlpha: 0 }, .425).set(b.q('.plan'), { visibility: 'visible' }, .425)
          .to(e, { x: n.x, y: n.y, scale: n.s, duration: .5, ease: 'power3.out' }, .43);
      },
      function blink(c, a, b) { // two lids close on the building; what opens again is a face
        const { q } = b, blocks = a.q('.block'), skin = q('.skin')[0], w = W * 1.9, h = H * 1.9;
        wipe(c, ground('sky', (W - w) / 2, H * .32, w, h), { y: H * .72 }, 0, .56);
        wipe(c, ground('sky', (W - w) / 2, H * .68 - h, w, h), { y: -H * .72 }, .06, .56);
        c.to([a.q('.plan'), ...blocks.filter((_, i) => i !== 1)], { y: 1300, duration: .42, ease: FALL, stagger: { each: .03, from: 'end' } }, .02);
        morph(c, a, blocks[1], b, skin, .08, .72);
        carry(c, a, a.q('.dot')[0], b, q('.dot')[0], .06, .78);
      },
    ];

    gsap.set(arts, { display: 'none' }); // not visibility: shapes inside switch their own
    let t = 0;
    const marks = cast.map((a, i) => {
      const c = gsap.timeline(), under = $$('.ground', stage);
      cuts[i](c, cast[i - 1], a);
      F.set(a.art, { display: 'block' }, t + .02).add(c, t + .02);
      if (i) F.set([arts[i - 1], ...under], { display: 'none' }, t + 1.03);
      t += 1.05;
      const at = a.beats.map(b => t + b);
      F.add(a.tl.paused(false), t);
      t = at.at(-1);
      return at;
    });
    F.progress(1).progress(0); // read every start value once, in order

    const tops = scenes.map(s => s.offsetTop), pins = scenes.map(s => s.offsetHeight - H);
    const when = y => {
      let i = tops.length - 1;
      while (i >= 0 && y < tops[i]) i--;
      if (i >= 0 && (y <= tops[i] + pins[i] || i === tops.length - 1)) {
        const m = marks[i], n = m.length - 1;
        return [m[Math.min(n, Math.floor((y - tops[i]) / pins[i] * n + .65))], true]; // .65: act early, then hold
      }
      const y0 = i < 0 ? 0 : tops[i] + pins[i], t0 = i < 0 ? 0 : marks[i].at(-1);
      return [t0 + (marks[i + 1][0] - t0) * (y - y0) / (tops[i + 1] - y0), false];
    };
    let goal = -1, last = scrollY, run;
    const follow = st => {
      const y = st.scroll(), [next, held] = when(y), jump = Math.abs(y - last) > H * 1.2;
      last = y;
      if (next === goal) return;
      goal = next; run?.kill();
      const gap = Math.abs(next - F.time());
      if (jump || gap > 4) F.time(next); // a link lands on a finished picture, not on the ride there
      else run = F.tweenTo(next, held ? { duration: gsap.utils.clamp(.14, 1.1, gap), ease: 'none' } : { duration: .4, ease: 'power2.out' }); // acts keep their timing, cuts stay with the hand
    };
    ScrollTrigger.create({ trigger: film, start: 0, end: 'bottom bottom', onUpdate: follow, onRefresh: follow });
    F.time(when(Math.min(scrollY, film.offsetHeight - H))[0]);

    // Tab into a project that is still sliding in: bring it to its resting place
    const settle = e => {
      const i = scenes.findIndex(s => s.contains(e.target));
      if (i >= 0 && e.target.matches(':focus-visible') && (scrollY < tops[i] || scrollY > tops[i] + pins[i])) scrollTo(0, tops[i] + 2);
    };
    film.addEventListener('focusin', settle);
    const final = cast.at(-1), print = final.q('.dot')[0], p = onStage(final.art, final.end.get(print));
    return { print: { el: print, ...p, y: p.y + film.offsetHeight - H }, stop() { run?.kill(); film.removeEventListener('focusin', settle); $$('.ground', stage).forEach(g => g.remove()); root.classList.remove('film'); } };
  }

  /* ---------- small screens: each act plays once, with a hold on every beat ---------- */
  const seen = new Set();
  const inPlace = () => arts.forEach((art, i) => {
    if (seen.has(i)) return;
    const { tl, beats } = build(i, false);
    ScrollTrigger.create({ trigger: art, start: 'top 62%', once: true, onEnter: () => {
      seen.add(i);
      const run = gsap.timeline();
      beats.slice(1).forEach((b, k) => run.add(tl.tweenFromTo(beats[k], b, { ease: 'none' }), k ? '+=.55' : .25));
    } });
  });

  /* ---------- opening: the circle lands and the name reacts to it ---------- */
  let opened = false;
  async function open() {
    if (opened) return;
    opened = true;
    const name = $('.name'), rest = $$('.hero .lead, .hero .actions, .hero .note'), ball = $('.dot', heroArt);
    await Promise.race([document.fonts.load('800 100px "Bricolage Grotesque"'), new Promise(r => setTimeout(r, 1500))]);
    name.style.animation = $('.hero .intro').style.animation = 'none';
    if (scrollY > innerHeight * .4) return;
    const split = new SplitText('h1 span', { type: 'chars', charsClass: 'char' }), rows = $$('h1 span').map(s => split.chars.filter(c => s.contains(c)).reverse());
    const thin = { fontVariationSettings: "'opsz' 96, 'wdth' 75, 'wght' 200" }, full = { fontVariationSettings: "'opsz' 96, 'wdth' 100, 'wght' 800" };
    const drop = -(ball.getBoundingClientRect().bottom + 40) / heroArt.getScreenCTM().a, hit = .46;
    gsap.timeline({ onComplete: () => split.revert() })
      .fromTo(ball, { y: drop }, { y: 0, duration: hit, ease: FALL }, 0)
      .fromTo(rows[1], { yPercent: 78, ...thin }, { yPercent: 0, ...full, duration: .8, stagger: .035 }, hit)
      .fromTo(rows[0], { yPercent: 78, ...thin }, { yPercent: 0, ...full, duration: .8, stagger: .04 }, hit + .12)
      .fromTo(split.chars, { autoAlpha: 0 }, { autoAlpha: 1, duration: .01, stagger: 0 }, hit)
      .fromTo(ball, { scaleX: 1.12, scaleY: .86, transformOrigin: '50% 100%' }, { scaleX: 1, scaleY: 1, duration: .5, ease: POP, ...OFF }, hit)
      .to(ball, { y: -34, duration: .2, ease: 'power2.out' }, hit + .03).to(ball, { y: 0, duration: .24, ease: FALL }, hit + .23)
      .fromTo(rest, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: .5, stagger: .06, clearProps: 'all' }, hit + .4);
  }

  /* ---------- after the film: the ball between the two heads eclipses the photo, then becomes the button ---------- */
  function wrapUp(print) {
    const H = innerHeight, photo = $('.portrait'), about = $('#about').offsetTop, max = root.scrollHeight - H, R = 200;
    const spot = el => { const b = el.getBoundingClientRect(), o = main.getBoundingClientRect(); return { x: b.left + b.width / 2 - o.left, y: b.top + b.height / 2 - o.top, r: b.width / 2 }; };
    const to = (c, dx = 0, dy = 0) => ({ x: c.x + dx * c.r * 2, y: c.y + dy * c.r * 2, scale: (c.r + 2) / R });
    const ball = print || (() => { const art = arts.at(-1), m = art.getScreenCTM(), o = main.getBoundingClientRect(); return { el: $('.dot', art), x: m.e + 505 * m.a - o.left, y: m.f + 130 * m.a - o.top, r: 75 * m.a }; })();
    const p = spot(photo), m = { ...spot(mail), r: mail.offsetHeight / 2 - 2 }, side = mail.offsetWidth / 2 - m.r;

    // the button opens out of the circle, and the headline feels it (-10px leaves room for the focus ring)
    const letters = new SplitText('#talk', { type: 'chars', charsClass: 'char' });
    const reveal = gsap.timeline({ paused: true })
      .set(mail, { opacity: 1 }, .001)
      .fromTo(mail, { clipPath: `inset(0px ${side}px round 99px)` }, { clipPath: 'inset(-10px -10px round 99px)', duration: .5 }, .02)
      .fromTo($('span', mail), { opacity: 0 }, { opacity: 1, duration: .15 }, .16)
      .to(letters.chars.slice().reverse(), { yPercent: -9, duration: .14, ease: 'power2.out', stagger: .022 }, .02)
      .to(letters.chars.slice().reverse(), { yPercent: 0, duration: .4, ease: POP, stagger: .022 }, .16);
    gsap.set(mail, { opacity: 0 });

    const end = max - H * .06, back = about - H * .02, out = back - H * .16, cover = out - H * .2, start = Math.min(print ? about - H * .98 : ball.y - H * .5, cover - H * .3);
    const T = gsap.timeline({ paused: true, onUpdate: () => T.progress() === 1 ? reveal.play() : reveal.reverse() }), at = y => y - start, until = (a, b) => ({ duration: b - a, ease: 'power2.inOut' });
    gsap.set(dot, { autoAlpha: 0, ...to(ball), scale: ball.r / R, zIndex: 3 });
    T.set(ball.el, { opacity: 0 }, 1).set(dot, { autoAlpha: 1 }, 1)
      .to(dot, { ...to(p), ...until(start, cover) }, 1)
      .to(dot, { ...to(p, .1, -1.04), ...until(cover, out) }, at(cover) + 2)
      .set(dot, { zIndex: 1 }, at(out) + 1)
      .to(dot, { ...to(p, .16, -.09), ...until(out, back) }, at(out) + 3)
      .to(dot, { scale: m.r / R, duration: (end - back) * .26, ease: 'power2.inOut' }, at(back) + (end - back) * .2)
      .to(dot, { x: m.x, y: m.y, duration: (end - back) * .72, ease: 'power1.inOut' }, at(back) + (end - back) * .28 - 2)
      .set(dot, { zIndex: 3 }, at(end) - 40)
      .set(dot, { autoAlpha: 0 }, at(end));
    // the bottom is read live: a phone's toolbar moves it after everything here was measured
    const goal = () => scrollY >= root.scrollHeight - innerHeight - 2 ? 1 : gsap.utils.clamp(0, 1, (scrollY - start) / (end - start));
    let aim = goal();
    const ride = () => { const g = goal(); if (g !== aim) gsap.to(T, { progress: aim = g, duration: .3, ease: 'power3.out', overwrite: true }); };
    const reach = e => { if (e.target.matches(':focus-visible')) scrollTo(0, root.scrollHeight); };
    T.progress(1).progress(aim); // once through, so every start value is read in order
    if (aim < 1) reveal.progress(0).pause();
    addEventListener('scroll', ride, { passive: true }); addEventListener('resize', ride);
    $('#contact').addEventListener('focusin', reach);
    size = [innerWidth, root.scrollHeight];
    return () => { letters.revert(); removeEventListener('scroll', ride); removeEventListener('resize', ride); $('#contact').removeEventListener('focusin', reach); };
  }

  let keep = null, size, wait;
  addEventListener('resize', () => { // a hiding toolbar resizes the window but not the page, and needs no rebuild
    clearTimeout(wait);
    wait = setTimeout(() => {
      if (size && (innerWidth !== size[0] || root.scrollHeight !== size[1])) gsap.matchMediaRefresh();
    }, 200);
  });

  gsap.matchMedia().add({
    film: '(min-width: 900px) and (min-aspect-ratio: 1/1) and (min-height: 520px)',
    move: '(prefers-reduced-motion: no-preference)',
  }, ctx => {
    if (!ctx.conditions.move) return;
    const drawn = arts.map(a => a.innerHTML);
    root.classList.add('moving');
    const reel = ctx.conditions.film ? shoot() : inPlace();
    let undo;
    document.fonts.ready.then(() => { if (ctx.isReverted) return; ctx.add(() => { undo = wrapUp(reel?.print); }); }); // text heights are final now
    if (keep !== null) scrollTo(0, keep);
    open();
    return () => {
      keep = scrollY;
      undo?.(); reel?.stop();
      arts.forEach((a, i) => { a.innerHTML = drawn[i]; scenes[i].append(a); });
      root.classList.remove('moving');
    };
  });
})();
