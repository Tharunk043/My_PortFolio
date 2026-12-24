const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const OUT = 'cubic-bezier(.23,1,.32,1)', INOUT = 'cubic-bezier(.77,0,.175,1)';
const SPRING = getComputedStyle(document.documentElement).getPropertyValue('--spring');
const demos = [], html = document.documentElement;
let still = false;

/* ---------- One runner for every demo: plays while seen, stops for good when the visitor steps in ---------- */
const running = d => d.seen && !d.mine && !still && !document.hidden;
const sync = () => demos.forEach(d => d.sync?.());
const TAKEN = Symbol('taken');

function demo(root, { ready, script }) {
  const d = { root, seen: false, mine: false, say: t => { if (d.mine) $('#say').textContent = t; } };
  const take = e => { if (!e.isTrusted || d.mine) return; d.mine = true; d.finger?.classList.remove('down'); if (d.finger) d.finger.style.opacity = 0; d.sync?.(); };
  for (const type of ['click', 'focusin', 'keydown']) root.addEventListener(type, take, true);
  // Calm visitors keep the finished picture from the HTML and can still use every control.
  if (calm.matches) { d.mine = true; return d; }
  ready();
  demos.push(d);
  new IntersectionObserver(([e]) => { d.seen = e.isIntersecting; d.sync?.(); }, { rootMargin: '-22% 0px' }).observe(root);
  (async () => { for (;;) await script(d); })().catch(e => { if (e !== TAKEN) throw e; });
  return d;
}
// Waits `ms` of time in which the demo was really on screen and not paused.
const beat = (d, ms) => new Promise((ok, no) => {
  let left = ms, since = 0, id;
  d.sync = () => {
    clearTimeout(id);
    if (since) left -= performance.now() - since;
    since = 0;
    if (d.mine) return no(TAKEN);
    if (running(d)) { since = performance.now(); id = setTimeout(() => { d.sync = null; ok(); }, left); }
  };
  d.sync();
});
const centre = (el, R) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2 - R.left, r.top + r.height / 2 - R.top]; };

async function tap(d, el, act, from) {
  const R = d.root.getBoundingClientRect(), [x, y] = centre(el, R);
  if (!d.finger) { d.finger = document.createElement('i'); d.finger.className = 'finger'; d.root.append(d.finger); }
  const f = d.finger;
  if (f.style.opacity !== '1') { f.style.transition = 'none'; f.style.transform = `translate(${x + 60}px, ${y + 90}px)`; f.offsetWidth; f.style.transition = ''; }
  f.style.opacity = 1; f.style.transform = `translate(${x}px, ${y}px)`;
  await beat(d, 660);
  f.classList.add('down'); el.classList.add('press');
  await beat(d, 150);
  f.classList.remove('down'); el.classList.remove('press');
  act();
}
const lift = d => { if (d.finger) d.finger.style.opacity = 0; };

/* ---------- The spark: what one person did, on its way to everyone else ---------- */
function spark(root, from, to, { bend = -.22, ms = 720, delay = 0 } = {}) {
  if (calm.matches) return Promise.resolve();
  const R = root.getBoundingClientRect(), [ax, ay] = centre(from, R), [bx, by] = centre(to, R);
  const cx = (ax + bx) / 2 - (by - ay) * bend, cy = (ay + by) / 2 + (bx - ax) * bend, frames = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18, u = 1 - t, x = u * u * ax + 2 * u * t * cx + t * t * bx, y = u * u * ay + 2 * u * t * cy + t * t * by;
    const a = Math.atan2(u * (cy - ay) + t * (by - cy), u * (cx - ax) + t * (bx - cx));
    frames.push({ transform: `translate(${x}px, ${y}px) rotate(${a}rad) scaleX(${.2 + 3.2 * t * u})`, opacity: t < .06 || t === 1 ? 0 : 1 });
  }
  const el = document.createElement('i');
  el.className = 'spark'; root.append(el);
  return el.animate(frames, { duration: ms, delay, easing: INOUT, fill: 'backwards' }).finished.catch(() => {}).then(() => el.remove());
}
// A device feels the message land, like a buzz.
const nudge = el => { if (!calm.matches) el.animate([{ transform: 'none', easing: OUT }, { transform: 'translateY(-7px) rotate(.5deg)', offset: .16, easing: SPRING }, { transform: 'none' }], 760); };
const fresh = el => { el.classList.add('new', 'fresh'); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('fresh'))); };

/* ---------- Devices lean towards the pointer ---------- */
if (!calm.matches && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const leans = $$('.tilt').map(el => ({ el, x: 0, y: 0, vx: 0, vy: 0, on: false }));
  const pose = () => leans.forEach(l => { const s = getComputedStyle(l.el); l.rx = parseFloat(s.getPropertyValue('--rx')) || 0; l.ry = parseFloat(s.getPropertyValue('--ry')) || 0; });
  const io = new IntersectionObserver(es => es.forEach(e => { leans.find(l => l.el === e.target).on = e.isIntersecting; }));
  let tx = 0, ty = 0, raf = 0;
  const step = () => {
    let busy = false;
    for (const l of leans) {
      if (!l.on) continue;
      l.vx = (l.vx + (tx - l.x) * .018) * .86; l.vy = (l.vy + (ty - l.y) * .018) * .86;
      l.x += l.vx; l.y += l.vy;
      l.el.style.transform = `perspective(90em) rotateX(${(l.rx - l.y * 4).toFixed(3)}deg) rotateY(${(l.ry + l.x * 7).toFixed(3)}deg)`;
      busy ||= Math.abs(l.vx) + Math.abs(l.vy) + Math.abs(tx - l.x) + Math.abs(ty - l.y) > .002;
    }
    raf = busy ? requestAnimationFrame(step) : 0;
  };
  pose(); leans.forEach(l => io.observe(l.el)); addEventListener('resize', pose);
  addEventListener('pointermove', e => { if (still) return; tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; raf ||= requestAnimationFrame(step); }, { passive: true });
}

/* ---------- Pause ---------- */
const toggle = $('#motion');
toggle.hidden = calm.matches;
toggle.onclick = () => { still = !still; html.classList.toggle('still', still); toggle.setAttribute('aria-label', still ? 'Play motion' : 'Pause motion'); sync(); };
document.addEventListener('visibilitychange', sync);

/* ---------- Hero: one phone books, the doctor and the next patient see it ---------- */
{
  const root = $('#hero'), radios = $$('input', root), go = $('.go', root);
  const doctor = $('[data-doctor]', root), peer = $('[data-peer]', root), peerGo = $('.go', peer);
  const busy = { '09:30': 'Nila', '11:30': 'Dev', '14:30': 'Ravi' };
  let book = { ...busy, '10:30': 'Asha' }, seen = book;
  const mine = () => {
    const pick = radios.find(r => r.checked)?.value, free = radios.some(r => !book[r.value]);
    for (const r of radios) { const who = book[r.value]; r.disabled = !!who && who !== 'Asha'; r.parentNode.className = who === 'Asha' ? 'mine' : who ? 'taken' : ''; }
    go.firstChild.textContent = !free ? 'Clear the day' : !pick ? 'Pick a time' : book[pick] ? `Booked for ${pick}` : `Confirm ${pick}`;
    go.classList.toggle('off', free && !pick);
  };
  const theirs = time => {
    for (const li of $$('li[data-t]', doctor)) { const i = li.lastChild, who = seen[li.dataset.t]; i.classList.toggle('on', !!who); if (who) i.textContent = who; i.classList.toggle('new', who === 'Asha'); if (li.dataset.t === time) fresh(i); }
    for (const l of $$('[data-t]', peer)) { l.classList.toggle('taken', !!seen[l.dataset.t]); l.classList.remove('new'); if (l.dataset.t === time) fresh(l); }
    peerGo.firstChild.textContent = time ? `${time} was just taken` : 'Confirm 10:30'; peerGo.classList.toggle('off', !!time);
  };
  const clear = () => { book = seen = { ...busy }; radios.forEach(r => r.checked = false); mine(); theirs(); };
  const pick = time => { radios.find(r => r.value === time).checked = true; mine(); };
  const confirm = () => {
    if (radios.every(r => book[r.value])) return clear();
    const time = radios.find(r => r.checked)?.value;
    if (!time || book[time]) return;
    book = { ...book, [time]: 'Asha' }; mine();
    const row = $(`[data-t="${time}"] i`, doctor), slot = $(`[data-t="${time}"]`, peer), now = book;
    const land = el => { if (now !== book && book[time] !== 'Asha') return; seen = book; theirs(time); nudge(el); };
    spark(root, go, row, { bend: -.4, ms: 780 }).then(() => { land(doctor); d.say(`${time} booked. It is now on the doctor’s day and taken on the other patient’s phone.`); });
    spark(root, go, slot, { bend: -.16, ms: 900 }).then(() => nudge(peer));
  };
  root.addEventListener('change', mine);
  go.addEventListener('click', confirm);
  const d = demo(root, { ready: clear, async script(d) {
    await beat(d, 1300);
    for (const time of ['10:30', '14:00', '09:00']) {
      await tap(d, radios.find(r => r.value === time).parentNode, () => pick(time));
      await beat(d, 260);
      await tap(d, go, confirm);
      await beat(d, 500); lift(d);
      await beat(d, 3400);
    }
    clear();
  } });
}

const HAIR = { rao: ['bun'], omar: ['short'], lina: ['long', 1], asha: ['long', 1], kabir: ['short'] };
const portrait = who => { const [h, back] = HAIR[who], u = id => `<svg><use href="#${id}"/></svg>`; return (back ? u('hair-long-back') : '') + u('head') + u(`hair-${h}`); };
const enter = (el, y = 10) => { if (!calm.matches) el.animate([{ opacity: 0, transform: `translateY(${y}px) scale(.98)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: OUT }); return el; };

/* ---------- Schedula: doctor, date, time, confirm ---------- */
{
  const root = $('#schedula'), app = $('.app', root), find = $('.find', root), book = $('.pane.book', root), ticket = $('.ticket', root), go = $('.go', book);
  const docs = [['Dr. Mira Rao', 'General physician', 'rao'], ['Dr. Omar Sen', 'Skin specialist', 'omar'], ['Dr. Lina Paul', 'Children’s doctor', 'lina']];
  const taken = { 15: ['09:00', '10:00', '14:30'], 16: ['09:30', '11:30', '15:00'], 17: ['09:30', '11:30', '14:00'], 18: ['10:30', '11:00', '14:00'], 19: ['09:00', '11:30', '14:30'] };
  const names = { 15: 'Monday', 16: 'Tuesday', 17: 'Wednesday', 18: 'Thursday', 19: 'Friday' };
  const days = $$('[name=s-day]', root), times = $$('[name=s-time]', root), on = list => list.find(r => r.checked)?.value;
  let doc = 1, done = true;
  const pane = name => { app.dataset.pane = name; find.inert = name !== 'find'; book.inert = name === 'find'; };
  const render = () => {
    const day = on(days), time = on(times);
    for (const r of times) { r.disabled = done || taken[day].includes(r.value); if (r.disabled && !done) r.checked = false; r.parentNode.className = taken[day].includes(r.value) ? 'taken' : done && r.checked ? 'mine' : ''; }
    for (const r of days) r.disabled = done;
    go.firstChild.textContent = done ? 'Book another' : on(times) ? `Confirm ${time}` : 'Pick a time';
    go.classList.toggle('off', !done && !on(times));
  };
  const open = i => {
    doc = i; done = false;
    const [name, what, who] = docs[i], bust = $('.panel .bust', book);
    $('.panel p b', book).textContent = name; $('.panel p span', book).textContent = what;
    bust.className = `bust ${who}`; bust.innerHTML = portrait(who);
    times.forEach(r => { r.checked = false; }); days[1].checked = true;
    render(); pane('book');
  };
  const back = () => { ticket.classList.remove('out'); pane('find'); };
  const confirm = () => {
    if (done) return back();
    const day = on(days), time = on(times);
    if (!time) return;
    done = true; render();
    $('.t-time', ticket).textContent = time; $('.t-day', ticket).textContent = `${names[day]} ${day}`; $('.t-doc', ticket).textContent = docs[doc][0];
    ticket.classList.add('out');
    d.say(`Booked: ${docs[doc][0]}, ${names[day]} ${day} at ${time}.`);
  };
  const cards = $$('.card', find);
  // Focus follows the screen that slides in, so the keyboard is never left on a hidden one.
  cards.forEach((c, i) => c.addEventListener('click', e => { open(i); if (e.isTrusted) $('.chev', book).focus({ preventScroll: true }); }));
  $('.chev', book).addEventListener('click', () => { back(); cards[doc].focus({ preventScroll: true }); });
  go.addEventListener('click', () => { const again = done; confirm(); if (again) cards[doc].focus({ preventScroll: true }); });
  book.addEventListener('change', render);
  render();
  const d = demo(root, { ready: back, async script(d) {
    for (const [i, day, time] of [[1, '17', '11:00'], [2, '18', '09:30'], [0, '19', '10:00']]) {
      await beat(d, 900);
      await tap(d, cards[i], () => open(i));
      await beat(d, 700);
      const dayR = days.find(r => r.value === day), timeR = times.find(r => r.value === time);
      await tap(d, dayR.parentNode, () => { dayR.checked = true; render(); });
      await beat(d, 250);
      await tap(d, timeR.parentNode, () => { timeR.checked = true; render(); });
      await beat(d, 250);
      await tap(d, go, confirm);
      await beat(d, 700); lift(d);
      await beat(d, 3200);
      back();
    }
  } });
}

/* ---------- Appointment Scheduler: one seat, two coins ---------- */
{
  const root = $('#race'), seat = $('.seat', root), well = $('.well', root), both = $('.both', root), row = $('.key-row', root);
  const people = ['Asha', 'Kabir'].map((name, i) => { const r = $(`.racer[data-who="${i}"]`, root); return { name, dock: $('.dock', r), key: $('.key', r), wire: $(`.wire[data-who="${i}"]`, root), coin: $(`.coin.${name.toLowerCase()}`, root), sent: true }; });
  const DAY = '2027-03-16', MS = 560;
  const post = (p, body) => { p.wire.insertAdjacentHTML('beforeend', `<div class="msg">${body}</div>`); return enter(p.wire.lastChild); };
  let winner = people[0];
  const label = () => {
    people.forEach(p => { p.key.textContent = !p.sent ? 'Book 10:30' : p === winner ? 'Booked' : 'Taken'; p.key.setAttribute('aria-disabled', p.sent); });
    both.textContent = people.every(p => p.sent) ? 'Start again' : 'Press both at once';
  };
  const reset = () => { winner = null; row.classList.remove('on'); people.forEach(p => { p.sent = false; p.coin.getAnimations().forEach(a => a.cancel()); p.dock.append(p.coin); p.wire.replaceChildren(); }); label(); };
  const ask = p => {
    post(p, '<p><b>GET</b> /api/doctors/…/next-available</p>');
    setTimeout(() => { if (p.sent) { post(p, '<p><b class="code ok">200</b> OK</p><p class="why">No appointments available today. Next available appointment is on 2027-03-17.</p>'); d.say('200 OK. The next available appointment is on 17 March.'); } }, 420);
  };
  const press = p => {
    if (p.sent) return;
    p.sent = true;
    const won = !winner; winner ||= p; // the unique key: only the first one gets in
    post(p, `<p><b>POST</b> /api/appointments</p><dl><dt>patientName</dt><dd>${p.name}</dd><dt>appointmentDate</dt><dd>${DAY}</dd><dt>slotTime</dt><dd>10:30</dd></dl>`);
    const a = p.coin.getBoundingClientRect(), b = seat.getBoundingClientRect(), round = winner;
    const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2;
    if (won) seat.append(p.coin);
    if (!calm.matches) p.coin.animate(won
      ? [{ transform: `translate(${-dx}px, ${-dy}px) scale(${a.width / b.width})` }, { transform: 'scale(1.07)', offset: .72, easing: OUT }, { transform: 'none' }]
      : [{ transform: 'none' }, { transform: `translate(${dx * .74}px, ${dy * .74}px)`, offset: .42, easing: SPRING }, { transform: 'none' }], { duration: won ? MS : 1150, easing: INOUT });
    setTimeout(() => {
      if (winner !== round || !p.sent) return;
      label();
      if (won) { nudge(well); row.lastElementChild.textContent = p.name; row.classList.add('on'); enter(row); post(p, '<p><b class="code ok">201</b> Created</p><dl><dt>status</dt><dd>BOOKED</dd></dl>'); return d.say(`201 Created. ${p.name} has 10:30.`); }
      const m = post(p, `<p><b class="code no">409</b> Conflict</p><p class="why">Slot 10:30 on ${DAY} was just booked by another patient</p><button type="button">Ask for the next free day</button>`);
      const btn = $('button', m); btn.addEventListener('click', () => { btn.remove(); ask(p); p.key.focus({ preventScroll: true }); });
      d.say(`409 Conflict. 10:30 is already taken, so ${p.name} can ask for the next free day.`);
    }, calm.matches ? 0 : MS);
  };
  const duel = first => { press(people[first]); press(people[1 - first]); };
  people.forEach(p => p.key.addEventListener('click', () => press(p)));
  both.addEventListener('click', () => people.every(p => p.sent) ? reset() : duel(Math.random() < .5 ? 0 : 1));
  label();
  const d = demo(root, { ready: reset, async script(d) {
    for (const first of [1, 0]) {
      await beat(d, 1100);
      await tap(d, both, () => duel(first)); lift(d);
      await beat(d, 2600);
      const p = people[1 - first], btn = $('.msg button', p.wire);
      if (btn) await tap(d, btn, () => { btn.remove(); ask(p); });
      await beat(d, 500); lift(d);
      await beat(d, 4200);
      reset();
    }
  } });
}

/* ---------- ShopLive: the admin presses, the buyer’s tracker moves ---------- */
{
  const root = $('#shoplive'), next = $('.next', root), pill = $('[data-pill]', root), track = $('.track', root), phone = $('.phone', root);
  const names = ['Placed', 'Confirmed', 'Shipped', 'Delivered'], press = ['Mark as confirmed', 'Mark as shipped', 'Mark as delivered', 'Take a new order'];
  const says = ['We have your order.', 'The shop is packing your table lamp.', 'Your table lamp is on the road.', 'Your table lamp is at the door.'];
  let step = 2, sent = 0, shown = 0;
  const mark = (list, n) => list.forEach((el, i) => el.classList.toggle('done', i <= n));
  const admin = () => { next.textContent = press[step]; pill.textContent = names[step]; mark($$('.steps li', root), step); };
  const buyer = n => { track.dataset.step = n; mark($$('.rail i', track), n); mark($$('ol li', track), n); $('.title', track).textContent = names[n]; $('.say', track).textContent = says[n]; };
  const move = () => {
    step = (step + 1) % 4; admin();
    const n = step, id = ++sent;
    spark(root, next, $('.scenes', track), { bend: -.3 }).then(() => { if (id < shown) return; shown = id; buyer(n); nudge(phone); d.say(`Order is ${names[n].toLowerCase()}. The buyer’s tracker shows it too.`); });
  };
  next.addEventListener('click', move);
  const d = demo(root, { ready() { step = 0; admin(); buyer(0); }, async script(d) {
    await beat(d, 1500);
    await tap(d, next, move); lift(d);
    await beat(d, step === 3 ? 3600 : 2300);
  } });
}

/* ---------- PersonaAI: two personas, one topic ---------- */
{
  const root = $('#debate'), actors = [$('.pirate', root), $('.teacher', root)], bubble = $('.speech', root), line = $('p', bubble), next = $('.both', root), topics = $$('[name=topic]', root);
  const talk = [
    ['Coffee. Black as the hull, strong as the anchor.', 'Tea. At four. With a saucer, Captain.', 'A saucer slides clean off in a storm.', 'Then sit up straight and hold it.'],
    ['Homework? I burned mine and sailed by the stars.', 'Which is why you are lost, Captain.', 'Lost! I found three islands that way.', 'You found the same island three times.'],
    ['A captain is never late. The tide is early.', 'The bell rang at nine. It is twelve past.', 'Twelve minutes! I once missed a whole summer.', 'Then you will write to it and apologise.'],
  ];
  let topic = 0, n = 1;
  const show = () => {
    const side = n % 2;
    line.textContent = talk[topic][n]; bubble.dataset.side = side;
    actors.forEach((a, i) => a.classList.toggle('talk', i === side));
    if (!calm.matches) line.animate([{ opacity: 0, transform: `translateX(${side ? 18 : -18}px)` }, { opacity: 1, transform: 'none' }], { duration: 280, easing: OUT });
    d.say(`${side ? 'Teacher' : 'Pirate'}: ${talk[topic][n]}`);
  };
  const step = () => { n = (n + 1) % 4; show(); };
  next.addEventListener('click', step);
  root.addEventListener('change', () => { topic = +topics.find(t => t.checked).value; n = 0; show(); });
  const d = demo(root, { ready() {}, async script(d) {
    await beat(d, 3400);
    if (n < 3) return step();
    topic = (topic + 1) % 3; topics[topic].checked = true; n = 0; show();
  } });
}

/* ---------- StruxaOps goes up when it is seen; its last part never quite lands ---------- */
new IntersectionObserver(([e]) => { e.target.classList.toggle('seen', e.isIntersecting); if (e.isIntersecting) e.target.classList.add('up'); }, { threshold: .3 }).observe($('#struxa'));

/* ---------- Copy address ---------- */
{
  const copy = $('#copy'), label = copy.firstElementChild;
  let back;
  copy.hidden = !navigator.clipboard;
  copy.addEventListener('click', () => navigator.clipboard.writeText(copy.dataset.email).then(() => 'Copied', () => 'Select it to copy').then(t => {
    label.textContent = t; $('#say').textContent = t === 'Copied' ? 'Address copied' : 'The address could not be copied';
    clearTimeout(back); back = setTimeout(() => { label.textContent = 'Copy address'; }, 2000);
  }));
}
