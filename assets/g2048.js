/* 2048: fichas animadas, gestos táctiles, deshacer y mejor puntuación */
(function () {
  "use strict";
  var el = document.getElementById("g2048");
  if (!el) return;
  var N = 4, scoreEl = document.getElementById("score"), bestEl = document.getElementById("best"), undoBtn = document.getElementById("undo-btn");
  var overEl = document.getElementById("over"), scoreChip = scoreEl.parentNode;
  var grid, score, best = P.store("2048-best") || 0, prev = null, won = false, keepPlaying = false, busy = false, nextId = 1;

  for (var s = 0; s < 16; s++) { var sl = document.createElement("div"); sl.className = "slot"; place(sl, Math.floor(s / 4), s % 4); el.appendChild(sl); }

  function place(node, r, c) {
    node.style.transform = "translate(calc(var(--gap) + " + c + " * (var(--tile) + var(--gap))), calc(var(--gap) + " + r + " * (var(--tile) + var(--gap))))";
  }
  function cls(v) { return "tile t" + (v > 2048 ? "big" : v); }
  function makeTile(v, r, c, kind) {
    var t = { id: nextId++, v: v, r: r, c: c, node: document.createElement("div") };
    t.node.className = cls(v) + (kind ? " " + kind : "");
    t.node.innerHTML = '<div class="face"></div>';
    t.node.firstChild.textContent = v;
    place(t.node, r, c);
    el.appendChild(t.node);
    return t;
  }
  function empties() { var e = []; for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (!grid[r][c]) e.push([r, c]); return e; }
  function addRandom() { var e = empties(); if (!e.length) return; var p = e[Math.floor(Math.random() * e.length)]; grid[p[0]][p[1]] = makeTile(Math.random() < 0.9 ? 2 : 4, p[0], p[1], "new"); }
  function values() { return grid.map(function (row) { return row.map(function (t) { return t ? t.v : 0; }); }); }
  function clear() { Array.prototype.slice.call(el.querySelectorAll(".tile")).forEach(function (n) { n.remove(); }); }
  function load(vals, sc) {
    clear(); grid = [];
    for (var r = 0; r < N; r++) { grid.push([]); for (var c = 0; c < N; c++) grid[r].push(vals[r][c] ? makeTile(vals[r][c], r, c) : null); }
    score = sc; paint();
  }
  function paint() {
    scoreEl.textContent = score;
    if (score > best) { best = score; P.store("2048-best", best); }
    bestEl.textContent = best;
    undoBtn.disabled = !prev;
  }
  function save() { P.store("2048", { v: values(), s: score, won: won, keep: keepPlaying }); }

  function newGame() {
    prev = null; won = false; keepPlaying = false; overEl.classList.remove("show");
    load([[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], 0);
    addRandom(); addRandom(); paint(); save();
  }

  var DIRS = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
  function move(dir) {
    if (busy || overEl.classList.contains("show")) return;
    var d = DIRS[dir], moved = false, gained = 0, snapshot = { v: values(), s: score };
    var rows = [0, 1, 2, 3], cols = [0, 1, 2, 3];
    if (d[0] === 1) rows.reverse();
    if (d[1] === 1) cols.reverse();
    var merged = {}, dying = [];
    rows.forEach(function (r) {
      cols.forEach(function (c) {
        var t = grid[r][c]; if (!t) return;
        var nr = r, nc = c;
        while (true) {
          var tr = nr + d[0], tc = nc + d[1];
          if (tr < 0 || tr >= N || tc < 0 || tc >= N) break;
          var o = grid[tr][tc];
          if (!o) { nr = tr; nc = tc; continue; }
          if (o.v === t.v && !merged[o.id]) {
            // Fusión: la ficha se desliza encima de la otra y aparece una nueva con el doble
            grid[r][c] = null; grid[tr][tc] = null;
            t.r = tr; t.c = tc; place(t.node, tr, tc);
            dying.push(t, o);
            var nt = { id: nextId++, v: t.v * 2, r: tr, c: tc, node: null, pending: true };
            grid[tr][tc] = nt; merged[nt.id] = true; gained += nt.v; moved = true;
            return;
          }
          break;
        }
        if (nr !== r || nc !== c) { grid[r][c] = null; grid[nr][nc] = t; t.r = nr; t.c = nc; place(t.node, nr, nc); moved = true; }
      });
    });
    if (!moved) { nudge(dir); return; }
    prev = snapshot; busy = true;
    setTimeout(function () {
      dying.forEach(function (t) { t.node.remove(); });
      for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
        var t = grid[r][c];
        if (t && t.pending) { var real = makeTile(t.v, r, c, "merged"); real.id = t.id; grid[r][c] = real; if (t.v === 2048 && !won) won = true; }
      }
      score += gained;
      if (gained) popScore(gained);
      addRandom(); paint(); save(); busy = false;
      if (won && !keepPlaying) { keepPlaying = true; save(); setTimeout(win, 300); }
      else if (!canMove()) setTimeout(gameOver, 400);
    }, 115);
  }

  function nudge(dir) { // pequeño rebote cuando no se puede mover
    if (P.reduce) return;
    var d = DIRS[dir];
    el.animate([{ transform: "none" }, { transform: "translate(" + d[1] * 5 + "px," + d[0] * 5 + "px)" }, { transform: "none" }], { duration: 180, easing: "ease-out" });
  }
  function popScore(n) {
    var p = document.createElement("span"); p.className = "score-pop"; p.textContent = "+" + n;
    scoreChip.style.position = "relative"; scoreChip.appendChild(p);
    setTimeout(function () { p.remove(); }, 720);
  }
  function canMove() {
    if (empties().length) return true;
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      var v = grid[r][c].v;
      if ((c < N - 1 && grid[r][c + 1].v === v) || (r < N - 1 && grid[r + 1][c].v === v)) return true;
    }
    return false;
  }
  function maxTile() { var m = 0; grid.forEach(function (row) { row.forEach(function (t) { if (t && t.v > m) m = t.v; }); }); return m; }
  function win() {
    P.dialog({ title: "¡Has llegado a 2048!", text: "Puedes seguir jugando para conseguir 4096 o empezar de nuevo.",
      stats: [["Puntos", String(score)], ["Récord", String(best)]],
      actions: [{ label: "Seguir jugando" }, { label: "Nueva partida", run: newGame }] });
  }
  function gameOver() {
    document.getElementById("over-text").textContent = "Ficha más alta: " + maxTile() + " · " + score + " puntos";
    overEl.classList.add("show"); P.store("2048", null);
  }

  document.addEventListener("keydown", function (e) {
    if (e.target.closest("input, select, textarea") || document.querySelector(".dialog.open") || e.ctrlKey || e.metaKey || e.altKey) return;
    var map = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right", W: "up", S: "down", A: "left", D: "right" };
    if (map[e.key]) { e.preventDefault(); move(map[e.key]); }
  });
  var sx = 0, sy = 0, tracking = false;
  el.addEventListener("pointerdown", function (e) { sx = e.clientX; sy = e.clientY; tracking = true; });
  el.addEventListener("pointerup", function (e) {
    if (!tracking) return; tracking = false;
    var dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
  });
  el.addEventListener("pointercancel", function () { tracking = false; });

  undoBtn.addEventListener("click", function () { if (!prev || busy) return; overEl.classList.remove("show"); load(prev.v, prev.s); prev = null; paint(); save(); });
  document.getElementById("new-btn").addEventListener("click", newGame);
  document.getElementById("retry-btn").addEventListener("click", newGame);

  var saved = P.store("2048");
  if (saved && saved.v) { load(saved.v, saved.s); won = saved.won; keepPlaying = saved.keep; if (!canMove()) gameOver(); }
  else newGame();

  window.__g2048 = { move: move, values: values, load: function (v, s) { load(v, s || 0); }, score: function () { return score; } };
})();
