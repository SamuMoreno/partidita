/* Sudoku: generador con solución única, notas, pistas, deshacer y guardado automático */
(function () {
  "use strict";
  var CLUES = { facil: 40, medio: 33, dificil: 28, experto: 24 };
  var NAMES = { facil: "Fácil", medio: "Medio", dificil: "Difícil", experto: "Experto" };
  var board = document.getElementById("sudoku");
  if (!board) return;
  var padEl = document.getElementById("pad"), tEl = document.getElementById("t"), errEl = document.getElementById("err");
  var notesBtn = document.getElementById("notes-btn"), undoBtn = document.getElementById("undo-btn");

  var ROW = [], COL = [], BOX = [], PEERS = [];
  for (var i = 0; i < 81; i++) { ROW[i] = Math.floor(i / 9); COL[i] = i % 9; BOX[i] = Math.floor(ROW[i] / 3) * 3 + Math.floor(COL[i] / 3); }
  for (i = 0; i < 81; i++) {
    PEERS[i] = [];
    for (var j = 0; j < 81; j++) if (j !== i && (ROW[i] === ROW[j] || COL[i] === COL[j] || BOX[i] === BOX[j])) PEERS[i].push(j);
  }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  var BITS = [0, 1, 2, 4, 8, 16, 32, 64, 128, 256];
  function popcount(m) { var c = 0; while (m) { m &= m - 1; c++; } return c; }

  // Resolutor con máscaras de bits y casilla más restringida primero. Cuenta soluciones hasta "limit".
  function solve(grid, limit, randomize) {
    var g = grid.slice(), r = [0, 0, 0, 0, 0, 0, 0, 0, 0], c = r.slice(), b = r.slice(), count = 0, out = null;
    for (var i = 0; i < 81; i++) if (g[i]) { var bit = BITS[g[i]]; if ((r[ROW[i]] | c[COL[i]] | b[BOX[i]]) & bit) return { count: 0 }; r[ROW[i]] |= bit; c[COL[i]] |= bit; b[BOX[i]] |= bit; }
    (function rec() {
      if (count >= limit) return;
      var best = -1, bestMask = 0, bestN = 10;
      for (var i = 0; i < 81; i++) if (!g[i]) {
        var m = 511 & ~(r[ROW[i]] | c[COL[i]] | b[BOX[i]]), n = popcount(m);
        if (n < bestN) { best = i; bestMask = m; bestN = n; if (n <= 1) break; }
      }
      if (best < 0) { count++; if (!out) out = g.slice(); return; }
      if (!bestMask) return;
      var ds = []; for (var d = 1; d <= 9; d++) if (bestMask & BITS[d]) ds.push(d);
      if (randomize) shuffle(ds);
      for (var k = 0; k < ds.length && count < limit; k++) {
        var v = ds[k], bt = BITS[v];
        g[best] = v; r[ROW[best]] |= bt; c[COL[best]] |= bt; b[BOX[best]] |= bt;
        rec();
        g[best] = 0; r[ROW[best]] &= ~bt; c[COL[best]] &= ~bt; b[BOX[best]] &= ~bt;
      }
    })();
    return { count: count, grid: out };
  }

  function generate(diff) {
    var full = solve(new Array(81).fill(0), 1, true).grid, puzzle = full.slice(), target = CLUES[diff], clues = 81;
    var order = shuffle(Array.from({ length: 81 }, function (_, i) { return i; }));
    for (var k = 0; k < order.length && clues > target; k++) {
      var i = order[k], keep = puzzle[i];
      puzzle[i] = 0;
      if (solve(puzzle, 2, false).count !== 1) puzzle[i] = keep; else clues--;
    }
    return { puzzle: puzzle, solution: full };
  }

  // Estado
  var S, sel = -1, notesMode = false, undo = [];
  var timer = new P.Timer(function (s) { tEl.textContent = P.time(s); if (S) { S.elapsed = s; } });
  var diffSeg = P.seg(document.getElementById("diff"), function (v) { newGame(v); });

  // Construir celdas y teclado numérico
  var cells = [];
  for (i = 0; i < 81; i++) {
    var c = document.createElement("button");
    c.type = "button"; c.className = "c"; c.dataset.i = i;
    if (COL[i] % 3 === 2 && COL[i] !== 8) c.classList.add("bx-r");
    if (ROW[i] % 3 === 2 && ROW[i] !== 8) c.classList.add("bx-b");
    if (COL[i] === 8) c.classList.add("last-col");
    if (ROW[i] === 8) c.classList.add("last-row");
    c.setAttribute("aria-label", "Fila " + (ROW[i] + 1) + ", columna " + (COL[i] + 1));
    board.appendChild(c); cells.push(c);
  }
  board.addEventListener("click", function (e) { var t = e.target.closest(".c"); if (t) select(+t.dataset.i); });
  var padBtns = [];
  for (var d = 1; d <= 9; d++) {
    var pb = document.createElement("button");
    pb.type = "button"; pb.dataset.d = d; pb.setAttribute("aria-label", "Número " + d);
    pb.innerHTML = "<b>" + d + "</b><small></small>";
    pb.addEventListener("click", function () { input(+this.dataset.d); });
    padEl.appendChild(pb); padBtns.push(pb);
  }

  function save() { if (S && !S.won) P.store("sudoku", S); }

  function newGame(diff) {
    diff = diff || diffSeg.get() || "medio";
    diffSeg.set(diff);
    board.setAttribute("aria-busy", "true");
    setTimeout(function () {
      var g = generate(diff);
      S = { diff: diff, puzzle: g.puzzle, solution: g.solution, values: g.puzzle.slice(), notes: new Array(81).fill(0), errors: 0, hints: 0, elapsed: 0, won: false };
      undo = []; sel = -1;
      board.removeAttribute("aria-busy");
      timer.reset(0); timer.start(); render(); save();
    }, 20);
  }

  function select(i) { sel = i; render(); cells[i].focus({ preventScroll: true }); }

  function input(v) {
    if (!S || S.won || sel < 0 || S.puzzle[sel]) return;
    var i = sel;
    if (notesMode && v) {
      if (S.values[i]) return;
      undo.push({ i: i, v: S.values[i], n: S.notes[i] });
      S.notes[i] ^= BITS[v];
    } else {
      if (S.values[i] === v) return;
      undo.push({ i: i, v: S.values[i], n: S.notes[i], peers: v ? PEERS[i].map(function (p) { return [p, S.notes[p]]; }) : null });
      S.values[i] = v; S.notes[i] = 0;
      if (v) {
        if (v !== S.solution[i]) { S.errors++; errEl.parentNode.classList.add("bad-pulse"); }
        else PEERS[i].forEach(function (p) { S.notes[p] &= ~BITS[v]; });
        cells[i].classList.remove("pop"); void cells[i].offsetWidth; cells[i].classList.add("pop");
      }
    }
    render(); check(); save();
  }

  function check() {
    for (var i = 0; i < 81; i++) if (S.values[i] !== S.solution[i]) return;
    S.won = true; timer.stop(); P.store("sudoku", null);
    // Onda de celebración desde la última casilla
    var o = sel < 0 ? 40 : sel;
    cells.forEach(function (c, i) {
      var dist = Math.abs(ROW[i] - ROW[o]) + Math.abs(COL[i] - COL[o]);
      c.style.animationDelay = dist * 35 + "ms"; c.classList.remove("wave"); void c.offsetWidth; c.classList.add("wave");
    });
    var key = "sudoku-best-" + S.diff, best = P.store(key), t = Math.round(S.elapsed);
    var record = best == null || t < best;
    if (record) P.store(key, t);
    setTimeout(function () {
      P.dialog({
        title: record ? "¡Nuevo récord!" : "¡Sudoku resuelto!",
        text: "Nivel " + NAMES[S.diff].toLowerCase() + (S.hints ? " con " + S.hints + (S.hints === 1 ? " pista." : " pistas.") : " sin pistas."),
        stats: [["Tiempo", P.time(t)], ["Errores", String(S.errors)], ["Tu mejor marca", P.time(record ? t : best)]],
        actions: [{ label: "Jugar otro", run: function () { newGame(S.diff); } }, { label: "Ver tablero" }]
      });
    }, 900);
  }

  function render() {
    var sv = sel >= 0 ? S.values[sel] : 0, counts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (var i = 0; i < 81; i++) {
      var c = cells[i], v = S.values[i], given = !!S.puzzle[i];
      if (v && v === S.solution[i]) counts[v]++;
      c.classList.toggle("given", given);
      c.classList.toggle("user", !given && !!v);
      c.classList.toggle("bad", !!v && v !== S.solution[i]);
      c.classList.toggle("sel", i === sel);
      c.classList.toggle("peer", sel >= 0 && i !== sel && PEERS[sel].indexOf(i) !== -1);
      c.classList.toggle("same", !!sv && i !== sel && v === sv);
      if (v) { if (c.textContent !== String(v) || c.firstChild && c.firstChild.nodeType !== 3) c.textContent = v; }
      else if (S.notes[i]) {
        var h = '<span class="notes">';
        for (var d = 1; d <= 9; d++) h += '<span' + (sv === d ? ' class="hl"' : "") + ">" + (S.notes[i] & BITS[d] ? d : "") + "</span>";
        c.innerHTML = h + "</span>";
      } else c.textContent = "";
      c.setAttribute("aria-label", "Fila " + (ROW[i] + 1) + ", columna " + (COL[i] + 1) + (v ? ": " + v : ": vacía"));
    }
    padBtns.forEach(function (b, k) {
      var left = 9 - counts[k + 1];
      b.querySelector("small").textContent = left > 0 ? left : "";
      b.classList.toggle("done", left <= 0);
    });
    errEl.textContent = S.errors;
    undoBtn.disabled = !undo.length;
    notesBtn.setAttribute("aria-pressed", String(notesMode));
  }

  document.getElementById("erase-btn").addEventListener("click", function () { if (sel >= 0 && S && !S.puzzle[sel] && (S.values[sel] || S.notes[sel])) { undo.push({ i: sel, v: S.values[sel], n: S.notes[sel] }); S.values[sel] = 0; S.notes[sel] = 0; render(); save(); } });
  notesBtn.addEventListener("click", function () { notesMode = !notesMode; render(); });
  undoBtn.addEventListener("click", doUndo);
  document.getElementById("hint-btn").addEventListener("click", function () {
    if (!S || S.won) return;
    var target = sel >= 0 && S.values[sel] !== S.solution[sel] ? sel : -1;
    if (target < 0) { var empty = []; for (var i = 0; i < 81; i++) if (S.values[i] !== S.solution[i]) empty.push(i); if (!empty.length) return; target = empty[Math.floor(Math.random() * empty.length)]; }
    sel = target; S.hints++;
    var nm = notesMode; notesMode = false; input(S.solution[target]); notesMode = nm; render();
  });
  document.getElementById("new-btn").addEventListener("click", function () { newGame(); });

  function doUndo() {
    var u = undo.pop(); if (!u) return;
    S.values[u.i] = u.v; S.notes[u.i] = u.n;
    if (u.peers) u.peers.forEach(function (p) { S.notes[p[0]] = p[1]; });
    sel = u.i; render(); save();
  }

  document.addEventListener("keydown", function (e) {
    if (!S || e.target.closest("input, select, textarea") || document.querySelector(".dialog.open")) return;
    var k = e.key;
    if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === "z") { e.preventDefault(); doUndo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[1-9]$/.test(k)) { input(+k); e.preventDefault(); }
    else if (k === "Backspace" || k === "Delete" || k === "0") { document.getElementById("erase-btn").click(); e.preventDefault(); }
    else if (k === "n" || k === "N") { notesMode = !notesMode; render(); }
    else if (k.indexOf("Arrow") === 0) {
      e.preventDefault();
      if (sel < 0) { select(40); return; }
      var r = ROW[sel], c = COL[sel];
      if (k === "ArrowUp") r = (r + 8) % 9; if (k === "ArrowDown") r = (r + 1) % 9;
      if (k === "ArrowLeft") c = (c + 8) % 9; if (k === "ArrowRight") c = (c + 1) % 9;
      select(r * 9 + c);
    }
  });

  // Recuperar partida guardada
  var saved = P.store("sudoku");
  if (saved && saved.values && !saved.won) {
    S = saved; diffSeg.set(S.diff); timer.reset(S.elapsed || 0); timer.start(); render();
  } else newGame("facil");
  window.addEventListener("pagehide", save);
  setInterval(save, 5000);

  // Para pruebas automáticas
  window.__sudoku = { state: function () { return S; }, solve: solve, generate: generate, select: select, input: input };
})();
