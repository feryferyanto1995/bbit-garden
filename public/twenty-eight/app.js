/* 28 · site behaviour: the hero, the envelopes, the print viewer. */
(() => {
  const D = window.PRINTS;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const byKey = Object.fromEntries(D.prints.map(p => [p.k, p]));
  const ofRoll = id => D.prints.filter(p => p.roll === id);
  // Full-bleed sections need the viewport width without the scrollbar.
  const setVw = () => document.documentElement.style.setProperty('--vw', document.documentElement.clientWidth + 'px');
  setVw(); addEventListener('resize', setVw);

  /* ---------- Print viewer ---------- */
  const lb = $('#lightbox');
  const lbImg = $('.lb-img', lb);
  let list = [], at = 0, opener = null;

  function show(i) {
    at = (i + list.length) % list.length;
    const p = byKey[list[at]];
    lbImg.src = `img/p/${p.k}.jpg`;
    lbImg.width = p.w; lbImg.height = p.h;
    lbImg.alt = p.alt;
    $('.lb-title', lb).textContent = D.rolls[p.roll].sleeve;
    $('.lb-meta', lb).textContent = `Frame ${p.no}. ${p.alt}`;
    $('.lb-count', lb).textContent = `${at + 1} / ${list.length}`;
    const nb = byKey[list[(at + 1) % list.length]];
    new Image().src = `img/p/${nb.k}.jpg`;
  }
  function open(keys, key, from) {
    list = keys; opener = from || null;
    show(Math.max(0, keys.indexOf(key)));
    lb.showModal();
  }
  lb.addEventListener('close', () => { opener && opener.focus(); });
  lb.addEventListener('click', e => {
    const go = e.target.closest('[data-go]');
    if (go) return show(at + Number(go.dataset.go));
    if (e.target.closest('[data-close]') || e.target === lb || e.target.classList.contains('lb-stage')) lb.close();
  });
  lb.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') show(at + 1);
    if (e.key === 'ArrowLeft') show(at - 1);
  });
  let sx = null;
  lb.addEventListener('pointerdown', e => { sx = e.clientX; });
  lb.addEventListener('pointerup', e => {
    if (sx === null) return;
    const dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1));
  });

  document.addEventListener('click', e => {
    const b = e.target.closest('.print[data-key], .cs-btn[data-key], .hero-cap[data-key]');
    if (!b) return;
    const panel = b.closest('.table-panel');
    const keys = panel ? $$('.print', panel).map(x => x.dataset.key) : D.prints.map(p => p.k);
    open(keys, b.dataset.key, b);
  });

  /* ---------- Hero: full-bleed prints, landscape on wide screens, portrait on tall ones ---------- */
  const hero = $('.hero');
  if (hero) {
    const himg = $$('.hero-img', hero);
    const cap = $('.hero-cap', hero);
    const WIDE = ['fun-20', 'fun-08', 'mono-05', 'snap-15', 'fun-16', 'snap-07'];
    const TALL = ['fun-17', 'snap-03', 'fun-22', 'mono-07', 'snap-10', 'fun-12'];
    let pool = [], hi = 0, front = 0, timer = null, seen = true, rt = null;
    const pickPool = () => (innerWidth > innerHeight * 1.05 ? WIDE : TALL).filter(k => byKey[k]);
    function label(k) {
      const p = byKey[k], film = D.rolls[p.roll].sleeve;
      cap.dataset.key = k;
      $('.hero-film', cap).textContent = film;
      $('.hero-no', cap).textContent = `Frame ${p.no}`;
      cap.setAttribute('aria-label', `Open print: ${p.alt}, ${film}`);
    }
    function heroShow(k, now) {
      if (now) { himg[front].src = `img/p/${k}.jpg`; label(k); return; }
      const back = himg[1 - front];
      back.src = `img/p/${k}.jpg`;
      const flip = () => {
        back.classList.add('is-up'); himg[front].classList.remove('is-up');
        front = 1 - front; label(k);
      };
      back.complete && back.naturalWidth ? flip() : back.addEventListener('load', flip, { once: true });
    }
    function heroStart() {
      clearInterval(timer);
      if (reduce || !seen || document.hidden || pool.length < 2) return;
      timer = setInterval(() => { hi = (hi + 1) % pool.length; heroShow(pool[hi]); }, 6500);
    }
    function heroPool() {
      const next = pickPool();
      if (next.join() === pool.join()) return;
      pool = next; hi = 0; heroShow(pool[0], true); heroStart();
    }
    heroPool();
    addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(heroPool, 250); });
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; seen ? heroStart() : clearInterval(timer); }).observe(hero);
    document.addEventListener('visibilitychange', () => { document.hidden ? clearInterval(timer) : heroStart(); });
  }

  /* ---------- Envelopes ---------- */
  const tabs = $$('.env');
  const panels = $$('.table-panel');
  function pick(rid, focus) {
    tabs.forEach(t => {
      const on = t.dataset.roll === rid;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    panels.forEach(p => {
      const on = p.dataset.roll === rid;
      p.hidden = !on;
      if (on && !reduce) {
        p.classList.remove('is-dealt');
        $$('li', p).forEach((li, i) => li.style.setProperty('--i', Math.min(i, 14)));
        void p.offsetWidth;
        p.classList.add('is-dealt');
      }
    });
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(t.dataset.roll));
    t.addEventListener('keydown', e => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); pick(tabs[(i + d + tabs.length) % tabs.length].dataset.roll, true); }
    });
  });
  pick(tabs[0].dataset.roll);
  // Deal the first envelope once it scrolls into view.
  if (!reduce) {
    panels.forEach(p => p.classList.remove('is-dealt'));
    const io = new IntersectionObserver(es => {
      if (es.some(e => e.isIntersecting)) { io.disconnect(); pick($('.env[aria-selected="true"]').dataset.roll); }
    }, { threshold: 0.15 });
    io.observe($('.envs'));
  }
  /* ---------- How it works: a short loop of the app's flow ---------- */
  const stage = $('.how-stage');
  if (stage) {
    const count = $('.how-count', stage), timer = $('.how-timer', stage), flash = $('.how-flash', stage);
    const frames = $$('.how-roll li', stage), steps = $$('.how-step'), pauseBtn = $('.how-pause');
    // Step boundaries in ms: pick, shoot, develop. The loop restarts at END.
    const STEP = [0, 3400, 9400], END = 16500, SHOT0 = 3900, SHOT = 170, LAB = 10000, DEV = 12000;
    let t = 0, last = 0, raf = 0, visible = false, paused = reduce;

    function render(now) {
      const shots = Math.max(0, Math.min(28, Math.floor((now - SHOT0) / SHOT) + 1));
      const scene = now < STEP[1] ? 'pick' : now < STEP[2] ? 'shoot' : 'develop';
      stage.dataset.scene = scene;
      stage.classList.toggle('is-in', now >= 150);
      stage.classList.toggle('is-picked', now >= 1700);
      stage.classList.toggle('is-dev', now >= DEV);
      stage.classList.toggle('is-done', now >= DEV + 2600);
      const left = scene === 'pick' ? 28 : 28 - (now < SHOT0 ? 0 : shots);
      if (count.textContent !== String(left)) {
        count.textContent = left;
        if (!reduce && scene === 'shoot') {
          count.classList.remove('is-tick');
          void count.offsetWidth; count.classList.add('is-tick');
          // Flash on every seventh frame only: under three flashes a second.
          if (shots % 7 === 1) { flash.classList.remove('is-on'); void flash.offsetWidth; flash.classList.add('is-on'); }
        }
      }
      frames.forEach((f, i) => {
        f.classList.toggle('is-shot', scene !== 'pick' && i < (now < SHOT0 ? 0 : shots));
        f.classList.toggle('is-pop', scene === 'shoot' && i === shots - 1 && now - SHOT0 - (shots - 1) * SHOT < SHOT);
      });
      // Lab timer: fifteen minutes, shown fast.
      const lab = Math.max(0, Math.min(1, (now - LAB) / (DEV - LAB)));
      const sec = Math.round(900 * (1 - lab));
      timer.textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
      steps.forEach((b, i) => {
        const a = STEP[i], z = STEP[i + 1] || END;
        b.setAttribute('aria-pressed', now >= a && now < z);
        b.querySelector('.how-bar i').style.setProperty('--p', Math.max(0, Math.min(1, (now - a) / (z - a))));
      });
    }
    function loop(ts) {
      if (last) t += ts - last;
      last = ts;
      if (t >= END) { t = 0; stage.classList.remove('is-in', 'is-picked', 'is-dev', 'is-done'); }
      render(t);
      raf = requestAnimationFrame(loop);
    }
    function run() { if (!raf && visible && !paused && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } }
    function stop() { cancelAnimationFrame(raf); raf = 0; }
    function jump(i) {
      // Jump to a step. Paused or reduced motion: show that step's finished state.
      t = paused ? (i === 0 ? 2600 : i === 1 ? STEP[2] - 1 : END - 1) : STEP[i];
      if (i === 2 && paused) stage.classList.add('is-dev');
      render(t);
    }
    steps.forEach((b, i) => b.addEventListener('click', () => jump(i)));
    function setPaused(p) {
      paused = p;
      pauseBtn.textContent = p ? 'Play' : 'Pause';
      pauseBtn.setAttribute('aria-pressed', p);
      p ? stop() : run();
    }
    pauseBtn.addEventListener('click', () => setPaused(!paused));
    new IntersectionObserver(es => { visible = es[0].isIntersecting; visible ? run() : stop(); }, { threshold: 0.25 }).observe(stage);
    document.addEventListener('visibilitychange', () => { document.hidden ? stop() : run(); });
    if (reduce) { setPaused(true); jump(0); } else render(0);
  }
})();
