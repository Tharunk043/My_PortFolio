const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(done => setTimeout(done, calm ? 0 : ms));
// Each demo plays once, when its top has come up far enough for the rest to be in view. Nothing loops.
const whenSeen = (el, play) => calm || new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); play(); } }, { rootMargin: '-12% 0px -58% 0px' }).observe(el);
const tap = async el => { el.classList.add('tap'); await wait(120); el.classList.remove('tap'); el.click(); };

/* Syntax colours. One pattern covers the short Kotlin, Java, TypeScript and JSON excerpts here. */
const TOKEN = /(?<c>\/\/.*|\/\*.*?\*\/|…)|(?<p>"[^"]*"(?=:))|(?<s>"[^"]*"|'[^']*'|`[^`]*`)|(?<n>@\w+|₹?\b\d[\w.]*\b|\btrue\b|\bfalse\b)|(?<k>\b(?:private|fun|val|by|in|if|throw|new|export|class|const)\b)|(?<f>\b\w+(?=\())/g;
for (const line of $$('.code code > span')) {
  const text = line.textContent, bits = [];
  let at = 0;
  for (const m of text.matchAll(TOKEN)) {
    const s = document.createElement('span');
    s.className = Object.keys(m.groups).find(k => m.groups[k]); s.textContent = m[0];
    bits.push(text.slice(at, m.index), s); at = m.index + m[0].length;
  }
  line.replaceChildren(...bits, text.slice(at));
}

/* Hero: the sliders write to the same custom properties the h1 is styled with */
const h1 = $('h1'), form = $('.styles');
const VARS = { weight: '--w', track: '--track', pad: '--pad', line: '--line', gap: '--gap' };
const apply = r => {
  const v = r.dataset.unit === 'em' ? +(+r.value).toFixed(3) + 'em' : r.value + (r.dataset.unit || '');
  h1.style.setProperty(VARS[r.name], v);
  $('output', r.parentNode).textContent = v;
};
form.addEventListener('input', e => { sweep = 0; apply(e.target); });
form.addEventListener('submit', e => e.preventDefault());
new ResizeObserver(() => { $('.size').textContent = `h1  ${h1.offsetWidth} × ${h1.offsetHeight}`; }).observe(h1);
if (innerWidth < 761) for (const [name, v] of [['pad', 14], ['line', 5], ['gap', 11]]) { form[name].value = v; apply(form[name]); }
// On load one slider moves by itself and the name follows: the page's sentence, acted out once.
let sweep = 0;
if (!calm) {
  const w = form.weight, from = 240, to = +w.value, ms = 1000;
  w.value = from; apply(w);
  Promise.race([document.fonts.load('580 100px Onest', 'Tharun'), wait(900)]).then(() => {
    document.documentElement.classList.add('ready');
    const t0 = sweep = performance.now();
    requestAnimationFrame(function step(now) {
      if (!sweep) return;
      const t = Math.min(1, Math.max(0, now - t0) / ms), e = t < .5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2;
      w.value = from + (to - from) * e; apply(w);
      if (t < 1) requestAnimationFrame(step);
    });
  });
}

/* Schedula: one state object, two sides that read it */
{
  const root = $('.schedula'), win = $('.window', root), [dates, slots] = $$('.chips', win);
  const s = { step: 3, date: 'Tomorrow', time: '11:00 AM' };
  let touched = false;
  const light = key => $$('[data-key]', win).forEach(el => el.classList.toggle('on', !!key && el.dataset.key.split(' ').includes(key)));
  const press = (box, value) => $$('button', box).forEach(b => b.setAttribute('aria-pressed', b.textContent === value));
  const go = (step, key) => {
    s.step = step;
    if (step < 1) s.time = '';
    $$('[data-view]', win).forEach(v => { const n = +v.dataset.view; v.classList.toggle('now', n === step); v.classList.toggle('past', n < step); });
    $$('.stages li').forEach((li, i) => { li.classList.toggle('at', i === Math.min(step, 2)); li.classList.toggle('past', i < step); });
    $$('.crumbs button').forEach((b, i) => i === Math.min(step, 2) ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
    draw(key);
  };
  const draw = key => {
    press(dates, s.date); press(slots, s.time); light(key);
    const vars = { step: ['DATE', 'TIME', 'CONFIRM', 'CONFIRM'][s.step], date: `"${s.date}"`, time: `"${s.time}"`, done: s.step === 3 };
    for (const k in vars) $(`[data-var=${k}]`, win).textContent = vars[k];
    $$('[data-out]', win).forEach(el => { el.textContent = s[el.dataset.out]; });
  };
  dates.addEventListener('click', e => { if (e.target.matches('button')) { s.date = e.target.textContent; draw('d1'); } });
  slots.addEventListener('click', e => { if (e.target.matches('button')) { s.time = e.target.textContent; draw('t1'); } });
  const [toTime, toConfirm, pay, again] = $$('.go', win);
  toTime.onclick = () => { s.date ||= 'Today'; go(1, 't0'); };
  toConfirm.onclick = () => { s.time ||= '11:00 AM'; go(2, 'c0'); };
  pay.onclick = () => go(3, 'k0');
  again.onclick = () => { s.date = ''; go(0, 'd0'); };
  $$('.crumbs button').forEach((b, i) => { b.onclick = () => { s.date ||= 'Tomorrow'; if (i > 1) s.time ||= '11:00 AM'; go(i, 'dtc'[i] + 0); }; });
  // Point at either side and the other side answers.
  const point = e => { const el = e.target.closest('[data-key]'); if (el) light(el.dataset.key.split(' ').at(-1)); };
  win.addEventListener('pointerover', point); win.addEventListener('focusin', point);
  win.addEventListener('pointerdown', e => { if (e.isTrusted) touched = true; }, true);
  win.addEventListener('keydown', () => { touched = true; }, true);
  if (calm) go(3, 'k0');
  else {
    s.date = s.time = ''; go(0, 'd0');
    whenSeen(win, async () => {
      for (const [ms, el] of [[500, dates.children[1]], [650, toTime], [850, slots.children[4]], [650, toConfirm]]) {
        await wait(ms); if (touched) return; await tap(el);
      }
    });
  }
}

/* Appointment Scheduler: whoever reaches the unique key first gets the slot */
{
  const race = $('.race'), send = $('[data-send]'), ask = $('[data-next]'), key = $$('.key', race), thrown = $$('.thrown', race);
  const res = { a: $('.res.a'), b: $('.res.b'), c: $('.res.c') }, who = { a: 'Meera', b: 'Dev' };
  const won = res.a.querySelector('code').cloneNode(true), lost = res.b.querySelector('code').cloneNode(true);
  const on = (els, yes) => els.forEach(el => el.classList.toggle('on', yes));
  const answer = (id, ok) => {
    $('[data-code]', res[id]).textContent = ok ? '201 Created' : '409 Conflict';
    $('[data-who]', res[id]).textContent = ok ? `${who[id]} has the slot` : `${who[id]} was second`;
    $('code', res[id]).replaceWith((ok ? won : lost).cloneNode(true));
    $(`.lane.${id} b`).classList.toggle('no', !ok); res[id].classList.toggle('no', !ok); res[id].classList.remove('wait');
  };
  const clear = () => { on([...key, ...thrown], false); Object.values(res).forEach(r => r.classList.add('wait')); ask.disabled = true; ask.textContent = 'Find the next free day'; $$('.lane b').forEach(b => { b.classList.remove('no'); b.getAnimations().forEach(a => a.cancel()); }); };
  // Moves a packet along its lane, stopping at x, and leaves it there.
  const move = (id, x, ms, o = {}) => $(`.lane.${id} b`).animate([{ opacity: 1, transform: `translateX(${o.from || 0}px)` }, { opacity: 1, transform: `translateX(${x}px)` }], { duration: calm ? 0 : ms, easing: o.ease || 'cubic-bezier(.77,0,.175,1)', fill: 'forwards' });
  async function run() {
    clear(); send.disabled = true; send.textContent = 'Sending…';
    const first = Math.random() < .5 ? 'a' : 'b', second = first === 'a' ? 'b' : 'a';
    const lane = $('.lane.a'), chip = $('b', lane).offsetWidth, gate = $('.gate').offsetLeft - lane.offsetLeft, end = lane.offsetWidth - chip;
    move(first, gate - chip + 14, 520); move(second, gate - chip + 14, 620);
    await wait(560); on(key, true); move(first, end, 520, { from: gate - chip + 14, ease: 'cubic-bezier(.23,1,.32,1)' });
    await wait(240); answer(first, true);
    await wait(320); on(thrown, true); answer(second, false);
    ask.disabled = false; ask.textContent = `Find ${who[second]} the next free day`;
    send.disabled = false; send.textContent = 'Send both again';
  }
  send.onclick = run;
  ask.onclick = async () => {
    ask.disabled = true;
    const lane = $('.lane.c');
    move('c', lane.offsetWidth - $('b', lane).offsetWidth, 620);
    await wait(560); if (!res.a.classList.contains('wait')) { res.c.classList.remove('wait'); ask.disabled = false; }
  };
  if (!calm) { clear(); whenSeen(innerWidth > 1200 ? race : $('.gate'), () => { if (!send.disabled && res.a.classList.contains('wait')) run(); }); }
  else { on([...key, ...thrown], true); send.textContent = 'Send both again'; }
}

/* ShopLive: admin, server, wire, client, buyer, in that order */
{
  const FLOW = ['PLACED', 'CONFIRMED', 'SHIPPED', 'DELIVERED'], VERB = ['Mark as confirmed', 'Mark as shipped', 'Mark as delivered', 'Start a new order'];
  const NEWS = ['We have your order', 'Your order is confirmed', 'Your desk lamp is on its way', 'Your desk lamp was delivered'];
  const move = $('[data-move]'), log = $('.log'), buyer = $('.buyer'), first = log.firstElementChild;
  let at = 3, run = 0, order = 0;
  const admin = () => { $('[data-status]').textContent = FLOW[at].toLowerCase(); move.textContent = VERB[at]; };
  const follow = () => { buyer.dataset.stage = at; $('[data-news]').textContent = NEWS[at]; $$('.stops li').forEach((li, i) => li.classList.toggle('at', i === at)); };
  const hops = $$('.hop'), hop = (...n) => hops.forEach((el, i) => el.classList.toggle('lit', n.includes(i)));
  const flash = (sel, yes) => $$(sel).forEach(el => el.classList.toggle('on', yes));
  const line = (cls, what, text) => {
    const li = document.createElement('li'); li.className = cls;
    li.append(Object.assign(document.createElement('b'), { textContent: what }), Object.assign(document.createElement('span'), { textContent: text }));
    log.append(li); log.scrollTop = log.scrollHeight;
  };
  const reset = () => { at = 0; order++; log.replaceChildren(first); admin(); follow(); flash('.push, .got', false); hop(); };
  move.onclick = async () => {
    const id = ++run;
    if (at === 3) return reset();
    at++; admin(); flash('.got', false); hop(0); flash('.push', true);
    const status = FLOW[at];
    line('up', 'PUT', `/admin/orders/demo-42/status?status=${status}`);
    // However fast the button is pressed, every PUT gets its message. The screens only show the latest.
    const mine = order, latest = () => id === run;
    await wait(230); if (mine !== order) return;
    line('down', 'MESSAGE', JSON.stringify({ orderId: 'demo-42', status })); if (latest()) hop(0, 1);
    await wait(230); if (latest()) { hop(0, 1, 2); flash('.push', false); flash('.got', true); }
    await wait(230); if (latest()) { hop(0, 1, 2, 3); follow(); }
  };
  if (calm) { follow(); flash('.push, .got', true); hop(0, 1, 2, 3); }
  else { reset(); whenSeen(innerWidth > 1200 ? $('.admin') : buyer, async () => { await wait(300); if (!at) tap(move); }); }
}

/* StruxaOps */
if (!calm) { const b = $('.branches'); b.classList.add('wait'); whenSeen(b, () => b.classList.remove('wait')); }

/* Copy the address */
const EMAIL = 'tharunvelamakuru143@gmail.com', toast = $('.toast');
async function copy() {
  try { await navigator.clipboard.writeText(EMAIL); toast.textContent = 'Address copied'; }
  catch { toast.textContent = `Copying is blocked here. Write to ${EMAIL}`; }
  toast.classList.add('show'); clearTimeout(copy.t); copy.t = setTimeout(() => toast.classList.remove('show'), 2600);
}
$('.copy').hidden = false; $('[data-copy]').onclick = copy;

/* Command palette */
const dialog = $('dialog'), field = $('dialog input'), hits = $('#hits'), mac = /Mac|iP(hone|ad)/.test(navigator.platform);
const COMMANDS = [
  ...[['Schedula', '#schedula'], ['Appointment Scheduler', '#scheduler'], ['ShopLive', '#shoplive'], ['StruxaOps', '#struxaops'], ['PersonaAI', '#persona'], ['About me', '#about'], ['What I work with', '#tools'], ['Contact', '#contact']].map(([name, href]) => ({ name, href, kind: 'Go to' })),
  { name: 'Copy the email address', kind: 'Copy', run: copy },
  { name: 'Send an email', kind: 'Email', href: 'mailto:' + EMAIL },
  { name: 'GitHub profile', kind: 'GitHub', href: 'https://github.com/Tharunk043' },
  { name: 'LinkedIn profile', kind: 'LinkedIn', href: 'https://linkedin.com/in/tharun-velamakuru' },
  ...$$('#work .link').map(a => ({ name: a.textContent, kind: 'Open', href: a.href })),
];
let active = 0;
const choose = i => {
  const all = $$('a', hits); active = all.length ? (i + all.length) % all.length : 0;
  all.forEach((a, n) => a.setAttribute('aria-selected', n === active));
  all[active] ? field.setAttribute('aria-activedescendant', all[active].id) : field.removeAttribute('aria-activedescendant');
  all[active]?.scrollIntoView({ block: 'nearest' });
};
const search = () => {
  const words = field.value.toLowerCase().split(/\s+/);
  const found = COMMANDS.filter(c => words.every(w => `${c.name} ${c.kind}`.toLowerCase().includes(w)));
  hits.replaceChildren(...found.map((c, i) => {
    const a = document.createElement('a'), kind = document.createElement('span');
    a.id = 'hit' + i; a.role = 'option'; a.tabIndex = -1; if (c.href) a.href = c.href;
    kind.textContent = c.kind; a.append(c.name, kind);
    a.onclick = () => {
      dialog.close(); c.run?.();
      if (c.href?.[0] === '#') { const h = $(c.href + ' h2'); h.tabIndex = -1; setTimeout(() => h.focus({ preventScroll: true })); }
    };
    a.onpointermove = () => i !== active && choose(i);
    return a;
  }));
  $('.none').hidden = found.length > 0;
  choose(0);
};
const open = () => { if (dialog.open) return; field.value = ''; dialog.showModal(); search(); field.focus(); };
field.addEventListener('input', search);
field.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); choose(active + (e.key === 'ArrowDown' ? 1 : -1)); }
  if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $$('a', hits)[active]?.click(); }
});
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
$('[data-close]').onclick = () => dialog.close();
$$('[data-palette]').forEach(b => { b.hidden = false; b.onclick = open; if (mac) $('kbd', b).textContent = '⌘ K'; });
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); dialog.open ? dialog.close() : open(); } });
