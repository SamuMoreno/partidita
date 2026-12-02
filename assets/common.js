/* Partidita: utilidades compartidas por todos los juegos */
window.P = (function () {
  "use strict";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function store(key, value) {
    try {
      if (value === undefined) { var v = localStorage.getItem("partidita:" + key); return v ? JSON.parse(v) : null; }
      if (value === null) localStorage.removeItem("partidita:" + key);
      else localStorage.setItem("partidita:" + key, JSON.stringify(value));
    } catch (e) { return null; }
  }

  function time(s) {
    s = Math.max(0, Math.floor(s));
    var m = Math.floor(s / 60), r = s % 60;
    return (m < 10 ? "0" : "") + m + ":" + (r < 10 ? "0" : "") + r;
  }

  // Cronómetro que se pausa si la pestaña no está visible
  function Timer(onTick) {
    this.elapsed = 0; this.running = false; this.onTick = onTick; this._last = 0; this._id = null;
    var self = this;
    document.addEventListener("visibilitychange", function () {
      if (document.hidden && self.running) { self._acc(); clearInterval(self._id); self._id = null; }
      else if (!document.hidden && self.running && !self._id) { self._last = Date.now(); self._loop(); }
    });
  }
  Timer.prototype._acc = function () { var n = Date.now(); this.elapsed += (n - this._last) / 1000; this._last = n; };
  Timer.prototype._loop = function () { var s = this; this._id = setInterval(function () { s._acc(); s.onTick(s.elapsed); }, 250); };
  Timer.prototype.start = function () { if (this.running) return; this.running = true; this._last = Date.now(); this._loop(); };
  Timer.prototype.stop = function () { if (!this.running) return; this._acc(); this.running = false; clearInterval(this._id); this._id = null; this.onTick(this.elapsed); };
  Timer.prototype.reset = function (v) { this.stop(); this.elapsed = v || 0; this.onTick(this.elapsed); };

  // Diálogo de fin de partida
  var dlg, lastFocus;
  function dialog(opts) {
    if (!dlg) {
      dlg = document.createElement("div");
      dlg.className = "dialog";
      dlg.setAttribute("role", "dialog");
      dlg.setAttribute("aria-modal", "true");
      dlg.setAttribute("aria-labelledby", "dlg-title");
      dlg.innerHTML = '<div class="dialog-card">' +
        '<svg class="medal" viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="38" fill="#f7b733"/><circle cx="42" cy="42" r="29" fill="#ffd36e"/>' +
        '<path d="M42 25l5 10.5 11.5 1.6-8.3 8 2 11.4L42 51l-10.2 5.5 2-11.4-8.3-8 11.5-1.6z" fill="#fff"/><circle cx="42" cy="42" r="38" fill="none" stroke="#d99a16" stroke-width="3"/></svg>' +
        '<h2 id="dlg-title"></h2><p class="dlg-text"></p><div class="dialog-stats"></div><div class="row"></div></div>';
      document.body.appendChild(dlg);
      dlg.addEventListener("click", function (e) { if (e.target === dlg) close(); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape" && dlg.classList.contains("open")) close(); });
    }
    lastFocus = document.activeElement;
    dlg.querySelector(".medal").style.display = opts.medal === false ? "none" : "";
    dlg.querySelector("h2").textContent = opts.title;
    dlg.querySelector(".dlg-text").textContent = opts.text || "";
    var st = dlg.querySelector(".dialog-stats");
    st.innerHTML = "";
    (opts.stats || []).forEach(function (s) {
      var d = document.createElement("div"), sm = document.createElement("small"), b = document.createElement("b");
      sm.textContent = s[0]; b.textContent = s[1]; d.appendChild(sm); d.appendChild(b); st.appendChild(d);
    });
    var row = dlg.querySelector(".row");
    row.innerHTML = "";
    (opts.actions || []).forEach(function (a, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "btn" + (i ? " light" : ""); b.textContent = a.label;
      b.addEventListener("click", function () { close(); if (a.run) a.run(); });
      row.appendChild(b);
    });
    requestAnimationFrame(function () { dlg.classList.add("open"); var f = row.querySelector("button"); if (f) f.focus(); });
    if (opts.confetti !== false) confetti();
  }
  function close() { if (!dlg) return; dlg.classList.remove("open"); if (lastFocus && lastFocus.focus) lastFocus.focus(); }

  // Confeti ligero en canvas, una sola ráfaga
  function confetti() {
    if (reduce) return;
    var c = document.createElement("canvas"); c.className = "confetti"; document.body.appendChild(c);
    var ctx = c.getContext("2d"), dpr = Math.min(2, window.devicePixelRatio || 1);
    var W = c.width = innerWidth * dpr, H = c.height = innerHeight * dpr;
    var colors = ["#f25c3b", "#f7b733", "#5fbfa6", "#ffffff", "#2f6fdb"], ps = [];
    for (var i = 0; i < 140; i++) {
      ps.push({ x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.42, vx: (Math.random() - 0.5) * 16 * dpr, vy: (-Math.random() * 15 - 6) * dpr,
        r: (4 + Math.random() * 5) * dpr, a: Math.random() * 6.28, va: (Math.random() - 0.5) * 0.3, c: colors[i % colors.length] });
    }
    var t0 = performance.now();
    (function frame(t) {
      var k = (t - t0) / 1000;
      ctx.clearRect(0, 0, W, H);
      ps.forEach(function (p) {
        p.vy += 0.42 * dpr; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.globalAlpha = Math.max(0, 1 - k / 2.4);
        ctx.fillStyle = p.c; ctx.fillRect(-p.r, -p.r * 0.45, p.r * 2, p.r * 0.9); ctx.restore();
      });
      if (k < 2.4) requestAnimationFrame(frame); else c.remove();
    })(t0);
  }

  function seg(root, onChange) {
    var bs = Array.prototype.slice.call(root.querySelectorAll("button"));
    bs.forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.getAttribute("aria-pressed") === "true") return;
        bs.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        onChange(b.dataset.v);
      });
    });
    return {
      get: function () { var a = bs.filter(function (b) { return b.getAttribute("aria-pressed") === "true"; })[0]; return a && a.dataset.v; },
      set: function (v) { bs.forEach(function (x) { x.setAttribute("aria-pressed", String(x.dataset.v === v)); }); }
    };
  }

  var y = document.querySelector("[data-year]");
  if (y) y.textContent = new Date().getFullYear();

  return { store: store, time: time, Timer: Timer, dialog: dialog, confetti: confetti, seg: seg, reduce: reduce };
})();
