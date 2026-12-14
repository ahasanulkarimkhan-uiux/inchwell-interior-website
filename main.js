(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wide = matchMedia('(min-width: 900px)');
  const hasGsap = !!(window.gsap && window.ScrollTrigger);
  const motion = hasGsap && !reduce;
  if (hasGsap) gsap.registerPlugin(...[ScrollTrigger, window.Flip].filter(Boolean));

  if (motion) root.classList.add('motion');

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const span = (p, a, b) => clamp((p - a) / (b - a));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  /* Run fn(true/false) as an element enters or leaves the viewport */
  const watch = (el, fn, threshold = 0.45) =>
    new IntersectionObserver(([e]) => fn(e.isIntersecting), { threshold }).observe(el);

  /* ---------- Navigation ---------- */
  const menu = $('.nav__menu'), drawer = $('#drawer');
  const setMenu = (open) => {
    drawer.hidden = !open;
    menu.setAttribute('aria-expanded', open);
    menu.textContent = open ? 'Close' : 'Menu';
  };
  menu.addEventListener('click', () => setMenu(drawer.hidden));
  drawer.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !drawer.hidden) { setMenu(false); menu.focus(); } });
  wide.addEventListener('change', () => setMenu(false));
  /* Leaving the header by keyboard closes the menu so it never covers the focused element */
  $('#nav').addEventListener('focusout', (e) => { if (!drawer.hidden && e.relatedTarget && !e.relatedTarget.closest('#nav')) setMenu(false); });
  /* Site pages outside this landing page */
  $$('[data-site]').forEach((a) => a.addEventListener('click', (e) => e.preventDefault()));

  /* ---------- Hero: the studio as a photograph, then each larger home drawn in lines and resolved on scroll ---------- */
  if ($('.lux')) {
    const pinBox = $('.lux__pin'), stage = $('.lux__stage'), scenes = $$('.scene'), picks = $$('[data-go]'), cap = $('.lux__cap');
    scenes.forEach((s) => { s.paths = $$('path', s); s.img = $('img', s); s.svg = $('svg', s); });
    const N = scenes.length, START = 0.04, SEG = 0.3;
    /* Where each home sits fully finished on the scroll, for the index buttons */
    const HOLD = scenes.map((_, k) => (k === 0 ? 0 : Math.min(1, START + (k - 1) * SEG + SEG * 0.85)));
    let shown = -1;
    const caption = (i) => {
      if (i === shown) return;
      shown = i;
      const d = scenes[i].dataset;
      cap.replaceChildren(...[[d.type, 'b'], [d.place, 'span'], [d.size, 'span']].map(([t, tag]) => { const n = document.createElement(tag); n.textContent = t; return n; }));
      picks.forEach((b, n) => b.setAttribute('aria-pressed', n === i));
    };
    /* ground: the pale sheet covers the home before; lines: how much is drawn; photo: the finished room; out: lines fade */
    const paint = (s, ground, lines, photo, out) => {
      s.style.opacity = ground;
      s.style.visibility = ground > 0 ? 'visible' : 'hidden';
      s.img.style.opacity = photo;
      if (!s.svg) return;
      s.svg.style.opacity = 1 - out;
      const n = s.paths.length;
      s.paths.forEach((p, i) => { p.style.strokeDashoffset = 1 - ease(span(lines, (i / n) * 0.55, (i / n) * 0.55 + 0.45)); });
    };
    const render = (p) => {
      paint(scenes[0], 1, 1, 1, 1);
      let at = 0;
      for (let k = 1; k < N; k += 1) {
        const t = span(p, START + (k - 1) * SEG, START + k * SEG);
        paint(scenes[k], span(t, 0, 0.14), span(t, 0.06, 0.5), span(t, 0.44, 0.72), span(t, 0.64, 0.84));
        if (t > 0.06) at = k;
      }
      caption(at);
    };
    /* One home, finished, with no movement: reduced motion and the index buttons on phones */
    const still = (i) => { scenes.forEach((s, k) => paint(s, k <= i ? 1 : 0, 1, 1, 1)); caption(i); };
    still(0);

    if (!motion) {
      picks.forEach((b, i) => b.addEventListener('click', () => still(i)));
    } else {
      let pin = null, tween = null;
      const mm = gsap.matchMedia();
      mm.add('(min-width: 900px)', () => {
        root.classList.add('wide');
        pin = ScrollTrigger.create({ trigger: pinBox, start: 'top top+=76', end: 'bottom bottom', onUpdate: (s) => render(s.progress), onRefresh: (s) => render(s.progress) });
        render(pin.progress);
        return () => { pin = null; root.classList.remove('wide'); still(0); };
      });
      mm.add('(max-width: 899px)', () => {
        /* Phones: after a pause on the studio, the three larger homes play once and stop on the villa */
        const state = { p: 0 };
        tween = gsap.to(state, { p: 1, duration: 10, delay: 2.5, ease: 'none', paused: true, onUpdate: () => render(state.p) });
        const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { tween.play(); io.disconnect(); } }, { threshold: 0.4 });
        io.observe(stage);
        return () => { io.disconnect(); tween.kill(); tween = null; still(0); };
      });
      picks.forEach((b, i) => b.addEventListener('click', () => {
        if (pin) {
          const y = pin.start + (pin.end - pin.start) * HOLD[i];
          return lenis ? lenis.scrollTo(y, { duration: 1.4 }) : scrollTo({ top: y, behavior: 'smooth' });
        }
        if (tween) tween.kill();
        still(i);
      }));
    }
  }

  if ($('.hero__plan')) {
  /* ---------- Hero: floor plan stands up into the room ---------- */
  /* Each shape: plan points (top view) and the same corners traced on the day photo (2576 x 1438) */
  const ellipse = (cx, cy, rx, ry) => Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });
  const shapes = [
    { cls: 'floor', plan: [[800,120],[1776,120],[1776,1320],[800,1320]], room: [[1285,1048],[2125,1095],[2576,1438],[420,1438]] },
    { cls: 'wall', plan: [[800,120],[1776,120],[1776,120],[800,120]], room: [[1285,232],[2128,78],[2125,1095],[1285,1048]] },
    { cls: 'joinery', plan: [[800,1320],[800,120],[1010,120],[1010,1320]], room: [[310,0],[1283,232],[1283,1048],[420,1438]] },
    { cls: 'bed hit', plan: [[820,430],[990,430],[990,820],[820,820]], room: [[778,230],[1186,385],[1186,1090],[778,1288]], label: ['Queen wall bed', 905, 625, true] },
    { cls: 'rug', plan: [[1100,760],[1500,760],[1500,1230],[1100,1230]], room: [[1330,1218],[1648,1262],[1648,1438],[1095,1438]] },
    { cls: 'window', plan: [[1330,100],[1630,100],[1630,140],[1330,140]], room: [[1560,305],[1856,280],[1860,862],[1560,852]], label: ['Window', 1480, 80] },
    { cls: 'chair', plan: [[1170,290],[1260,290],[1260,390],[1170,390]], room: [[1452,950],[1560,945],[1620,968],[1520,985]] },
    { cls: 'chair', plan: [[1600,290],[1690,290],[1690,390],[1600,390]], room: [[1815,975],[1895,968],[1990,1000],[1900,1015]] },
    { cls: 'table hit', plan: ellipse(1430, 340, 135, 135), room: ellipse(1694, 877, 174, 28), label: ['Table for two', 1430, 530] },
    { cls: 'sofa hit', plan: [[1530,660],[1756,660],[1756,1150],[1530,1150]], room: [[1748,1008],[2066,1022],[2515,1182],[1648,1250]], label: ['Sofa', 1643, 915] },
    { cls: 'desk joinery hit', plan: [[1010,880],[1170,880],[1170,1130],[1010,1130]], room: [[310,1045],[778,955],[944,967],[524,1092]], label: ['Fold-down desk', 1140, 1190] },
  ];
  const NS = 'http://www.w3.org/2000/svg';
  const hero = $('.hero'), svg = $('.hero__plan'), stage = $('.hero__stage');
  const el = (name, cls, parent = svg) => { const n = document.createElementNS(NS, name); if (cls) n.setAttribute('class', cls); parent.appendChild(n); return n; };
  shapes.forEach((s) => { s.node = el('polygon', s.cls.split(' ').map((c) => (c === 'hit' ? c : 'shape--' + c)).join(' ') + ' shape'); });
  const labels = el('g');
  const addText = (str, x, y, vertical) => {
    const t = el('text', null, labels);
    t.textContent = str; t.setAttribute('x', x); t.setAttribute('y', y); t.setAttribute('text-anchor', 'middle');
    if (vertical) t.setAttribute('transform', `rotate(-90 ${x} ${y})`);
  };
  shapes.forEach((s) => s.label && addText(...s.label));
  addText('12 ft', 1288, 1385);
  addText('20 ft', 762, 720, true);

  let progress = 0;
  const draw = (m) => {
    const dx = wide.matches ? 540 : 0, k = wide.matches ? 0.9 : 1;
    const px = (x) => (x - 1288) * k + 1288 + dx, py = (y) => (y - 720) * k + 690;
    shapes.forEach((s) => {
      s.node.setAttribute('points', s.plan.map(([x, y], i) => {
        const [rx, ry] = s.room[i];
        return `${(px(x) * (1 - m) + rx * m).toFixed(1)},${(py(y) * (1 - m) + ry * m).toFixed(1)}`;
      }).join(' '));
    });
    labels.setAttribute('transform', `translate(${1288 * (1 - k) + dx} ${720 * (1 - k) - 30 * (k < 1)}) scale(${k})`);
  };

  const photo = $('.hero__photo'), scrim = $('.hero__scrim'), copy = $('.hero__copy'),
    capPlan = $('.hero__cap--plan'), capRoom = $('.hero__cap--room');

  const renderHero = (p) => {
    progress = p;
    const m = ease(span(p, 0.08, 0.6));
    const inPhoto = span(p, 0.5, 0.74);
    draw(m);
    photo.style.opacity = inPhoto;
    svg.style.opacity = 1 - span(p, 0.7, 0.86);
    labels.style.opacity = 1 - span(p, 0.08, 0.2);
    svg.style.setProperty('--solid', 1 - span(p, 0.42, 0.62));
    svg.classList.toggle('is-plan', p < 0.08);
    capPlan.style.opacity = 1 - span(p, 0.12, 0.24);
    capRoom.style.opacity = span(p, 0.76, 0.88);
    if (wide.matches) {
      const out = span(p, 0.1, 0.32);
      copy.style.opacity = 1 - out;
      copy.style.transform = `translateY(${-40 * out}px)`;
      copy.style.visibility = out >= 1 ? 'hidden' : '';
      scrim.style.opacity = 0;
    }
  };
  const clearHero = () => [photo, scrim, copy, capPlan, capRoom, svg, labels].forEach((n) => n.removeAttribute('style'));

  if (motion) {
    root.classList.add('motion');
    const mm = gsap.matchMedia();
    mm.add('(min-width: 900px)', () => {
      root.classList.add('wide');
      const st = ScrollTrigger.create({ trigger: hero, start: 'top top+=76', end: 'bottom bottom', scrub: true, onUpdate: (s) => renderHero(s.progress), onRefresh: (s) => renderHero(s.progress) });
      renderHero(st.progress);
      return () => { root.classList.remove('wide'); clearHero(); };
    });
    /* Narrow screens: no pin, the plan builds once by itself */
    mm.add('(max-width: 899px)', () => {
      const state = { p: 0 };
      renderHero(0);
      const tween = gsap.to(state, { p: 1, duration: 4.2, delay: 1.1, ease: 'none', paused: true, onUpdate: () => renderHero(state.p) });
      const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { tween.play(); io.disconnect(); } }, { threshold: 0.3 });
      io.observe(stage);
      return () => { io.disconnect(); clearHero(); };
    });
  }

  }

  if ($('.walk')) {
  /* ---------- Walkthrough ---------- */
  const zones = {
    desk:  { go: 'See how the desk is built', at: [24, 66], s: 1.9, size: '48 by 24 in', text: 'Folds down from the cabinet wall for work and folds flat after. Cables and a printer live behind it.' },
    bed:   { go: 'See how the wall bed opens', at: [38, 52], s: 1.55, size: 'Queen, 60 by 80 in', text: 'Stands upright behind two lacquer doors by day. Lowers without moving the sofa or the table.' },
    table: { go: 'See how the table pulls out', at: [66, 63], s: 1.9, size: '36 in round', text: 'Sits under the window for two every day, and pulls out for four when friends come over.' },
    sofa:  { go: 'See how the sofa side is planned', at: [80, 80], s: 1.75, size: '72 in long', text: 'Runs along the long wall facing the library, leaving a clear walk to the window.' },
  };
  const frameImg = $('.walk__frame > img'), zoneBtns = $$('.zone');
  let zoneIndex = 0, auto = motion, zoneTimer, walkVisible = false;
  const showZone = (key) => {
    const z = zones[key];
    const limit = (z.s - 1) * 50;
    const shift = (v) => Math.max(-limit, Math.min(limit, -z.s * (v - 50)));
    frameImg.style.transform = `translate(${shift(z.at[0])}%, ${shift(z.at[1])}%) scale(${z.s})`;
    $('.walk__size').textContent = z.size;
    $('.walk__text').textContent = z.text;
    $('.walk__go span').textContent = z.go;
    zoneBtns.forEach((b) => {
      const on = b.dataset.zone === key;
      b.classList.toggle('is-active', on);
      b.classList.remove('is-timing');
      b.setAttribute('aria-pressed', on);
      if (on && auto && walkVisible) { void b.offsetWidth; b.classList.add('is-timing'); }
    });
    $$('[data-mini]').forEach((n) => n.classList.toggle('is-on', n.dataset.mini === key));
  };
  const cycleZones = () => {
    clearTimeout(zoneTimer);
    showZone(zoneBtns[zoneIndex].dataset.zone);
    if (auto && walkVisible) zoneTimer = setTimeout(() => { zoneIndex = (zoneIndex + 1) % zoneBtns.length; cycleZones(); }, 4800);
  };
  zoneBtns.forEach((b, i) => b.addEventListener('click', () => { auto = false; zoneIndex = i; $('.walk__detail').setAttribute('aria-live', 'polite'); cycleZones(); }));
  $$('[data-mini]').forEach((n) => n.addEventListener('click', () => zoneBtns.find((b) => b.dataset.zone === n.dataset.mini).click()));
  cycleZones();
  watch($('.walk__view'), (v) => { walkVisible = v; cycleZones(); });
  /* Keyboard visitors choose for themselves: focusing the list ends the automatic round */
  $('.zones').addEventListener('focusin', (e) => { if (auto && e.target.matches(':focus-visible')) { auto = false; zoneIndex = zoneBtns.indexOf(e.target); cycleZones(); } });

  }

  if ($('.day')) {
  /* ---------- Morning to night ---------- */
  const day = $('.day'), timeBtns = $$('.times button'), night = $('.day__img--night'), dayImg = $('.day__img--day');
  const notes = [
    'Desk down, bed away. The window side stays clear for daylight.',
    'Desk closed, table set. The sofa and chairs seat four for dinner.',
    'Bed down, reading lights on. Nothing else has to move.',
  ];
  let dayState = -1;
  const setDay = (i) => {
    if (i === dayState) return;
    dayState = i;
    day.dataset.state = i;
    timeBtns.forEach((b, n) => b.setAttribute('aria-pressed', n === i));
    $('.day__note').textContent = notes[i];
  };
  setDay(0);
  let daySt = null, dayTimer, dayAuto = motion;
  const renderDay = (p) => {
    const dusk = span(p, 0.22, 0.46), lower = ease(span(p, 0.56, 0.82));
    dayImg.style.filter = `brightness(${1 - 0.32 * dusk - 0.23 * lower}) sepia(${0.35 * dusk})`;
    night.style.clipPath = `inset(0 0 ${100 - lower * 100}% 0)`;
    setDay(p < 0.34 ? 0 : p < 0.68 ? 1 : 2);
  };
  if (motion) {
    const mm = gsap.matchMedia();
    mm.add('(min-width: 900px)', () => {
      daySt = ScrollTrigger.create({ trigger: day, start: 'top top+=76', end: 'bottom bottom', onUpdate: (s) => renderDay(s.progress), onRefresh: (s) => renderDay(s.progress) });
      renderDay(daySt.progress);
      return () => { daySt = null; night.removeAttribute('style'); dayImg.removeAttribute('style'); };
    });
    mm.add('(max-width: 899px)', () => {
      watch($('.day__stage'), (v) => {
        clearInterval(dayTimer);
        if (v && dayAuto && !daySt) dayTimer = setInterval(() => setDay((dayState + 1) % 3), 3200);
      });
      return () => clearInterval(dayTimer);
    });
  }
  const scrollToY = (y) => (lenis ? lenis.scrollTo(y) : scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' }));
  timeBtns.forEach((b, i) => b.addEventListener('click', () => {
    $('.day__note').setAttribute('aria-live', 'polite');
    if (daySt) return scrollToY(daySt.start + (daySt.end - daySt.start) * [0.05, 0.5, 0.92][i]);
    dayAuto = false; clearInterval(dayTimer); setDay(i);
  }));

  }

  if ($('.gallery')) {
  /* ---------- Projects: filter by size ---------- */
  const homes = $$('.home'), filters = $$('[data-filter]');
  const showHomes = (band) => {
    let n = 0;
    homes.forEach((home) => {
      home.hidden = band !== 'all' && home.dataset.band !== band;
      /* Rows alternate: wide then narrow, narrow then wide */
      if (!home.hidden) { home.classList.toggle('is-wide', n % 4 === 0 || n % 4 === 3); n += 1; }
    });
    filters.forEach((b) => b.setAttribute('aria-pressed', b.dataset.filter === band));
    $('.filter__count').textContent = `${n} ${n === 1 ? 'project' : 'projects'} shown`;
  };
  showHomes('all');
  filters.forEach((b) => b.addEventListener('click', () => {
    showHomes(b.dataset.filter);
    if (motion) gsap.fromTo(homes.filter((h) => !h.hidden), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out', stagger: 0.05, clearProps: 'all', overwrite: true });
    if (hasGsap) ScrollTrigger.refresh();
  }));
  }

  /* ---------- Links that open the form about one kind of home ---------- */
  if ($('#form')) {
    const askAbout = (text, type) => {
      const from = $('.from');
      from.textContent = text;
      from.hidden = false;
      if (type) { $('#type').value = type; $('#type').removeAttribute('aria-invalid'); $('#type-err').textContent = ''; }
      $('.done').hidden = true; $('#form').hidden = false;
    };
    const names = { studio: 'a studio', apartment: 'an apartment', penthouse: 'a penthouse', townhouse: 'a townhouse', villa: 'a villa or house' };
    $$('[data-type]:not([data-size])').forEach((a) => a.addEventListener('click', () => askAbout(`Asking about ${names[a.dataset.type]}. Tell us its size below.`, a.dataset.type)));
    $$('[data-size]').forEach((a) => a.addEventListener('click', () => {
      $('#size').value = a.dataset.size;
      $('#size').removeAttribute('aria-invalid'); $('#size-err').textContent = '';
      askAbout(`Asking about a home like ${a.dataset.home}. We filled in its size; change it to yours.`, a.dataset.type);
    }));
  }

  if ($('.compare')) {
  /* ---------- Delivered work: before and after, and what was handed over ---------- */
  const compare = $('.compare'), range = $('.compare__range');
  let sweep = null;
  const setCut = (v) => {
    compare.style.setProperty('--cut', v + '%');
    range.value = v;
    const n = Math.round(v);
    range.setAttribute('aria-valuetext', `${n}% before, ${100 - n}% after`);
  };
  range.addEventListener('input', () => { if (sweep) sweep.kill(); setCut(+range.value); });
  range.addEventListener('pointerdown', () => sweep && sweep.kill());
  /* One short pass the first time it is seen, to show the photo can be dragged */
  if (motion) {
    const s = { v: 88 };
    setCut(s.v);
    sweep = gsap.to(s, { v: 50, duration: 1.6, ease: 'power3.inOut', paused: true, onUpdate: () => setCut(s.v) });
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { sweep.play(); io.disconnect(); } }, { threshold: 0.6 });
    io.observe(compare);
  }
  }

  /* Plans drawn to scale choose the kind of home too (pointer only; the tabs carry it for keyboards) */
  $$('.fp').forEach((g) => g.addEventListener('click', () => $('[data-fp="' + g.dataset.for + '"]').click()));

  /* ---------- Tab lists: services and delivered items ---------- */
  $$('[role="tablist"]').forEach((list) => {
    const tabs = $$('[role="tab"]', list);
    const openTab = (t) => {
      tabs.forEach((o) => { const on = o === t; o.setAttribute('aria-selected', on); o.tabIndex = on ? 0 : -1; $('#' + o.getAttribute('aria-controls')).hidden = !on; });
      if (t.dataset.fp) $$('.fp').forEach((g) => g.classList.toggle('is-on', g.dataset.for === t.dataset.fp));
      if (hasGsap) ScrollTrigger.refresh();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => openTab(t));
      t.addEventListener('keydown', (e) => {
        const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        const n = tabs[(to + tabs.length) % tabs.length];
        openTab(n); n.focus();
      });
    });
  });

  if ($('.mat__lens')) {
  /* ---------- Materials loupe ---------- */
  const lens = $('.mat__lens'), loupe = $('.mat__loupe'), matImg = $('.mat__img');
  let lensX = 0.5, lensY = 0.45;
  const look = () => {
    const w = lens.clientWidth, h = lens.clientHeight, zoom = 2.2, half = loupe.offsetWidth / 2;
    const scale = Math.max(w / matImg.naturalWidth, h / matImg.naturalHeight) || 1;
    const iw = matImg.naturalWidth * scale, ih = matImg.naturalHeight * scale;
    const x = lensX * w, y = lensY * h;
    loupe.style.translate = `${x - half}px ${y - half}px`;
    loupe.style.backgroundImage = `url("${matImg.getAttribute('src')}")`;
    loupe.style.backgroundSize = `${iw * zoom}px ${ih * zoom}px`;
    loupe.style.backgroundPosition = `${half - 2 - (x + (iw - w) / 2) * zoom}px ${half - 2 - (y + (ih - h) / 2) * zoom}px`;
  };
  const point = (e) => {
    const r = lens.getBoundingClientRect();
    lensX = clamp((e.clientX - r.left) / r.width); lensY = clamp((e.clientY - r.top) / r.height);
    lens.classList.add('is-looking'); look();
  };
  lens.addEventListener('pointermove', point);
  lens.addEventListener('pointerdown', point);
  lens.addEventListener('pointerleave', () => lens.classList.remove('is-looking'));
  $$('.mats__btn').forEach((b) => b.addEventListener('click', () => {
    $$('.mats__btn').forEach((o) => o.setAttribute('aria-pressed', o === b));
    matImg.src = b.dataset.img; matImg.alt = b.dataset.alt;
    if (motion) gsap.fromTo(matImg, { scale: 1.06 }, { scale: 1, duration: 0.9, ease: 'expo.out' });
    /* Show the lens once so keyboard and touch visitors see the close view */
    matImg.decode().then(() => { lens.classList.add('is-looking'); look(); }).catch(() => {});
  }));

  }

  if ($('.proc')) {
  /* ---------- Process steps advance by themselves until one is chosen ---------- */
  const steps = $$('.step');
  const results = [
    'After the measure visit you have a measured plan with every wall, pipe and outlet on it.',
    'After the drawings you have one chosen layout, drawn in full and ready for a joinery quote.',
    'During the shop build you approve the lacquer and oak finishes before spraying starts.',
    'After the install you have the finished room, with every door and drawer checked with you.',
  ];
  let stepIndex = 0, stepTimer, stepAuto = !reduce, stepsVisible = false;
  const showStep = (timing) => {
    steps.forEach((s, i) => {
      s.classList.toggle('is-on', i === stepIndex);
      s.classList.toggle('is-past', i < stepIndex);
      s.classList.remove('is-timing');
      $('.step__btn', s).setAttribute('aria-pressed', i === stepIndex);
      if (timing && i === stepIndex) { void s.offsetWidth; s.classList.add('is-timing'); }
    });
    $('.proc__out').textContent = results[stepIndex];
  };
  const runSteps = () => {
    clearInterval(stepTimer);
    showStep(stepAuto && stepsVisible);
    if (stepAuto && stepsVisible) stepTimer = setInterval(() => { stepIndex = (stepIndex + 1) % steps.length; showStep(true); }, 3200);
  };
  const chooseStep = (i) => { stepAuto = false; stepIndex = i; runSteps(); };
  steps.forEach((s, i) => {
    const b = $('.step__btn', s);
    b.addEventListener('click', () => { $('.proc__out').setAttribute('aria-live', 'polite'); chooseStep(i); });
    b.addEventListener('focus', () => { if (stepAuto && b.matches(':focus-visible')) chooseStep(i); });
  });
  runSteps();
  watch($('.steps'), (v) => { stepsVisible = v; if (stepAuto) runSteps(); }, 0.3);

  }

  if ($('#form')) {
  /* ---------- Consultation form ---------- */
  const form = $('#form'), done = $('.done'), submit = $('button[type="submit"]', form);
  const today = new Date();
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  $('#date').min = iso(today);
  const rules = {
    name: (v) => (v ? '' : 'Enter your name.'),
    email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Enter an email like name@mail.com.'),
    type: (v) => (v ? '' : 'Choose the kind of home.'),
    size: (v) => (/^\d{2,5}$/.test(v.replace(/[,\s]/g, '')) ? '' : 'Enter the size as a number, like 540.'),
    date: (v) => (!v ? 'Choose a day.' : v < iso(today) ? 'Choose today or a later day.' : ''),
    time: (v) => (v ? '' : 'Choose a time.'),
  };
  function setError(input, msg) {
    const out = $('#' + input.id + '-err');
    out.textContent = msg;
    input.setAttribute('aria-invalid', !!msg);
    if (msg) input.setAttribute('aria-describedby', out.id); else input.removeAttribute('aria-describedby');
  }
  function clearError(input) { setError(input, ''); }
  Object.keys(rules).forEach((id) => {
    const input = $('#' + id);
    input.addEventListener('input', () => { if (input.getAttribute('aria-invalid') === 'true' && !rules[id](input.value.trim())) clearError(input); });
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const bad = Object.keys(rules).filter((id) => { const i = $('#' + id), m = rules[id](i.value.trim()); setError(i, m); return m; });
    $('.formerr').textContent = bad.length ? `${bad.length} ${bad.length === 1 ? 'field needs' : 'fields need'} attention.` : '';
    if (bad.length) return $('#' + bad[0]).focus();
    if (!navigator.onLine) { $('.formerr').textContent = 'You are offline, so the request was not sent. Reconnect and send again, or call us.'; return; }
    submit.disabled = true; submit.textContent = 'Sending request';
    setTimeout(() => {
      const [y, m, d] = $('#date').value.split('-').map(Number);
      const [h, min] = $('#time').value.split(':').map(Number);
      const when = new Date(y, m - 1, d, h, min);
      const dayText = when.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
      const timeText = when.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      $('.done__when').textContent = `You asked for ${dayText} at ${timeText}, about a ${$('#size').value.trim()} sq ft ${$('#type').selectedOptions[0].textContent.toLowerCase()}. The confirmation goes to ${$('#email').value.trim()}.`;
      submit.disabled = false; submit.textContent = 'Send request';
      form.hidden = true; done.hidden = false; done.focus({ preventScroll: true });
      done.scrollIntoView({ block: 'nearest' });
      if (hasGsap) ScrollTrigger.refresh();
    }, 1200);
  });
  $('.done__again').addEventListener('click', () => { done.hidden = true; form.hidden = false; $('#date').focus(); });

  }

  /* Arriving from a project page: carry its size into the form */
  const query = new URLSearchParams(location.search);
  if ($('#form') && query.get('size')) {
    $('#size').value = query.get('size').replace(/\D/g, '').slice(0, 5);
    const kind = query.get('type');
    if (kind && $(`#type option[value="${kind.replace(/[^a-z]/g, '')}"]`)) $('#type').value = kind.replace(/[^a-z]/g, '');
    const from = $('.from');
    from.textContent = `Asking about a home like ${(query.get('home') || 'this one').slice(0, 40)}. We filled in its size; change it to yours.`;
    from.hidden = false;
  }

  /* ---------- Smooth scroll and heading reveals ---------- */
  var lenis = null;
  if (motion && window.Lenis && matchMedia('(pointer: fine)').matches) {
    lenis = new Lenis({ lerp: 0.12, anchors: { offset: -76 } });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  if (motion) {
    document.fonts.ready.then(() => {
      $$('[data-reveal-words]').forEach((h) => {
        const text = h.textContent.trim();
        h.setAttribute('aria-label', text);
        h.innerHTML = text.split(' ').map((w) => `<span class="word-mask" aria-hidden="true"><span class="word">${w}</span></span>`).join(' ');
        gsap.from($$('.word', h), { yPercent: 115, duration: 0.85, ease: 'power3.out', stagger: 0.04, scrollTrigger: { trigger: h, start: 'top 88%', once: true } });
      });
      ScrollTrigger.refresh();
    });
  }
  addEventListener('load', () => hasGsap && ScrollTrigger.refresh());
})();
