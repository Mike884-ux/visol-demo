/* Висол, демо. Переключатель языка RU / TJ без перезагрузки и без библиотек.
   Словарь: i18n-tj.json (ключ: русская строка как в разметке, значение: таджикский).
   TJ: меняем текстовые узлы, aria-label, alt, placeholder, title, <title> и meta description.
   RU: возвращаем записанные оригиналы. Пока включён TJ, MutationObserver переводит то,
   что скрипты меняют позже (ошибки формы, подписи кнопок паузы и т. п.).
   Решения координатора: названия бургеров и десертов не переводим (как на плакатах),
   отзыв гостя остаётся на русском с пометкой. Строка без перевода остаётся русской. */
(function () {
  'use strict';

  // Названия как на плакатах: не переводим
  var KEEP = [
    'Вишнёвый BBQ', 'Вишнёвый', 'Балибей', 'Чикен ЧНЗ', 'Челлер бургер', 'Бургеры миньоны', 'Мини-бургеры',
    'Нежное Трес лечес', 'Кокосовый рай', 'Шоколадный', 'Сникерс',
    'Классик с сыром', 'Чикаго бургер', 'Балибей бургер', 'Стейк бургер', 'Чиккен Чизбургер', 'Бургер вулкан с брискетом'
  ];
  var keep = {};
  KEEP.forEach(function (k) { keep[k] = true; });

  var ATTRS = ['aria-label', 'alt', 'placeholder', 'title'];
  var CYR = /[А-Яа-яЁё]/;
  var dict = null, lang = 'ru', loading = null;
  var texts = new Map();  // текстовый узел -> { orig, tj }
  var attrs = new Map();  // элемент -> { имя атрибута: { orig, tj } }
  var wholes = new Map(); // элемент [data-i18n-key] -> исходный innerHTML
  var head = null;        // исходные <title> и description
  var misses = {};        // строки без перевода (для PEREVOD-TJ-net.md)
  window.visolI18nMisses = function () { return Object.keys(misses); };

  function norm(s) { return s.replace(/[ \t\r\n]+/g, ' ').trim(); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // alt с названием блюда: собираем по образцу словаря («бургери Балибей», «ширинии Сникерс»), название оставляем
  function altWithName(key) {
    var m = /^ИИ-изображение: (бургер |десерт )?(.+), не фото кафе$/.exec(key);
    if (!m || !keep[m[2]]) return null;
    var kind = m[1] === 'бургер ' ? 'бургери ' : m[1] === 'десерт ' ? 'ширинии ' : '';
    return 'Тасвири зеҳни сунъӣ: ' + kind + m[2] + ', акси кафе нест';
  }

  // цены («318 с», «от 23 с») и знак ВИСОЛ не переводятся и не считаются пропуском
  var AS_IS = /^(от[\s ])?[\d.,]+[\s ]с$|^ВИСОЛ$/;

  function lookup(key) {
    if (!key || !CYR.test(key) || keep[key]) return null;
    if (AS_IS.test(key) && !dict.hasOwnProperty(key)) return null;
    var v = altWithName(key);
    if (v == null && dict.hasOwnProperty(key)) v = dict[key];
    if (v == null) { var sp = key.replace(/ /g, ' '); if (dict.hasOwnProperty(sp)) v = dict[sp]; }
    if (v == null && / \*$/.test(key)) {                      // «Имя *» -> «Ном *»
      var base = key.slice(0, -2);
      if (dict.hasOwnProperty(base)) v = dict[base] + ' *';
    }
    if (v == null) {                                          // «У окна» -> по ключу «у окна»
      var low = key.charAt(0).toLowerCase() + key.slice(1);
      if (low !== key && dict.hasOwnProperty(low)) v = cap(dict[low]);
    }
    if (v == null) { misses[key] = true; return null; }
    return v;
  }

  function skipped(el) {
    return !el || !!el.closest('script, style, noscript, textarea, [translate="no"], [data-i18n-key]');
  }

  function doText(n) {
    if (skipped(n.parentElement)) return;
    var cur = n.nodeValue, rec = texts.get(n);
    if (rec && cur === rec.tj) return;
    var v = lookup(norm(cur));
    if (v == null) { texts.delete(n); return; }
    var tj = cur.match(/^\s*/)[0] + v + cur.match(/\s*$/)[0];
    texts.set(n, { orig: cur, tj: tj });
    if (cur !== tj) n.nodeValue = tj;
  }

  function doAttr(el, name) {
    if (el.closest('[translate="no"]')) return;
    var cur = el.getAttribute(name);
    if (cur == null) return;
    var recs = attrs.get(el) || {}, rec = recs[name];
    if (rec && cur === rec.tj) return;
    var v = lookup(norm(cur));
    if (v == null) { delete recs[name]; return; }
    recs[name] = { orig: cur, tj: v };
    attrs.set(el, recs);
    if (cur !== v) el.setAttribute(name, v);
  }

  function walk(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n, list = [];
    while ((n = tw.nextNode())) list.push(n);
    list.forEach(doText);
    var sel = ATTRS.map(function (a) { return '[' + a + ']'; }).join(',');
    var els = Array.prototype.slice.call(root.querySelectorAll(sel));
    if (root.matches(sel)) els.push(root);
    els.forEach(function (el) { ATTRS.forEach(function (a) { if (el.hasAttribute(a)) doAttr(el, a); }); });
  }

  var observer = new MutationObserver(function (records) {
    records.forEach(function (r) {
      if (r.type === 'characterData') doText(r.target);
      else if (r.type === 'attributes') doAttr(r.target, r.attributeName);
      else r.addedNodes.forEach(walk);
    });
  });

  function applyTJ() {
    var desc = document.querySelector('meta[name="description"]');
    head = { title: document.title, desc: desc ? desc.getAttribute('content') : null };
    var t = lookup(norm(document.title)); if (t) document.title = t;
    if (desc) { var d = lookup(norm(head.desc)); if (d) desc.setAttribute('content', d); }
    document.querySelectorAll('[data-i18n-key]').forEach(function (el) {
      var v = lookup(el.getAttribute('data-i18n-key'));
      if (v == null) return;
      wholes.set(el, el.innerHTML);
      el.textContent = v;
    });
    walk(document.body);
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  function applyRU() {
    observer.disconnect();
    texts.forEach(function (r, n) { if (n.isConnected && n.nodeValue === r.tj) n.nodeValue = r.orig; });
    attrs.forEach(function (recs, el) {
      Object.keys(recs).forEach(function (a) { if (el.getAttribute(a) === recs[a].tj) el.setAttribute(a, recs[a].orig); });
    });
    wholes.forEach(function (html, el) { el.innerHTML = html; });
    texts.clear(); attrs.clear(); wholes.clear();
    if (head) {
      document.title = head.title;
      var desc = document.querySelector('meta[name="description"]');
      if (desc && head.desc != null) desc.setAttribute('content', head.desc);
      head = null;
    }
  }

  // Для других скриптов: текущий язык и перевод строки (текст сообщения в WhatsApp и т. п.)
  window.visolI18n = {
    lang: function () { return lang; },
    t: function (s) {
      if (lang !== 'tj' || !dict) return s;
      var v = lookup(norm(s));
      return v == null ? s : v;
    }
  };

  function render(l) {
    try { document.dispatchEvent(new CustomEvent('visol:lang', { detail: { lang: l } })); } catch (e) { /* старый браузер */ }
    document.documentElement.lang = l === 'tj' ? 'tg' : 'ru';
    document.querySelectorAll('[data-lang]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-lang') === l ? 'true' : 'false');
    });
    document.querySelectorAll('[data-lang-only]').forEach(function (el) {
      el.hidden = el.getAttribute('data-lang-only') !== l;
    });
  }

  function remember(l) {
    try { localStorage.setItem('visol-lang', l); } catch (e) { /* приватный режим */ }
    try {
      var url = new URL(location.href);
      if (l === 'tj') url.searchParams.set('lang', 'tj'); else url.searchParams.delete('lang');
      history.replaceState(history.state, '', url);
    } catch (e) { /* старый браузер */ }
  }

  function loadDict() {
    if (dict) return Promise.resolve(dict);
    if (!loading) {
      loading = fetch('i18n-tj.json', { cache: 'no-cache' })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) { dict = d; return d; })
        .catch(function () { loading = null; return null; });
    }
    return loading;
  }

  function setLang(l, save) {
    if (l === lang) { render(l); return; }
    if (l === 'tj') {
      loadDict().then(function (d) {
        if (!d || lang === 'tj') { render(lang); return; } // словарь не загрузился: остаёмся на RU
        lang = 'tj'; applyTJ(); render('tj');
        if (save) remember('tj');
      });
    } else {
      applyRU(); lang = 'ru'; render('ru');
      if (save) remember('ru');
    }
  }

  document.querySelectorAll('.lang').forEach(function (g) { g.hidden = false; });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-lang]');
    if (b) setLang(b.getAttribute('data-lang'), true);
  });

  var start = null;
  try { start = new URLSearchParams(location.search).get('lang'); } catch (e) { /* нет URLSearchParams */ }
  if (start !== 'tj' && start !== 'ru') {
    try { start = localStorage.getItem('visol-lang'); } catch (e) { start = null; }
  }
  if (start === 'tj') setLang('tj', true); else render('ru');
})();
