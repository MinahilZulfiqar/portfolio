const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* phone menu */
const top_ = document.querySelector('.top');
const menu = document.querySelector('.menu');
if (menu) {
  const set = open => {
    top_.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', open);
    menu.textContent = open ? 'Close' : 'Menu';
  };
  menu.addEventListener('click', () => set(!top_.classList.contains('open')));
  $$('.top nav a').forEach(a => a.addEventListener('click', () => set(false)));
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && top_.classList.contains('open')) { set(false); menu.focus(); }
  });
}

/* play a section's motion once, when it arrives */
const seen = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
}), { threshold: .15, rootMargin: '0px 0px -8% 0px' });
$$('[data-up],[data-in]').forEach(el => seen.observe(el));

/* mark the current section in the nav */
const links = $$('.top nav a[href*="#"], .toc a');
const inView = new Set();
const spots = $$('main [id]');
const spy = new IntersectionObserver(es => {
  es.forEach(e => e.isIntersecting ? inView.add(e.target) : inView.delete(e.target));
  const now = spots.filter(s => inView.has(s)).pop();
  if (!now) return;
  links.forEach(a => {
    if (a.hash !== '#' + now.id) { a.removeAttribute('aria-current'); return; }
    if (a.hasAttribute('aria-current')) return;
    a.setAttribute('aria-current', 'true');
    const row = a.closest('.toc .wrap');
    if (row) row.scrollTo({ left: a.offsetLeft - row.clientWidth / 2 + a.clientWidth / 2, behavior: still ? 'auto' : 'smooth' });
  });
}, { rootMargin: '-35% 0px -60% 0px' });
spots.forEach(s => spy.observe(s));

/* scroll-linked: reading bar and drifting screens */
const pix = $$('.pix');
let queued = false;
function onScroll() {
  queued = false;
  const max = root.scrollHeight - innerHeight;
  root.style.setProperty('--read', max > 0 ? Math.min(1, scrollY / max) : 0);
  if (still) return;
  for (const p of pix) {
    const r = p.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) continue;
    const s = (innerHeight / 2 - (r.top + r.height / 2)) / innerHeight;
    p.style.setProperty('--s', Math.max(-1, Math.min(1, s)).toFixed(3));
  }
}
addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
addEventListener('resize', onScroll);
onScroll();

/* hero: problem, pen mark, fix. Three real findings, on a loop you can stop */
const stage = document.querySelector('.stage');
if (stage) {
  const hero = document.querySelector('.hero');
  const demos = $$('.demo', stage), picks = $$('.picks [data-i]', stage), toggle = stage.querySelector('.pause');
  let now = 0, playing = !still, onScreen = true, timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  function show(i) {
    timers.forEach(clearTimeout); timers = [];
    now = i;
    hero.dataset.p = demos[i].dataset.p;
    demos.forEach((d, k) => {
      d.classList.toggle('on', k === i);
      d.classList.remove('p1', 'p2');
      d.setAttribute('aria-hidden', k !== i);
    });
    picks.forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    stage.classList.remove('playing');
    const d = demos[i];
    if (still) { d.classList.add('p2'); return; }
    later(() => d.classList.add('p1'), 1000);
    later(() => { d.classList.remove('p1'); d.classList.add('p2'); }, 3800);
    if (playing && onScreen) { void stage.offsetWidth; stage.classList.add('playing'); later(() => show((now + 1) % demos.length), 8000); }
  }
  picks.forEach((b, k) => b.addEventListener('click', () => show(k)));
  toggle.hidden = still;
  toggle.addEventListener('click', () => {
    playing = !playing;
    toggle.textContent = playing ? 'Pause' : 'Play';
    show(now);
  });
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting === onScreen) return;
    onScreen = e.isIntersecting;
    if (onScreen) show(now); else { timers.forEach(clearTimeout); stage.classList.remove('playing'); }
  }).observe(stage);
  show(0);

  /* the name's letters widen near the pointer */
  const letters = $$('.name i');
  if (!still && matchMedia('(hover:hover)').matches) {
    const base = .62;
    hero.addEventListener('pointermove', e => {
      const box = letters.map(l => l.getBoundingClientRect());
      letters.forEach((l, k) => {
        const b = box[k], d = Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2);
        l.style.setProperty('--w', (d > 260 ? base : base + (1 - d / 260) * .38).toFixed(2));
      });
    });
    hero.addEventListener('pointerleave', () => letters.forEach(l => l.style.removeProperty('--w')));
  }
}

/* portrait turns towards the pointer */
const me = document.querySelector('.me');
if (me && !still) addEventListener('pointermove', e => {
  const b = me.getBoundingClientRect();
  if (b.bottom < 0 || b.top > innerHeight) return;
  me.style.setProperty('--mx', ((e.clientX / innerWidth) * 2 - 1).toFixed(2));
  me.style.setProperty('--my', ((e.clientY / innerHeight) * 2 - 1).toFixed(2));
}, { passive: true });

/* score counts up */
const score = document.querySelector('.score [data-n]');
if (score && !still) {
  const end = +score.dataset.n;
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    const t0 = performance.now();
    (function tick(t) {
      const k = Math.min(1, Math.max(0, (t - t0) / 1100));
      score.textContent = (end * (1 - (1 - k) ** 3)).toFixed(1);
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  }, { threshold: .4 });
  io.observe(score);
}

/* app screens: buttons move one phone at a time, arrow keys scroll natively */
const flow = document.querySelector('.flow');
if (flow) {
  const go = $$('[data-go]'), step = () => flow.children[1].offsetLeft - flow.children[0].offsetLeft;
  const ends = () => {
    go[0].disabled = flow.scrollLeft < 8;
    go[1].disabled = flow.scrollLeft > flow.scrollWidth - flow.clientWidth - 8;
  };
  go.forEach(b => b.addEventListener('click', () => flow.scrollBy({ left: b.dataset.go * step(), behavior: still ? 'auto' : 'smooth' })));
  flow.addEventListener('scroll', ends, { passive: true });
  addEventListener('resize', ends);
  ends();
}

/* copy email */
const copy = document.querySelector('[data-copy]');
if (copy) copy.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(copy.dataset.copy); copy.textContent = 'Email copied'; }
  catch { copy.textContent = 'Select the address to copy it'; }
  setTimeout(() => copy.textContent = 'Copy email', 2400);
});
