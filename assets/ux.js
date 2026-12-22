/* Page helpers, v1.1 (2026-12-22). No network calls, nothing stored, nothing sent.
   1. Keeps the page out of other sites' frames.
   2. "On this page" list built from the article's headings.
   3. Phone-only action bar (call + quote) once the reader scrolls past the form.
   4. Charts drawn from the page's own data tables: <table data-chart="hbar|col" data-cols="1[,2]">.
      The table stays on the page as the readable source of every number.
   5. Count-up for .ux-stats figures and a back-to-top button. */
(function () {
  "use strict";
  var doc = document, win = window;
  try { if (win.top !== win.self) { win.top.location = win.self.location.href; } } catch (e) { doc.documentElement.hidden = true; }

  var calm = win.matchMedia && win.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function el(tag, cls, text) { var e = doc.createElement(tag); if (cls) { e.className = cls; } if (text != null) { e.textContent = text; } return e; }
  function slug(t) { return String(t).toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "section"; }
  function num(t) {
    var s = String(t).replace(/\u2212|\u2013/g, "-").replace(/[^0-9.\-]/g, "");
    var v = parseFloat(s);
    return isFinite(v) ? v : null;
  }
  function onView(node, fn) {
    if (calm || !("IntersectionObserver" in win)) { fn(); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { io.disconnect(); fn(); } });
    }, { threshold: 0.25 });
    io.observe(node);
  }

  /* 2. On this page */
  (function () {
    var art = doc.querySelector("article.prose");
    if (!art || art.hasAttribute("data-no-toc")) { return; }
    var hs = Array.prototype.filter.call(art.querySelectorAll("h2"), function (h) { return !h.closest("[data-chart],.ux-chart,form"); });
    if (hs.length < 5) { return; }
    var used = {};
    Array.prototype.forEach.call(doc.querySelectorAll("[id]"), function (n) { used[n.id] = 1; });
    var box = el("details", "ux-toc"), sum = el("summary", "", "On this page"), ol = el("ol");
    hs.forEach(function (h) {
      if (!h.id) { var b = slug(h.textContent), id = b, i = 2; while (used[id]) { id = b + "-" + i++; } used[id] = 1; h.id = id; }
      var li = el("li"), a = el("a", "", h.textContent.trim()); a.href = "#" + h.id; li.appendChild(a); ol.appendChild(li);
    });
    box.appendChild(sum); box.appendChild(ol);
    if (win.innerWidth >= 900) { box.open = true; }
    var after = art.querySelector(".reviewed");
    if (after && after.parentNode === art) { art.insertBefore(box, after.nextSibling); } else { art.insertBefore(box, art.firstChild); }
  })();

  /* 3. Phone action bar */
  (function () {
    var phone = doc.documentElement.getAttribute("data-phone");
    var quote = doc.getElementById("quote");
    if (!phone) { return; }
    var bar = el("div", "ux-bar"); bar.setAttribute("role", "region"); bar.setAttribute("aria-label", "Quick contact");
    var call = el("a", "btn call", "Call now"); call.setAttribute("aria-label", "Call " + phone); call.href = "tel:+1" + phone.replace(/\D/g, "").replace(/^1/, "");
    bar.appendChild(call);
    var q = el("a", "btn go", "Free quotes"); q.href = quote ? "#quote" : "/#quote"; bar.appendChild(q);
    bar.hidden = true; doc.body.appendChild(bar);
    var formSeen = false, typing = false, shown = false;
    function draw() {
      var want = win.innerWidth < 760 && win.pageYOffset > 520 && !formSeen && !typing;
      if (want === shown) { return; }
      shown = want; bar.hidden = !want; doc.body.classList.toggle("ux-bar-on", want);
    }
    if (quote && "IntersectionObserver" in win) {
      new IntersectionObserver(function (es) { es.forEach(function (en) { formSeen = en.isIntersecting; }); draw(); }, { threshold: 0.05 }).observe(quote);
    }
    doc.addEventListener("focusin", function (e) { typing = !!(e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)); draw(); });
    doc.addEventListener("focusout", function () { typing = false; draw(); });
    win.addEventListener("scroll", draw, { passive: true }); win.addEventListener("resize", draw); draw();
  })();

  /* 4. Charts from tables */
  Array.prototype.forEach.call(doc.querySelectorAll("table[data-chart]"), function (table) {
    var kind = table.getAttribute("data-chart");
    var cols = (table.getAttribute("data-cols") || "1").split(",").map(function (c) { return parseInt(c, 10); }).filter(function (c) { return c > 0; });
    var heads = table.tHead ? table.tHead.rows[0].cells : [];
    var rows = [];
    Array.prototype.forEach.call(table.tBodies[0] ? table.tBodies[0].rows : [], function (tr) {
      if (tr.hasAttribute("data-skip")) { return; }
      var vals = cols.map(function (c) { var cell = tr.cells[c]; return cell ? { v: num(cell.textContent), t: cell.textContent.trim() } : { v: null, t: "" }; });
      if (vals.every(function (x) { return x.v === null; })) { return; }
      rows.push({ label: tr.cells[0].textContent.trim(), vals: vals, flag: tr.getAttribute("data-flag") || "" });
    });
    if (!rows.length) { return; }
    var all = []; rows.forEach(function (r) { r.vals.forEach(function (x) { if (x.v !== null) { all.push(x.v); } }); });
    var max = Math.max.apply(null, all.concat([0])), min = Math.min.apply(null, all.concat([0]));
    var span = (max - min) || 1, zero = -min / span * 100;
    var cap = table.caption ? table.caption.textContent.trim() : (table.getAttribute("aria-label") || "Chart");
    var fig = el("figure", "ux-chart ux-" + (kind === "col" && min >= 0 ? "col" : "hbar"));
    fig.setAttribute("role", "img");
    fig.setAttribute("aria-label", cap + ". Chart of the figures in the table that follows.");
    fig.appendChild(el("figcaption", "", cap));
    if (cols.length > 1) {
      var key = el("ul", "ux-key"); key.setAttribute("aria-hidden", "true");
      cols.forEach(function (c, i) { var li = el("li", "s" + i, heads[c] ? heads[c].textContent.trim() : "Series " + (i + 1)); key.appendChild(li); });
      fig.appendChild(key);
    }
    var body = el("div", fig.className.indexOf("ux-col") > -1 ? "ux-cols" : "ux-rows"); body.setAttribute("aria-hidden", "true");
    rows.forEach(function (r) {
      if (body.className === "ux-cols") {
        var x = r.vals[0], c = el("div", "ux-colitem" + (r.flag ? " flag" : "")), tk = el("span", "ux-ctrack");
        tk.appendChild(el("span", "ux-cval", x.t));
        var cb = el("span", "ux-cbar"); cb.style.setProperty("--hn", Math.max(0.01, x.v / (max || 1)).toFixed(4)); tk.appendChild(cb);
        c.appendChild(tk); c.appendChild(el("span", "ux-clab", r.label)); body.appendChild(c);
      } else {
        var row = el("div", "ux-row" + (r.flag ? " flag" : ""));
        row.appendChild(el("span", "ux-lab", r.label));
        var lines = el("span", "ux-lines");
        r.vals.forEach(function (x, i) {
          if (x.v === null) { return; }
          var line = el("span", "ux-line s" + i + (x.v < 0 ? " neg" : ""));
          var track = el("span", "ux-track"), b = el("span", "ux-b");
          var w = Math.abs(x.v) / span * 100, left = x.v < 0 ? zero - w : zero;
          b.style.setProperty("--l", left.toFixed(2) + "%"); b.style.setProperty("--w", Math.max(0.6, w).toFixed(2) + "%");
          track.appendChild(b);
          if (min < 0) { var ax = el("span", "ux-zero"); ax.style.setProperty("--l", zero.toFixed(2) + "%"); track.appendChild(ax); }
          line.appendChild(track); line.appendChild(el("span", "ux-val", x.t)); lines.appendChild(line);
        });
        row.appendChild(lines); body.appendChild(row);
      }
    });
    fig.appendChild(body);
    table.classList.add("ux-charted");
    var host = table.closest(".table-wrap") || table;
    host.parentNode.insertBefore(fig, host);
    onView(fig, function () { fig.classList.add("in"); });
  });

  /* 5. Count-up figures and back to top */
  Array.prototype.forEach.call(doc.querySelectorAll(".ux-stats [data-count]"), function (n) {
    var end = num(n.getAttribute("data-count")), final = n.textContent;
    if (end === null || calm) { return; }
    var pre = (final.match(/^[^0-9\-\u2212]*/) || [""])[0], post = (final.match(/[^0-9.,]*$/) || [""])[0];
    var dec = (String(n.getAttribute("data-count")).split(".")[1] || "").length;
    var neg = /^\s*[^0-9]*[\-\u2212]/.test(final);
    onView(n, function () {
      var t0 = null, dur = 900;
      function step(ts) {
        if (t0 === null) { t0 = ts; }
        var k = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        var v = Math.abs(end) * e;
        n.textContent = k === 1 ? final : pre.replace(/[\-\u2212]/, "") + (neg ? "\u2212" : "") + v.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + post;
        if (k < 1) { win.requestAnimationFrame(step); }
      }
      win.requestAnimationFrame(step);
    });
  });
  (function () {
    var b = el("button", "ux-top", "\u2191"); b.type = "button"; b.setAttribute("aria-label", "Back to top"); b.hidden = true;
    doc.body.appendChild(b);
    b.addEventListener("click", function () { win.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); var m = doc.getElementById("main"); if (m) { m.setAttribute("tabindex", "-1"); m.focus({ preventScroll: true }); } });
    win.addEventListener("scroll", function () { b.hidden = win.pageYOffset < 1400; }, { passive: true });
  })();
})();
