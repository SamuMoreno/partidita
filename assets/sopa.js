/* Sopa de letras: temas, tres niveles, selección arrastrando o con dos toques */
(function () {
  "use strict";
  var box = document.getElementById("ws");
  if (!box) return;
  var THEMES = {
    animales: ["ELEFANTE", "JIRAFA", "TIGRE", "DELFIN", "CANGURO", "PINGUINO", "TORTUGA", "LEON", "CEBRA", "BALLENA", "CABALLO", "AGUILA", "CONEJO", "ARDILLA", "MURCIELAGO", "LOBO"],
    frutas: ["MANZANA", "PLATANO", "NARANJA", "FRESA", "CEREZA", "SANDIA", "MELON", "KIWI", "PIÑA", "MANGO", "UVA", "LIMON", "PERA", "MELOCOTON", "FRAMBUESA", "CIRUELA"],
    paises: ["ESPAÑA", "FRANCIA", "ITALIA", "ALEMANIA", "PORTUGAL", "MEXICO", "ARGENTINA", "CHILE", "PERU", "JAPON", "CHINA", "CANADA", "BRASIL", "EGIPTO", "GRECIA", "COLOMBIA"],
    profesiones: ["MEDICO", "BOMBERO", "MAESTRA", "PANADERO", "ABOGADA", "PILOTO", "CARTERO", "DENTISTA", "POLICIA", "ENFERMERO", "CHEF", "PINTOR", "ACTRIZ", "MUSICO", "INGENIERA", "ARQUITECTO"],
    deportes: ["FUTBOL", "TENIS", "BALONCESTO", "NATACION", "CICLISMO", "GOLF", "RUGBY", "VOLEIBOL", "ESQUI", "BOXEO", "KARATE", "PADEL", "ATLETISMO", "SURF", "REMO", "HOCKEY"],
    programacion: ["JAVA", "PYTHON", "KOTLIN", "ANDROID", "SERVIDOR", "HILO", "PROCESO", "SOCKET", "CLASE", "OBJETO", "BUCLE", "ARRAY", "COMPILAR", "VARIABLE", "FUNCION", "GITHUB"]
  };
  var LEVELS = {
    facil: { n: 10, words: 8, dirs: [[0, 1], [1, 0]] },
    normal: { n: 12, words: 10, dirs: [[0, 1], [1, 0], [1, 1], [-1, 1]] },
    dificil: { n: 14, words: 12, dirs: [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]] }
  };
  var COLORS = ["#f25c3b", "#f7b733", "#3fa58f", "#2f6fdb", "#c2477f", "#7a5cd6", "#e98a15", "#1f8a4c", "#d6402b", "#138a8a", "#8c6b1f", "#4b7bd0"];
  var FILL = "AAAAABCCDDEEEEEFGHIIIJLLLMMNNÑOOOOPPQRRRSSSSTTUUVXYZ";

  var gridEl = document.getElementById("ws-grid"), ink = document.getElementById("ws-ink"), list = document.getElementById("words");
  var themeSel = document.getElementById("theme"), tEl = document.getElementById("t"), prog = document.getElementById("prog"), foundEl = document.getElementById("found");
  var timer = new P.Timer(function (s) { tEl.textContent = P.time(s); });
  var seg = P.seg(document.getElementById("diff"), function () { newGame(); });
  var N, letters, words, found, spans, live = null, anchor = null, drag = null, colorIx = 0, done;
  var SVGNS = "http://www.w3.org/2000/svg";

  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  function build(level, theme) {
    var L = LEVELS[level];
    for (var attempt = 0; attempt < 60; attempt++) {
      var g = new Array(L.n * L.n).fill(""), placed = [];
      var pool = shuffle(THEMES[theme].filter(function (w) { return Array.from(w).length <= L.n; }).slice());
      for (var k = 0; k < pool.length && placed.length < L.words; k++) {
        var w = Array.from(pool[k]), ok = false;
        for (var t = 0; t < 200 && !ok; t++) {
          var d = L.dirs[rnd(L.dirs.length)], r = rnd(L.n), c = rnd(L.n);
          var er = r + d[0] * (w.length - 1), ec = c + d[1] * (w.length - 1);
          if (er < 0 || er >= L.n || ec < 0 || ec >= L.n) continue;
          var fits = true;
          for (var m = 0; m < w.length; m++) { var x = g[(r + d[0] * m) * L.n + c + d[1] * m]; if (x && x !== w[m]) { fits = false; break; } }
          if (!fits) continue;
          for (m = 0; m < w.length; m++) g[(r + d[0] * m) * L.n + c + d[1] * m] = w[m];
          placed.push({ w: pool[k], r: r, c: c, er: er, ec: ec });
          ok = true;
        }
      }
      if (placed.length === L.words) {
        for (var i = 0; i < g.length; i++) if (!g[i]) g[i] = FILL[rnd(FILL.length)];
        return { n: L.n, letters: g, words: placed.sort(function (a, b) { return a.w.localeCompare(b.w, "es"); }) };
      }
    }
  }

  function newGame() {
    var p = build(seg.get() || "normal", themeSel.value);
    N = p.n; letters = p.letters; words = p.words; found = {}; colorIx = 0; done = false; anchor = null;
    box.style.setProperty("--n", N);
    gridEl.innerHTML = ""; spans = [];
    letters.forEach(function (ch) { var s = document.createElement("span"); s.textContent = ch; gridEl.appendChild(s); spans.push(s); });
    gridEl.setAttribute("aria-label", "Sopa de letras de " + N + " por " + N);
    ink.setAttribute("viewBox", "0 0 " + N + " " + N);
    ink.innerHTML = "";
    list.innerHTML = "";
    words.forEach(function (w, i) { var li = document.createElement("li"); li.innerHTML = "<i></i>"; li.appendChild(document.createTextNode(w.w)); li.dataset.i = i; list.appendChild(li); });
    progress(); timer.reset(0); timer.start();
  }

  function progress() {
    var f = Object.keys(found).length;
    prog.style.width = (f / words.length * 100) + "%";
    foundEl.textContent = f + " de " + words.length;
  }

  function cellAt(e) {
    var r = gridEl.getBoundingClientRect(), cs = r.width / N;
    var c = Math.floor((e.clientX - r.left) / cs), rr = Math.floor((e.clientY - r.top) / cs);
    return [Math.max(0, Math.min(N - 1, rr)), Math.max(0, Math.min(N - 1, c))];
  }
  // Ajusta el final a una de las 8 direcciones permitidas
  function snap(a, b) {
    var dr = b[0] - a[0], dc = b[1] - a[1], ar = Math.abs(dr), ac = Math.abs(dc);
    if (ac > 2 * ar) dr = 0; else if (ar > 2 * ac) dc = 0;
    else { var len = Math.max(ar, ac); dr = Math.sign(dr) * len; dc = Math.sign(dc) * len; }
    var k = Math.max(Math.abs(dr), Math.abs(dc)), sr = Math.sign(dr), sc = Math.sign(dc);
    while (k > 0 && (a[0] + sr * k < 0 || a[0] + sr * k >= N || a[1] + sc * k < 0 || a[1] + sc * k >= N)) k--;
    return [a[0] + sr * k, a[1] + sc * k];
  }
  function path(a, b) {
    var k = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])), sr = Math.sign(b[0] - a[0]), sc = Math.sign(b[1] - a[1]), out = [];
    for (var m = 0; m <= k; m++) out.push((a[0] + sr * m) * N + a[1] + sc * m);
    return out;
  }
  function line(a, b, color, cls) {
    var l = document.createElementNS(SVGNS, "line");
    l.setAttribute("x1", a[1] + 0.5); l.setAttribute("y1", a[0] + 0.5); l.setAttribute("x2", b[1] + 0.5); l.setAttribute("y2", b[0] + 0.5);
    l.setAttribute("stroke", color); l.setAttribute("stroke-width", "0.78"); l.setAttribute("class", cls);
    ink.appendChild(l); return l;
  }
  function highlight(ids) { spans.forEach(function (s, i) { s.classList.toggle("on", ids.indexOf(i) !== -1); }); }

  function showLive(a, b) {
    if (!live) live = line(a, b, COLORS[colorIx % COLORS.length], "live");
    live.setAttribute("x2", b[1] + 0.5); live.setAttribute("y2", b[0] + 0.5);
    live.setAttribute("x1", a[1] + 0.5); live.setAttribute("y1", a[0] + 0.5);
    highlight(path(a, b));
  }
  function clearLive() { if (live) live.remove(); live = null; highlight([]); }

  function commit(a, b) {
    var ids = path(a, b), s = ids.map(function (i) { return letters[i]; }).join("");
    var rev = Array.from(s).reverse().join(""), hit = -1;
    words.forEach(function (w, i) {
      if (found[i] || hit >= 0) return;
      if ((w.w === s || w.w === rev) && ((w.r === a[0] && w.c === a[1] && w.er === b[0] && w.ec === b[1]) || (w.r === b[0] && w.c === b[1] && w.er === a[0] && w.ec === a[1]))) hit = i;
    });
    if (hit < 0) words.forEach(function (w, i) { if (!found[i] && hit < 0 && (w.w === s || w.w === rev)) hit = i; });
    clearLive();
    if (hit < 0) {
      if (ids.length > 1 && !P.reduce) { gridEl.classList.remove("shake"); void gridEl.offsetWidth; gridEl.classList.add("shake"); }
      return;
    }
    var color = COLORS[colorIx++ % COLORS.length];
    found[hit] = true;
    line(a, b, color, "found");
    ids.forEach(function (i) { spans[i].classList.add("got"); });
    var li = list.querySelector('[data-i="' + hit + '"]');
    li.classList.add("got"); li.querySelector("i").style.background = color;
    if (navigator.vibrate) navigator.vibrate(15);
    progress();
    if (Object.keys(found).length === words.length) finish();
  }

  function finish() {
    done = true; timer.stop();
    var lv = seg.get(), key = "sopa-best-" + lv, t = Math.round(timer.elapsed), best = P.store(key), rec = best == null || t < best;
    if (rec) P.store(key, t);
    setTimeout(function () {
      P.dialog({ title: rec ? "¡Nuevo récord!" : "¡Todas encontradas!", text: "Has encontrado las " + words.length + " palabras del tema «" + themeSel.options[themeSel.selectedIndex].text.toLowerCase() + "».",
        stats: [["Tiempo", P.time(t)], ["Tu mejor marca", P.time(rec ? t : best)]],
        actions: [{ label: "Otra sopa", run: newGame }, { label: "Ver tablero" }] });
    }, 500);
  }

  box.addEventListener("pointerdown", function (e) {
    if (done) return;
    e.preventDefault();
    var c = cellAt(e);
    if (anchor) { var b = snap(anchor, c); commit(anchor, b); anchor = null; return; }
    drag = { a: c, b: c, moved: false };
    box.setPointerCapture(e.pointerId);
    showLive(c, c);
  });
  box.addEventListener("pointermove", function (e) {
    if (!drag) return;
    var b = snap(drag.a, cellAt(e));
    if (b[0] !== drag.b[0] || b[1] !== drag.b[1]) { drag.b = b; drag.moved = true; showLive(drag.a, b); }
  });
  box.addEventListener("pointerup", function () {
    if (!drag) return;
    var d = drag; drag = null;
    if (!d.moved) { anchor = d.a; return; } // primer toque: espera el segundo
    commit(d.a, d.b);
  });
  box.addEventListener("pointercancel", function () { drag = null; anchor = null; clearLive(); });

  themeSel.addEventListener("change", newGame);
  document.getElementById("new-btn").addEventListener("click", newGame);
  document.getElementById("hint-btn").addEventListener("click", function () {
    if (done) return;
    var left = words.map(function (w, i) { return i; }).filter(function (i) { return !found[i]; });
    if (!left.length) return;
    var w = words[left[rnd(left.length)]], s = spans[w.r * N + w.c];
    if (P.reduce) { s.style.color = "#f25c3b"; setTimeout(function () { s.style.color = ""; }, 1200); return; }
    s.animate([{ transform: "scale(1)", color: "#37322c" }, { transform: "scale(1.5)", color: "#f25c3b" }, { transform: "scale(1)", color: "#37322c" }], { duration: 700, iterations: 2 });
  });

  newGame();
  window.__sopa = { words: function () { return words; }, commit: function (a, b) { commit(a, b); }, found: function () { return Object.keys(found).length; } };
})();
