/* Висол, демо. Поведение страницы без библиотек: шапка, мобильное меню, вкладки меню,
   счётчик карусели, нижняя полоса. Огонь, искры и появление при прокрутке: animations.js */
(function () {
  'use strict';

  var desktop = window.matchMedia('(min-width: 1024px)');
  var IG_URL = 'https://ig.me/m/visol__tj';
  // перевод строки на язык сайта (i18n.js); без него строка остаётся русской
  function tr(s) { return window.visolI18n ? window.visolI18n.t(s) : s; }

  /* Шапка: фон после 64 px прокрутки */
  var header = document.querySelector('.header');
  function onScroll() {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 64);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Мобильное меню */
  var sheet = document.getElementById('sheet');
  var openBtn = document.querySelector('.header__burger');
  var closeBtn = sheet ? sheet.querySelector('.sheet__close') : null;
  var bar = document.getElementById('bar');

  function focusables() {
    return Array.prototype.slice.call(sheet.querySelectorAll('a[href], button:not([disabled])'));
  }
  function openSheet() {
    sheet.hidden = false;
    document.body.classList.add('no-scroll');
    openBtn.setAttribute('aria-expanded', 'true');
    updateBar();
    closeBtn.focus();
  }
  function closeSheet(returnFocus) {
    if (sheet.hidden) return;
    sheet.hidden = true;
    document.body.classList.remove('no-scroll');
    openBtn.setAttribute('aria-expanded', 'false');
    updateBar();
    if (returnFocus) openBtn.focus();
  }
  if (sheet && openBtn && closeBtn) {
    openBtn.addEventListener('click', openSheet);
    closeBtn.addEventListener('click', function () { closeSheet(true); });
    sheet.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); closeSheet(true); return; }
      if (e.key !== 'Tab') return;
      var list = focusables();
      var first = list[0], last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    sheet.querySelectorAll('.sheet__nav a').forEach(function (a) {
      a.addEventListener('click', function () { closeSheet(false); });
    });
    desktop.addEventListener('change', function (e) { if (e.matches) closeSheet(false); });
  }

  /* Вкладки меню */
  var tablist = document.querySelector('.tabs');
  var tabs = tablist ? Array.prototype.slice.call(tablist.querySelectorAll('[role="tab"]')) : [];
  var panelsBox = document.getElementById('menu-panels');

  function selectTab(tab, opts) {
    opts = opts || {};
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      var panel = document.getElementById(t.getAttribute('aria-controls'));
      if (panel) panel.hidden = !on;
    });
    if (opts.focus) tab.focus();
    // лента вкладок на телефоне: держать выбранную вкладку видимой
    if (tablist.scrollWidth > tablist.clientWidth) {
      var left = tab.offsetLeft - 24;
      tablist.scrollTo({ left: left < 0 ? 0 : left, behavior: 'auto' });
    }
    // если начало списка ушло вверх, вернуть к нему
    if (opts.scroll !== false && panelsBox) {
      var top = tablist.getBoundingClientRect().bottom;
      var listTop = panelsBox.getBoundingClientRect().top;
      if (listTop < top - 1) {
        var y = window.scrollY + listTop - (desktop.matches ? 96 : tablist.offsetHeight + 72);
        window.scrollTo({ top: y });
      }
    }
  }

  if (tablist && tabs.length) {
    tablist.hidden = false;
    document.querySelector('.menu').classList.add('tabs-ready');
    tabs.forEach(function (t) {
      var panel = document.getElementById(t.getAttribute('aria-controls'));
      if (panel) {
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-labelledby', t.id);
        panel.tabIndex = 0;
      }
      t.addEventListener('click', function () { selectTab(t); });
    });
    tablist.addEventListener('keydown', function (e) {
      var i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      var next = null;
      if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
      else if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
      else if (e.key === 'Home') next = tabs[0];
      else if (e.key === 'End') next = tabs[tabs.length - 1];
      if (next) { e.preventDefault(); selectTab(next, { focus: true }); }
    });
    selectTab(tabs[0], { scroll: false });

    // ссылки «Смотреть блюда Josper» и адрес #menu-josper открывают нужную вкладку
    function openTabByName(name) {
      var tab = document.getElementById('tab-' + name);
      if (!tab) return false;
      selectTab(tab, { scroll: false });
      return true;
    }
    document.querySelectorAll('[data-open-tab]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        if (!openTabByName(a.getAttribute('data-open-tab'))) return;
        e.preventDefault();
        var menu = document.getElementById('menu');
        menu.scrollIntoView({ block: 'start' });
        var tab = document.getElementById('tab-' + a.getAttribute('data-open-tab'));
        tab.focus({ preventScroll: true });
      });
    });
    var m = /^#menu-([a-z]+)$/.exec(location.hash);
    if (m) openTabByName(m[1]);
  }

  /* Карусель бургеров: счётчик «1 из 7» (плитка «Навынос» не считается) и фокус только на телефоне */
  var carousel = document.querySelector('.carousel');
  if (carousel) {
    var items = carousel.querySelectorAll('.burgers__list > li:not(.card--tile)');
    var cur = document.querySelector('[data-count-current]');
    var total = document.querySelector('[data-count-total]');
    if (total) total.textContent = items.length;
    var ticking = false;
    carousel.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        var box = carousel.getBoundingClientRect().left;
        var best = 0, dist = Infinity;
        items.forEach(function (it, i) {
          var d = Math.abs(it.getBoundingClientRect().left - box - 24);
          if (d < dist) { dist = d; best = i; }
        });
        if (carousel.scrollLeft + carousel.clientWidth >= carousel.scrollWidth - 2) best = items.length - 1;
        if (cur) cur.textContent = best + 1;
      });
    }, { passive: true });
    function syncCarouselFocus() {
      if (desktop.matches) carousel.removeAttribute('tabindex');
      else carousel.setAttribute('tabindex', '0');
    }
    desktop.addEventListener('change', syncCarouselFocus);
    syncCarouselFocus();
  }

  /* Нижняя полоса: видна, когда кнопки первого экрана ушли, и прячется у контактов и при открытом меню */
  var heroActions = document.getElementById('hero-actions');
  var contacts = document.getElementById('contacts');
  var heroOut = false, contactsIn = false;
  function updateBar() {
    if (!bar) return;
    var show = heroOut && !contactsIn && (!sheet || sheet.hidden) && !desktop.matches;
    bar.classList.toggle('is-shown', show);
    if (show) bar.removeAttribute('inert'); else bar.setAttribute('inert', '');
  }
  if (bar && 'IntersectionObserver' in window) {
    if (heroActions) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          heroOut = !en.isIntersecting && en.boundingClientRect.top < 0;
        });
        updateBar();
      }).observe(heroActions);
    }
    if (contacts) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { contactsIn = en.isIntersecting; });
        updateBar();
      }, { rootMargin: '0px 0px -10% 0px' }).observe(contacts);
    }
    desktop.addEventListener('change', updateBar);
  }

  /* Окно брони. ДЕМО: заявка никуда не отправляется, в сеть не уходит и нигде не сохраняется.
     Кнопки [data-book] остаются ссылками tel: — без JS или без <dialog> они просто звонят. */
  var book = document.getElementById('book');
  var form = document.getElementById('book-form');
  var done = document.getElementById('book-done');
  if (book && form && done && typeof book.showModal === 'function') {
    var opener = null;
    var f = {
      name: document.getElementById('b-name'),
      phone: document.getElementById('b-phone'),
      date: document.getElementById('b-date'),
      time: document.getElementById('b-time')
    };
    var guestsOut = document.getElementById('b-guests');
    var guests = 2, GUESTS_MAX = 13; // 13 значит «12+»

    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function todayStr() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
    function nowMinutes() { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
    function phoneDigits() {
      var d = f.phone.value.replace(/\D/g, '');
      if (d.length === 12 && d.indexOf('992') === 0) d = d.slice(3);
      return d;
    }
    function guestsText(n) { return n >= GUESTS_MAX ? '12+' : String(n); }
    function renderGuests() {
      guestsOut.textContent = guestsText(guests);
      form.querySelector('[data-step="-1"]').disabled = guests <= 1;
      form.querySelector('[data-step="1"]').disabled = guests >= GUESTS_MAX;
    }

    function setError(input, msg) {
      var err = document.getElementById(input.id + '-err');
      if (msg) {
        input.setAttribute('aria-invalid', 'true');
        err.textContent = msg; err.hidden = false;
      } else {
        input.removeAttribute('aria-invalid');
        err.textContent = ''; err.hidden = true;
      }
    }
    function check(key) {
      var v = f[key].value.trim();
      if (key === 'name') return v.length < 2 ? 'Напишите имя' : '';
      if (key === 'phone') {
        if (!v) return 'Напишите номер телефона';
        return phoneDigits().length === 9 ? '' : 'Нужно 9 цифр после +992, например 90 123 45 67';
      }
      if (key === 'date') {
        if (!v) return 'Выберите дату';
        return v < todayStr() ? 'Дата уже прошла, выберите сегодня или позже' : '';
      }
      if (key === 'time') {
        if (!v) return 'Выберите время';
        if (f.date.value === todayStr()) {
          var p = v.split(':');
          if (+p[0] * 60 + +p[1] <= nowMinutes()) return 'Это время сегодня уже прошло, выберите позже';
        }
        return '';
      }
      return '';
    }
    // ошибка исправляется на ходу, но новая не появляется, пока человек печатает
    Object.keys(f).forEach(function (key) {
      var ev = key === 'time' || key === 'date' ? 'change' : 'input';
      f[key].addEventListener(ev, function () {
        if (f[key].getAttribute('aria-invalid') === 'true') setError(f[key], check(key));
        if (key === 'date' && f.time.getAttribute('aria-invalid') === 'true') setError(f.time, check('time'));
      });
    });

    form.addEventListener('click', function (e) {
      var b = e.target.closest('[data-step]');
      if (!b) return;
      guests = Math.min(GUESTS_MAX, Math.max(1, guests + Number(b.getAttribute('data-step'))));
      renderGuests();
    });

    function formatDate(s) { var p = s.split('-'); return p[2] + '.' + p[1] + '.' + p[0]; }
    function formatPhone(d) { return '+992 ' + d.slice(0, 2) + ' ' + d.slice(2, 5) + ' ' + d.slice(5, 7) + ' ' + d.slice(7); }

    form.addEventListener('submit', function (e) {
      e.preventDefault(); // никуда не отправляем
      var firstBad = null;
      ['name', 'phone', 'date', 'time'].forEach(function (key) {
        var msg = check(key);
        setError(f[key], msg);
        if (msg && !firstBad) firstBad = f[key];
      });
      if (firstBad) { firstBad.focus(); return; }

      var table = form.querySelector('input[name="table"]:checked');
      var note = document.getElementById('b-note').value.trim();
      // третий элемент true: то, что ввёл человек, переводчик RU/TJ не трогает
      var rows = [
        ['Имя', f.name.value.trim(), true],
        ['Телефон', formatPhone(phoneDigits()), true],
        ['Дата', formatDate(f.date.value), true],
        ['Время', f.time.value, true],
        ['Гостей', guestsText(guests), true],
        ['Столик', table ? table.value : 'Не важно', false]
      ];
      if (note) rows.push(['Пожелания', note, true]);
      var dl = document.getElementById('book-summary');
      dl.textContent = '';
      rows.forEach(function (r) {
        var dt = document.createElement('dt'); dt.textContent = r[0];
        var dd = document.createElement('dd'); dd.textContent = r[1];
        if (r[2]) dd.setAttribute('translate', 'no');
        dl.appendChild(dt); dl.appendChild(dd);
      });
      // Сообщение для Instagram гостя на языке сайта. Сайт сам ничего не отправляет и не сохраняет
      var lines = [tr('Здравствуйте! Хочу забронировать столик в Висол.')];
      rows.forEach(function (r) {
        var val = r[2] ? r[1] : tr(r[1]);
        lines.push(tr(r[0]) + ': ' + val);
      });
      // Instagram не принимает готовый текст в ссылке: копируем текст в буфер и показываем его в окне
      var msg = lines.join('\n');
      var url = IG_URL;
      document.getElementById('book-msg').value = msg;
      function copyHint(ok) {
        document.querySelector('[data-copy-ok]').hidden = !ok;
        document.querySelector('[data-copy-no]').hidden = ok;
      }
      copyHint(false);
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(msg).then(function () { copyHint(true); }, function () { copyHint(false); });
        }
      } catch (err) { copyHint(false); }
      var waBtn = document.getElementById('book-wa');
      waBtn.href = url;

      form.hidden = true;
      done.hidden = false;
      book.querySelector('.book__panel').scrollTop = 0;

      var opened = openWa(url);
      document.getElementById('book-blocked').hidden = opened;
      waBtn.querySelector('[data-wa-again]').hidden = !opened;
      waBtn.querySelector('[data-wa-first]').hidden = opened;
      document.getElementById('book-done-title').focus();
    });

    // Новая вкладка без доступа к нашей странице (opener = null). Если браузер заблокировал окно, вернёт false
    function openWa(url) {
      var w = null;
      try { w = window.open('', '_blank'); } catch (err) { w = null; }
      if (!w) return false;
      try { w.opener = null; } catch (err) { /* нет доступа */ }
      w.location.href = url;
      return true;
    }

    function resetBook() {
      form.reset();
      Object.keys(f).forEach(function (key) { setError(f[key], ''); });
      guests = 2; renderGuests();
      form.hidden = false; done.hidden = true;
      document.getElementById('book-summary').textContent = '';
    }
    function openBook(from) {
      opener = from || document.activeElement;
      if (!done.hidden) resetBook();
      f.date.min = todayStr();
      if (!f.date.value) f.date.value = todayStr();
      // из мобильного меню: лист закрывается, фокус потом вернётся на кнопку меню
      if (sheet && !sheet.hidden) { closeSheet(false); if (opener && sheet.contains(opener)) opener = openBtn; }
      book.showModal();
      document.body.classList.add('no-scroll');
      book.querySelector('.book__panel').scrollTop = 0;
      f.name.focus();
    }
    function closeBook() { if (book.open) book.close(); }
    book.addEventListener('close', function () {
      document.body.classList.remove('no-scroll');
      // после отправленной (демо) заявки данные не храним
      if (!done.hidden) resetBook();
      if (opener && document.contains(opener)) opener.focus();
    });
    book.addEventListener('click', function (e) {
      if (e.target === book || e.target.closest('[data-book-close]')) closeBook();
    });
    document.querySelectorAll('[data-book]').forEach(function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); openBook(a); });
    });
    renderGuests();
  }


  /* Карта OpenStreetMap: iframe поверх схемы. Видна после загрузки; без JS остаётся схема */
  var map = document.getElementById('map');
  if (map && map.getAttribute('data-map-src')) {
    var fr = document.createElement('iframe');
    fr.className = 'map__iframe';
    fr.title = 'Карта: кафе Висол, улица Пулоди';
    fr.setAttribute('loading', 'lazy');
    fr.setAttribute('referrerpolicy', 'no-referrer');
    fr.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    fr.setAttribute('tabindex', '-1');
    fr.addEventListener('load', function () {
      map.classList.add('is-loaded');
      map.parentElement.classList.add('has-map');
    });
    fr.src = map.getAttribute('data-map-src');
    map.insertBefore(fr, map.querySelector('.map__pin'));
  }
})();
