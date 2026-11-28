/* Висол, демо. Движение без библиотек (design.md, раздел 8), стили в animations.css.
   Огонь и искры, дым, бегущая строка, счётчик 17, появление блоков, бирки, черта вкладок,
   свеча в десертах, бургер по слоям. Всё через transform и opacity.
   Постоянное движение стоит вне экрана и в скрытой вкладке. «Меньше движения»: всё статично,
   бургер собран, кнопки паузы работают как «включить». Отключить: убрать animations.js из index.html. */
(function () {
  'use strict';

  var root = document.documentElement;
  var mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var mqDesk = window.matchMedia('(min-width: 1024px)');
  var mqMouse = window.matchMedia('(hover: hover) and (pointer: fine)');
  var hasIO = 'IntersectionObserver' in window;
  var reduce = mqReduce.matches;
  var observers = [];
  var raf = window.requestAnimationFrame.bind(window);

  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function store(k, v) {
    try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { /* приватный режим */ }
    return null;
  }
  // следить за видимостью элементов; cb(вошёл ли, элемент)
  function watch(els, cb, opts) {
    if (!hasIO) { els.forEach(function (el) { cb(true, el); }); return; }
    var io = new IntersectionObserver(function (list) {
      list.forEach(function (e) { cb(e.isIntersecting, e.target, io); });
    }, opts);
    els.forEach(function (el) { io.observe(el); });
    observers.push(io);
  }

  /* ================= Искры: 2D canvas ================= */
  // одна заготовка светящейся точки, дальше только drawImage (быстро на телефоне)
  var dot = document.createElement('canvas');
  dot.width = dot.height = 32;
  (function () {
    var g = dot.getContext('2d');
    var gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,230,180,1)');
    gr.addColorStop(0.2, 'rgba(255,182,72,.9)');
    gr.addColorStop(0.5, 'rgba(255,122,26,.25)');
    gr.addColorStop(1, 'rgba(255,122,26,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 32, 32);
  })();

  function Sparks(canvas, count) {
    var ctx = canvas.getContext('2d');
    var parts = [], w = 0, h = 0, on = false, id = 0, last = 0;
    var self = { power: 1 };
    var phone = !mqDesk.matches;

    function spawn(p, fresh) {
      p.x = w / 2 + (Math.random() + Math.random() - 1) * w * 0.42;
      p.y = h * (0.9 + Math.random() * 0.12);
      p.vy = -(h * 0.18 + Math.random() * h * 0.32);   // px в секунду
      p.vx = (Math.random() - 0.5) * 18;
      p.amp = 4 + Math.random() * 14;                  // покачивание
      p.f = 1.5 + Math.random() * 2;
      p.ph = Math.random() * 6.28;
      p.s = 1 + Math.random() * 2;                      // размер точки 1-3 px
      p.life = 1.5 + Math.random() * 1.5;               // гаснет за 1,5-3 с
      p.age = fresh ? Math.random() * p.life : 0;
      return p;
    }
    function resize() {
      phone = !mqDesk.matches;
      var dpr = Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!parts.length) for (var i = 0; i < count(); i++) parts.push(spawn({}, true));
      else parts.length = Math.min(parts.length, count());
      while (parts.length < count()) parts.push(spawn({}, true));
    }
    function frame(t) {
      id = raf(frame);
      // на телефоне не чаще 30 кадров в секунду
      if (phone && t - last < 32) return;
      var dt = Math.min((t - last) / 1000, 0.05);
      last = t;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.age += dt;
        if (p.age >= p.life) spawn(p, false);
        p.y += p.vy * dt; p.x += p.vx * dt;
        var a = Math.sin(Math.PI * p.age / p.life) * self.power;
        if (a <= 0.01) continue;
        var d = p.s * 6;
        ctx.globalAlpha = a;
        ctx.drawImage(dot, p.x + Math.sin(p.age * p.f + p.ph) * p.amp - d / 2, p.y - d / 2, d, d);
      }
      ctx.globalAlpha = 1;
    }
    self.start = function () { if (on) return; on = true; last = performance.now(); id = raf(frame); };
    self.stop = function (clear) { on = false; cancelAnimationFrame(id); if (clear) ctx.clearRect(0, 0, w, h); };
    self.resize = resize;
    resize();
    if ('ResizeObserver' in window) {
      var ro = new ResizeObserver(function () { resize(); });
      ro.observe(canvas); observers.push(ro);
    }
    return self;
  }

  /* ================= Огонь: сцены первого экрана и Josper ================= */
  var fireBtn = document.querySelector('.fire-toggle');
  var fireOff = reduce || store('visol-fire') === 'off';
  var scenes = $$('.scene[data-fire]').map(function (el) {
    var hero = el.getAttribute('data-fire') === 'hero';
    var canvas = el.querySelector('canvas.sparks');
    var s = {
      el: el, hero: hero, seen: false,
      sparks: canvas && canvas.getContext ? Sparks(canvas, function () { return hero ? (mqDesk.matches ? 80 : 30) : 20; }) : null
    };
    el.classList.add('is-live');
    return s;
  });
  function syncFire() {
    scenes.forEach(function (s) {
      var run = s.seen && !fireOff && !document.hidden;
      s.el.classList.toggle('is-run', run);
      if (!s.sparks) return;
      if (run) s.sparks.start(); else s.sparks.stop(fireOff && reduce);
    });
    if (fireBtn) fireBtn.setAttribute('aria-pressed', fireOff ? 'true' : 'false');
  }
  watch(scenes.map(function (s) { return s.el; }), function (inView, el) {
    scenes.forEach(function (s) { if (s.el === el) s.seen = inView; });
    syncFire();
  });
  if (fireBtn) {
    fireBtn.hidden = false;
    fireBtn.addEventListener('click', function () {
      fireOff = !fireOff;
      store('visol-fire', fireOff ? 'off' : 'on');
      root.classList.toggle('optin-fire', !fireOff && reduce);
      syncFire();
    });
  }

  // мышь слегка смещает жар (до 8 px), только компьютер с мышью
  var heroScene = document.querySelector('.scene--hero');
  if (heroScene) {
    var heroFire = heroScene.querySelector('.fire'), mx = 0, pending = false;
    heroScene.addEventListener('pointermove', function (e) {
      if (!mqMouse.matches || reduce || !mqDesk.matches) return;
      var r = heroScene.getBoundingClientRect();
      mx = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1) * 8;
      if (pending) return;
      pending = true;
      raf(function () { pending = false; heroFire.style.transform = 'translate3d(' + mx.toFixed(1) + 'px,0,0)'; });
    });
    heroScene.addEventListener('pointerleave', function () { heroFire.style.transform = ''; });
  }

  /* ================= Бегущая строка ================= */
  var marquee = document.querySelector('.marquee');
  var mBtn = marquee && marquee.querySelector('.marquee__pause');
  var mOff = reduce, mSeen = false;
  function syncMarquee() {
    if (!marquee) return;
    // при «меньше движения» и паузе строка стоит в две строки, как без JS
    marquee.classList.toggle('is-running', !(reduce && mOff));
    marquee.classList.toggle('is-run', mSeen && !mOff && !document.hidden);
    if (mBtn) mBtn.setAttribute('aria-pressed', mOff ? 'true' : 'false');
  }
  if (marquee) {
    if (mBtn) {
      mBtn.hidden = false;
      mBtn.addEventListener('click', function () {
        mOff = !mOff;
        root.classList.toggle('optin-marquee', !mOff && reduce);
        syncMarquee();
      });
    }
    watch([marquee], function (inView) { mSeen = inView; syncMarquee(); });
  }

  /* ================= Свеча в десертах ================= */
  var desserts = document.querySelector('.desserts'), dSeen = false;
  function syncCandle() {
    if (!desserts) return;
    desserts.classList.toggle('is-live', !reduce);
    desserts.classList.toggle('is-run', dSeen && !reduce && !document.hidden);
  }
  if (desserts) watch([desserts], function (inView) { dSeen = inView; syncCandle(); });

  /* ================= Появление блоков при прокрутке ================= */
  function revealEl(el, delay) {
    el.style.setProperty('--rd', (delay || 0) + 'ms');
    el.classList.add('is-in');
    var tag = el.querySelector('.tag');
    if (tag) setTimeout(function () { swing(tag); }, (delay || 0) + 250);
    // после появления снять служебные классы, чтобы не мешать наведению
    setTimeout(function () {
      el.classList.remove('rv-card', 'rv-fade', 'is-in');
      el.style.removeProperty('--rd');
    }, (delay || 0) + 700);
  }
  function swing(tag) {
    if (reduce) return;
    tag.classList.remove('is-swing');
    void tag.offsetWidth; // перезапуск анимации
    tag.classList.add('is-swing');
  }
  $$('.tag').forEach(function (t) { t.addEventListener('animationend', function () { t.classList.remove('is-swing'); }); });

  if (!reduce && hasIO) {
    var opts = { threshold: 0.15 };
    // заголовки H2: текст в обёртку-маску, сам текст не меняется
    var titles = $$('.reveal-title');
    titles.forEach(function (h) {
      var mask = document.createElement('span'), inner = document.createElement('span');
      mask.className = 'rt'; inner.className = 'rt__in';
      while (h.firstChild) inner.appendChild(h.firstChild);
      mask.appendChild(inner); h.appendChild(mask);
      h.classList.add('rv-title');
    });
    watch(titles, function (inView, el, io) { if (inView) { el.classList.add('is-in'); io.unobserve(el); } }, opts);

    // карточки: волнами не больше 4, шаг 60 мс
    var cards = $$('.burgers__list > .card, .desserts__list > .dessert');
    cards.forEach(function (c) { c.classList.add('rv-card'); });
    var batch = [], batchT = 0;
    function flush() {
      batch.sort(function (a, b) { return cards.indexOf(a) - cards.indexOf(b); });
      batch.forEach(function (c, i) { revealEl(c, (i % 4) * 60); });
      batch = []; batchT = 0;
    }
    function queue(c) { if (batch.indexOf(c) < 0) batch.push(c); if (!batchT) batchT = setTimeout(flush, 16); }
    var carousel = document.querySelector('.carousel');
    watch(cards, function (inView, el, io) {
      if (!inView) return;
      io.unobserve(el);
      queue(el);
      // на телефоне карусель: показать сразу и соседние карточки за краем экрана
      if (carousel && !mqDesk.matches && carousel.contains(el)) {
        cards.forEach(function (c) { if (carousel.contains(c) && c.classList.contains('rv-card') && !c.classList.contains('is-in')) { io.unobserve(c); queue(c); } });
      }
    }, opts);

    // отзыв целиком
    var quote = document.querySelector('.review__fig');
    if (quote) {
      quote.classList.add('rv-fade');
      watch([quote], function (inView, el, io) { if (inView) { io.unobserve(el); revealEl(el, 0); } }, opts);
    }
  }

  // карусель на телефоне: при листании бирки снова чуть качаются
  var car = document.querySelector('.carousel');
  if (car) {
    var idle = true, idleT = 0;
    car.addEventListener('scroll', function () {
      if (idle && !mqDesk.matches) {
        var box = car.getBoundingClientRect();
        $$('.tag', car).forEach(function (t) {
          var r = t.getBoundingClientRect();
          if (r.right > box.left && r.left < box.right) swing(t);
        });
      }
      idle = false;
      clearTimeout(idleT);
      idleT = setTimeout(function () { idle = true; }, 400);
    }, { passive: true });
  }

  /* ================= Счётчик 17 ================= */
  var counter = document.querySelector('.counter[data-counter]');
  if (counter && !reduce && hasIO) {
    var num = counter.querySelector('.counter__num');
    var target = parseInt(counter.getAttribute('data-counter'), 10) || 0;
    // настоящее число остаётся в разметке для чтения с экрана, видна копия
    var copy = num.cloneNode(false);
    copy.setAttribute('aria-hidden', 'true');
    copy.style.minWidth = String(target).length + 'ch';
    copy.textContent = '0';
    num.classList.add('sr-only');
    num.parentNode.insertBefore(copy, num);
    watch([counter], function (inView, el, io) {
      if (!inView) return;
      io.unobserve(el);
      var t0 = performance.now();
      (function step(t) {
        var k = clamp((t - t0) / 900, 0, 1);
        copy.textContent = Math.round(target * (1 - Math.pow(1 - k, 3)));
        if (k < 1) raf(step);
      })(t0);
    }, { threshold: 0.6 });
  }

  /* ================= Черта активной вкладки переезжает ================= */
  var tablist = document.querySelector('.tabs');
  if (tablist && !tablist.hidden) {
    var bar = document.createElement('span');
    bar.className = 'tabs__bar';
    bar.setAttribute('aria-hidden', 'true');
    tablist.appendChild(bar);
    tablist.classList.add('tabs--bar');
    var placeBar = function () {
      var tab = tablist.querySelector('[aria-selected="true"]');
      if (!tab || !tab.offsetWidth) return;
      var w = tab.offsetWidth - 32; // поля вкладки 16 + 16
      bar.style.transform = 'translate3d(' + (tab.offsetLeft + 16) + 'px,' + (tab.offsetTop + tab.offsetHeight - 3) + 'px,0) scaleX(' + (w / 100) + ')';
    };
    if (reduce) bar.style.transition = 'none';
    placeBar();
    new MutationObserver(placeBar).observe(tablist, { subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
    window.addEventListener('resize', placeBar);
  }

  /* ================= Бургер по слоям (липкая сцена) ================= */
  var stack = document.querySelector('.stack');
  var layers = stack ? $$('.layer', stack) : [];
  var steps = stack ? $$('.stack__steps li', stack) : [];
  var tilt = [-6, 4, -3, 5, -4, 6];          // наклон слоя в воздухе, к посадке 0
  var stackSeen = false, josperSeen = false, ticking = false, headH = -1;
  var josper = document.querySelector('.josper');
  var josperFire = josper && josper.querySelector('.fire--soft');

  function assembled() {
    layers.forEach(function (l) { l.style.transform = ''; l.style.opacity = ''; });
    steps.forEach(function (s) { s.classList.add('is-done'); s.classList.remove('is-on'); });
  }
  function drawStack() {
    var pin = stack.firstElementChild;
    var r = stack.getBoundingClientRect();
    var vh = window.innerHeight;
    if (headH < 0) headH = parseFloat(getComputedStyle(pin).top) || 0;
    var head = headH;
    var lead = vh * 0.35;                    // начинаем чуть раньше, чем блок прилипнет
    var p = clamp((head - r.top + lead) / (r.height - pin.offsetHeight + lead), 0, 1);
    var fall = pin.offsetHeight * 0.75;
    var on = -1;
    layers.forEach(function (l, i) {
      var t = clamp((p - (0.03 + i * 0.12)) / 0.17, 0, 1);
      var e = 1 - Math.pow(1 - t, 3);        // мягкая посадка без отскока
      l.style.transform = 'translate3d(0,' + (-(1 - e) * fall).toFixed(1) + 'px,0) rotate(' + ((1 - e) * tilt[i]).toFixed(2) + 'deg)';
      l.style.opacity = clamp(t * 5, 0, 1).toFixed(2);
      // слой считается лёгшим, когда визуально почти на месте
      if (steps[i]) steps[i].classList.toggle('is-done', e > 0.97);
      if (t > 0 && e <= 0.97) on = i;
    });
    steps.forEach(function (s, i) { s.classList.toggle('is-on', i === on); });
  }
  function drawJosper() {
    // жар в блоке Josper растёт с прокруткой, только компьютер
    if (!josperFire) return;
    if (!mqDesk.matches || reduce) { josperFire.style.opacity = ''; return; }
    var r = josper.getBoundingClientRect(), vh = window.innerHeight;
    josperFire.style.opacity = (0.5 + 0.5 * clamp((vh - r.top) / (r.height + vh * 0.2), 0, 1)).toFixed(2);
  }
  function onScroll() {
    if (ticking) return;
    ticking = true;
    raf(function () {
      ticking = false;
      if (stackSeen && stack.classList.contains('is-live')) drawStack();
      if (josperSeen) drawJosper();
    });
  }
  function syncStack() {
    if (!stack) return;
    var live = !reduce && hasIO;
    stack.classList.toggle('is-live', live);
    if (live) drawStack(); else assembled();
  }
  if (stack) watch([stack], function (inView) { stackSeen = inView; if (inView) onScroll(); });
  if (josper) watch([josper], function (inView) { josperSeen = inView; if (inView) onScroll(); });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { headH = -1; onScroll(); });
  syncStack();

  /* ================= Общие переключатели ================= */
  function syncAll() { syncFire(); syncMarquee(); syncCandle(); }
  syncAll();
  document.addEventListener('visibilitychange', syncAll);

  // настройка «меньше движения» поменялась на ходу
  function onReduce(e) {
    reduce = e.matches;
    fireOff = reduce || store('visol-fire') === 'off';
    mOff = reduce;
    root.classList.remove('optin-fire', 'optin-marquee');
    syncStack(); drawJosper(); syncAll();
  }
  if (mqReduce.addEventListener) mqReduce.addEventListener('change', onReduce);
  else if (mqReduce.addListener) mqReduce.addListener(onReduce);

  // уход со страницы: остановить кадры и наблюдателей
  window.addEventListener('pagehide', function (e) {
    if (e.persisted) { scenes.forEach(function (s) { if (s.sparks) s.sparks.stop(false); }); return; }
    scenes.forEach(function (s) { if (s.sparks) s.sparks.stop(true); });
    observers.forEach(function (o) { o.disconnect(); });
  });
  window.addEventListener('pageshow', function (e) { if (e.persisted) syncAll(); });
})();
