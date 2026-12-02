/* Buscaminas: primer clic seguro, banderas con clic derecho o pulsación larga, acordes y récords */
(function () {
  "use strict";
  var el = document.getElementById("ms");
  if (!el) return;
  var LEVELS = { principiante: [9, 9, 10], intermedio: [16, 16, 40], experto: [16, 30, 99] };
  var NAMES = { principiante: "Principiante", intermedio: "Intermedio", experto: "Experto" };
  var minesEl = document.getElementById("mines-left"), tEl = document.getElementById("t"), face = document.getElementById("face"), flagBtn = document.getElementById("flag-btn");
  var FLAG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v18" stroke="#3b2f2a" stroke-width="2.4" stroke-linecap="round"/><path d="M8 4l11 4.5L8 13z" fill="#f25c3b"/><ellipse cx="7" cy="21" rx="4.5" ry="1.4" fill="#3b2f2a" opacity=".5"/></svg>';
  var MINE = '<svg viewBox="0 0 24 24" aria-hidden="true"><g stroke="#1d1b19" stroke-width="2.2" stroke-linecap="round"><path d="M12 2.5v19M2.5 12h19M5.3 5.3l13.4 13.4M18.7 5.3L5.3 18.7"/></g><circle cx="12" cy="12" r="6.4" fill="#1d1b19"/><circle cx="9.8" cy="9.8" r="1.8" fill="#fff" opacity=".8"/></svg>';
  var FACES = {
    ok: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#ffd36e" stroke="#3a2a00" stroke-width="2.4"/><circle cx="14" cy="16" r="2.2" fill="#3a2a00"/><circle cx="26" cy="16" r="2.2" fill="#3a2a00"/><path d="M13 24c3.5 4 10.5 4 14 0" stroke="#3a2a00" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>',
    wow: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#ffd36e" stroke="#3a2a00" stroke-width="2.4"/><circle cx="14" cy="15" r="2.6" fill="#3a2a00"/><circle cx="26" cy="15" r="2.6" fill="#3a2a00"/><circle cx="20" cy="26" r="3.6" fill="#3a2a00"/></svg>',
    dead: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#ffd36e" stroke="#3a2a00" stroke-width="2.4"/><path d="M11 13l6 6M17 13l-6 6M23 13l6 6M29 13l-6 6M13 28c3.5-4 10.5-4 14 0" stroke="#3a2a00" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>',
    cool: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#ffd36e" stroke="#3a2a00" stroke-width="2.4"/><path d="M8 14h24l-2 6c-1 2-6 2-7 0l-1-3h-4l-1 3c-1 2-6 2-7 0z" fill="#1d1b19"/><path d="M13 25c3.5 4 10.5 4 14 0" stroke="#3a2a00" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>'
  };

  var level, R, C, M, mine, open, flag, adj, cells, started, over, flagMode = false, opened;
  var timer = new P.Timer(function (s) { tEl.textContent = String(Math.min(999, Math.floor(s))).padStart(3, "0"); });
  var seg = P.seg(document.getElementById("diff"), function (v) { newGame(v); });

  function setFace(k) { face.innerHTML = FACES[k]; }
  function nb(i) {
    var r = Math.floor(i / C), c = i % C, out = [];
    for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue; var rr = r + dr, cc = c + dc;
      if (rr >= 0 && rr < R && cc >= 0 && cc < C) out.push(rr * C + cc);
    }
    return out;
  }

  function size() {
    var avail = Math.min(el.parentNode.clientWidth || innerWidth, 1000) - 26;
    var c = Math.floor((avail - 3 * (C - 1)) / C);
    var fine = window.matchMedia && matchMedia("(pointer: fine)").matches;
    el.style.setProperty("--c", Math.max(fine ? 22 : 28, Math.min(40, c)) + "px");
  }

  function newGame(lv) {
    level = lv || seg.get() || "principiante"; seg.set(level);
    var L = LEVELS[level]; R = L[0]; C = L[1]; M = L[2];
    mine = new Uint8Array(R * C); open = new Uint8Array(R * C); flag = new Uint8Array(R * C); adj = new Uint8Array(R * C);
    started = false; over = false; opened = 0;
    el.style.gridTemplateColumns = "repeat(" + C + ", var(--c))";
    el.innerHTML = ""; cells = [];
    for (var i = 0; i < R * C; i++) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "m"; b.dataset.i = i;
      b.setAttribute("aria-label", "Casilla " + (Math.floor(i / C) + 1) + ", " + (i % C + 1));
      el.appendChild(b); cells.push(b);
    }
    size(); timer.reset(0); setFace("ok"); count();
  }

  function plant(safe) {
    var banned = {}; banned[safe] = 1; nb(safe).forEach(function (n) { banned[n] = 1; });
    var pool = []; for (var i = 0; i < R * C; i++) if (!banned[i]) pool.push(i);
    for (var k = 0; k < M; k++) { var j = k + Math.floor(Math.random() * (pool.length - k)), t = pool[k]; pool[k] = pool[j]; pool[j] = t; mine[pool[k]] = 1; }
    for (i = 0; i < R * C; i++) adj[i] = nb(i).reduce(function (s, n) { return s + mine[n]; }, 0);
  }

  function count() { var f = 0; for (var i = 0; i < flag.length; i++) f += flag[i]; minesEl.textContent = String(M - f).padStart(3, "0"); }

  function reveal(start) {
    if (over || flag[start] || open[start]) return;
    if (!started) { plant(start); started = true; timer.start(); }
    if (mine[start]) return lose(start);
    // Relleno en anchura: la animación avanza como una onda desde la casilla pulsada
    var q = [[start, 0]], seen = {}; seen[start] = 1;
    while (q.length) {
      var it = q.shift(), i = it[0];
      if (open[i] || flag[i]) continue;
      open[i] = 1; opened++;
      var c = cells[i];
      c.classList.add("open"); c.style.setProperty("--d", Math.min(it[1] * 22, 420) + "ms");
      if (adj[i]) { c.textContent = adj[i]; c.classList.add("n" + adj[i]); }
      c.setAttribute("aria-label", adj[i] ? adj[i] + " minas alrededor" : "Vacía");
      if (!adj[i]) nb(i).forEach(function (n) { if (!seen[n] && !mine[n]) { seen[n] = 1; q.push([n, it[1] + 1]); } });
    }
    if (opened === R * C - M) winGame();
  }

  function chord(i) {
    var ns = nb(i), f = ns.reduce(function (s, n) { return s + flag[n]; }, 0);
    if (f !== adj[i]) { ns.forEach(function (n) { if (!open[n] && !flag[n] && !P.reduce) cells[n].animate([{ transform: "scale(.9)" }, { transform: "none" }], { duration: 160 }); }); return; }
    ns.forEach(function (n) { if (!open[n] && !flag[n]) reveal(n); });
  }

  function toggleFlag(i) {
    if (over || open[i]) return;
    flag[i] ^= 1;
    cells[i].classList.toggle("flag", !!flag[i]);
    cells[i].innerHTML = flag[i] ? FLAG : "";
    cells[i].setAttribute("aria-label", flag[i] ? "Bandera" : "Casilla " + (Math.floor(i / C) + 1) + ", " + (i % C + 1));
    if (navigator.vibrate && flag[i]) navigator.vibrate(12);
    count();
  }

  function lose(hit) {
    over = true; timer.stop(); setFace("dead");
    var r0 = Math.floor(hit / C), c0 = hit % C;
    for (var i = 0; i < R * C; i++) {
      var d = Math.hypot(Math.floor(i / C) - r0, i % C - c0) * 40;
      if (mine[i] && !flag[i]) { cells[i].classList.add(i === hit ? "boom" : "mine", "open"); cells[i].style.setProperty("--d", (i === hit ? 0 : Math.min(d, 900)) + "ms"); cells[i].innerHTML = MINE; }
      else if (!mine[i] && flag[i]) cells[i].classList.add("wrong");
    }
    if (!P.reduce) el.animate([{ transform: "translate(0,0)" }, { transform: "translate(-6px,2px)" }, { transform: "translate(5px,-2px)" }, { transform: "translate(0,0)" }], { duration: 300 });
    setTimeout(function () {
      P.dialog({ title: "¡Boom!", text: "Has pisado una mina. Los números indican cuántas minas tocan cada casilla: úsalos para deducir dónde no hay.", medal: false, confetti: false,
        stats: [["Tiempo", P.time(timer.elapsed)], ["Despejado", Math.round(opened / (R * C - M) * 100) + " %"]],
        actions: [{ label: "Otra partida", run: function () { newGame(level); } }, { label: "Ver tablero" }] });
    }, 1100);
  }

  function winGame() {
    over = true; timer.stop(); setFace("cool");
    for (var i = 0; i < R * C; i++) if (mine[i] && !flag[i]) { flag[i] = 1; cells[i].classList.add("flag"); cells[i].innerHTML = FLAG; }
    count();
    var t = Math.round(timer.elapsed), key = "minas-best-" + level, best = P.store(key), rec = best == null || t < best;
    if (rec) P.store(key, t);
    setTimeout(function () {
      P.dialog({ title: rec ? "¡Nuevo récord!" : "¡Campo despejado!", text: "Nivel " + NAMES[level].toLowerCase() + ": " + M + " minas localizadas.",
        stats: [["Tiempo", P.time(t)], ["Tu mejor marca", P.time(rec ? t : best)]],
        actions: [{ label: "Jugar otra", run: function () { newGame(level); } }, { label: "Ver tablero" }] });
    }, 700);
  }

  // Entrada: clic, clic derecho, pulsación larga y modo bandera
  var pressTimer = null, longFired = false;
  el.addEventListener("pointerdown", function (e) {
    var b = e.target.closest(".m"); if (!b || over) return;
    if (e.button === 0) setFace("wow");
    longFired = false;
    if (e.pointerType !== "mouse") {
      pressTimer = setTimeout(function () { longFired = true; var i = +b.dataset.i; if (!open[i]) toggleFlag(i); }, 380);
    }
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) { el.addEventListener(ev, function () { clearTimeout(pressTimer); if (!over) setFace("ok"); }); });
  el.addEventListener("click", function (e) {
    var b = e.target.closest(".m"); if (!b || over) return;
    if (longFired) { longFired = false; return; }
    var i = +b.dataset.i;
    if (open[i]) chord(i);
    else if (flagMode) toggleFlag(i);
    else reveal(i);
  });
  el.addEventListener("contextmenu", function (e) {
    var b = e.target.closest(".m"); if (!b) return;
    e.preventDefault(); if (longFired) return;
    var i = +b.dataset.i; if (open[i]) chord(i); else toggleFlag(i);
  });
  flagBtn.addEventListener("click", function () { flagMode = !flagMode; flagBtn.setAttribute("aria-pressed", String(flagMode)); });
  face.addEventListener("click", function () { newGame(level); });
  document.getElementById("new-btn").addEventListener("click", function () { newGame(level); });
  document.addEventListener("keydown", function (e) {
    if (document.querySelector(".dialog.open") || e.target.closest("input, select, textarea")) return;
    var b = document.activeElement && document.activeElement.closest && document.activeElement.closest(".m");
    if (b && (e.key === "f" || e.key === "F")) { e.preventDefault(); toggleFlag(+b.dataset.i); }
  });
  window.addEventListener("resize", function () { if (cells) size(); });

  newGame("principiante");
  window.__ms = { state: function () { return { mine: mine, open: open, flag: flag, adj: adj, R: R, C: C, M: M, over: over }; }, reveal: function (i) { reveal(i); }, flag: function (i) { toggleFlag(i); } };
})();
