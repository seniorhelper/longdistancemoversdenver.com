/* Farhaul: what a broken or lost item could pay under the two interstate valuation options.
   Released value: 60 cents per pound per article (FMCSA; 49 CFR Part 375, Appendix A).
   Undeclared items worth more than $100 per pound: at most $100 per pound each (Surface Transportation Board).
   Minimum valuation level for full value protection: $6.00 per pound of shipment weight (Appendix A).
   Colorado in-state released value: lesser of 60 cents per pound or depreciated value (4 CCR 723-6-6608).
   Pure client-side; no network calls, nothing stored. */
(function () {
  "use strict";
  var root = document.getElementById("payout-tool");
  if (!root) { return; }
  var CENTS = 0.60, HIGH = 100, MIN_LB = 6, MAX_ITEMS = 25;
  var uid = 0, last = null, wrap = document.getElementById("dp-items");

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text !== undefined) { e.textContent = text; } return e; }
  function clear(n) { while (n.firstChild) { n.removeChild(n.firstChild); } }
  function num(v) { var s = String(v).replace(/[$,\s]/g, ""); if (s === "") { return null; } return /^\d*\.?\d+$|^\d+\.$/.test(s) ? parseFloat(s) : NaN; }
  function usd(n) { return "$" + n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
  function cents(n) { return Math.round((n + 1e-9) * 100) / 100; }

  function field(set, id, key, label, opt, help, attrs) {
    var d = el("div"), l = el("label", "", label); l.setAttribute("for", id);
    if (opt) { l.appendChild(document.createTextNode(" ")); l.appendChild(el("span", "opt", "(optional)")); }
    var i = el("input"); i.id = id; i.setAttribute("data-k", key); i.type = "text"; i.autocomplete = "off";
    Object.keys(attrs || {}).forEach(function (a) { i.setAttribute(a, attrs[a]); });
    d.appendChild(l); d.appendChild(i);
    if (help) { var h = el("span", "tt-help", help); h.id = id + "-h"; i.setAttribute("aria-describedby", h.id); d.appendChild(h); }
    set.appendChild(d); return i;
  }
  function renumber() {
    var sets = wrap.querySelectorAll(".mt-item");
    Array.prototype.forEach.call(sets, function (s, i) {
      s.querySelector("legend").textContent = "Item " + (i + 1);
      var rm = s.querySelector(".mt-remove"); rm.hidden = sets.length < 2; rm.setAttribute("aria-label", "Remove item " + (i + 1));
    });
    $("dp-add").disabled = sets.length >= MAX_ITEMS;
  }
  function addItem(focus) {
    if (wrap.children.length >= MAX_ITEMS) { return; }
    uid++;
    var s = el("fieldset", "mt-item"); s.appendChild(el("legend", "", "Item"));
    var g = el("div", "tt-grid"), p = "dp" + uid + "-", num0 = { inputmode: "decimal", maxlength: "12" };
    var nameI = field(g, p + "n", "name", "What is it?", false, "", { maxlength: "60", placeholder: "Television" });
    field(g, p + "w", "lb", "Weight in pounds", false, "", num0);
    field(g, p + "c", "cost", "Cost to replace it today", false, "Price of a similar new item, in dollars.", num0);
    field(g, p + "d", "dep", "What it is worth now", true, "Its value after age and wear. Only used for the Colorado in-state column.", num0);
    s.appendChild(g);
    var c = el("div", "mt-check"), cb = el("input"), cl = el("label", "", "I listed this in writing on the mover's shipping documents as a high-value item.");
    cb.type = "checkbox"; cb.id = p + "l"; cb.setAttribute("data-k", "listed"); cl.setAttribute("for", cb.id); c.appendChild(cb); c.appendChild(cl); s.appendChild(c);
    var rm = el("button", "mt-remove", "Remove this item"); rm.type = "button";
    rm.addEventListener("click", function () { s.remove(); renumber(); $("dp-add").focus(); });
    s.appendChild(rm); wrap.appendChild(s); renumber();
    if (focus) { nameI.focus(); }
  }

  function calc(items, ship) {
    var r = { rows: [], rv: 0, fvGross: 0, co: 0, coAll: true };
    items.forEach(function (it) {
      var rv = cents(Math.min(CENTS * it.lb, it.cost));
      var high = it.cost / it.lb > HIGH, fv = high && !it.listed ? cents(HIGH * it.lb) : it.cost;
      var co = it.dep === null ? null : cents(Math.min(CENTS * it.lb, it.dep));
      if (co === null) { r.coAll = false; } else { r.co += co; }
      r.rv += rv; r.fvGross += fv;
      r.rows.push({ name: it.name, lb: it.lb, cost: it.cost, rv: rv, fv: fv, co: co, high: high, listed: it.listed });
    });
    r.rv = cents(r.rv); r.fvGross = cents(r.fvGross); r.co = cents(r.co);
    r.floor = ship.lb ? cents(ship.lb * MIN_LB) : null;
    r.cap = ship.declared !== null ? ship.declared : r.floor;
    r.capped = r.cap !== null && r.fvGross > r.cap;
    r.ded = ship.ded || 0;
    r.fv = cents(Math.max(0, (r.capped ? r.cap : r.fvGross) - r.ded));
    return r;
  }

  function fail(text, input) { $("dp-msg").textContent = text; $("dp-out").hidden = true; $("dp-actions").hidden = true; last = null; if (input) { input.setAttribute("aria-invalid", "true"); input.focus({ preventScroll: true }); } if ($("dp-msg").scrollIntoView) { $("dp-msg").scrollIntoView({ block: "center" }); } return null; }
  function read() {
    $("dp-msg").textContent = "";
    Array.prototype.forEach.call(root.querySelectorAll("[aria-invalid]"), function (n) { n.removeAttribute("aria-invalid"); });
    var items = [], sets = wrap.querySelectorAll(".mt-item");
    for (var i = 0; i < sets.length; i++) {
      var get = function (k) { return sets[i].querySelector("[data-k=" + k + "]"); }, n = "Item " + (i + 1);
      var lb = num(get("lb").value), cost = num(get("cost").value), dep = num(get("dep").value);
      if (lb === null || isNaN(lb) || lb <= 0 || lb > 5000) { return fail(n + ": enter its weight in pounds, more than 0 and no more than 5,000.", get("lb")); }
      if (cost === null || isNaN(cost) || cost <= 0) { return fail(n + ": enter what a similar new one costs, in dollars.", get("cost")); }
      if (dep !== null && isNaN(dep)) { return fail(n + ": enter today's value as a plain dollar amount, or leave it blank.", get("dep")); }
      items.push({ name: get("name").value.trim() || n, lb: lb, cost: cost, dep: dep, listed: get("listed").checked });
    }
    var s = { lb: num($("dp-ship").value), declared: num($("dp-decl").value), ded: num($("dp-ded").value) };
    if (s.lb !== null && (isNaN(s.lb) || s.lb <= 0)) { return fail("Enter the shipment weight in pounds, or leave it blank.", $("dp-ship")); }
    if (s.declared !== null && (isNaN(s.declared) || s.declared <= 0)) { return fail("Enter the declared value as a dollar amount, or leave it blank.", $("dp-decl")); }
    if (s.ded !== null && isNaN(s.ded)) { return fail("Enter the deductible as a dollar amount, or leave it blank.", $("dp-ded")); }
    return { items: items, ship: s };
  }

  function run() {
    var inp = read(); if (!inp) { return; }
    var r = calc(inp.items, inp.ship), out = $("dp-out"); clear(out); out.hidden = false;
    out.appendChild(el("h3", "", "What the published formulas give"));
    var pair = el("div", "mt-pair");
    var a = el("div", "mt-box"); a.appendChild(el("strong", "", usd(r.rv))); a.appendChild(el("span", "", "Released value, at most")); pair.appendChild(a);
    var b = el("div", "mt-box b"); b.appendChild(el("strong", "", usd(r.fv))); b.appendChild(el("span", "", "Full value protection, designed to cover up to")); pair.appendChild(b);
    out.appendChild(pair);
    var tw = el("div", "table-wrap"), t = el("table"), th = el("thead"), hr = el("tr"), tb = el("tbody");
    ["Item", "Released value", "Full value", "Colorado in-state released value"].forEach(function (h) { hr.appendChild(el("th", "", h)); });
    th.appendChild(hr); t.appendChild(th);
    r.rows.forEach(function (x) {
      var tr = el("tr");
      tr.appendChild(el("td", "", x.name + " (" + x.lb.toLocaleString("en-US") + " lb, " + usd(x.cost) + ")"));
      tr.appendChild(el("td", "", usd(x.rv))); tr.appendChild(el("td", "", usd(x.fv)));
      tr.appendChild(el("td", "", x.co === null ? "Needs today's value" : usd(x.co))); tb.appendChild(tr);
    });
    t.appendChild(tb); tw.appendChild(t); out.appendChild(tw);
    var ul = el("ul"); function note(s) { ul.appendChild(el("li", "", s)); }
    r.rows.forEach(function (x) {
      if (CENTS * x.lb > x.cost) { note(x.name + ": 60 cents a pound comes to more than the item costs, so the tool stops at its cost."); }
      if (x.high && !x.listed) { note(x.name + " is worth more than $100 a pound and is not marked as listed, so full value stops at $100 × " + x.lb.toLocaleString("en-US") + " lb = " + usd(x.fv) + "."); }
      if (x.high && x.listed) { note(x.name + " is worth more than $100 a pound. The full figure depends on it being listed in writing, so keep a copy of that page."); }
    });
    if (inp.ship.lb) { note("Minimum valuation level, example arithmetic: " + inp.ship.lb.toLocaleString("en-US") + " lb × $6.00 = " + usd(r.floor) + ". A mover may set a higher minimum."); }
    if (inp.ship.declared !== null && r.floor !== null && inp.ship.declared < r.floor) { note("The declared value you entered is below that $6.00-a-pound level. Check the figure on your estimate."); }
    if (r.capped) { note("Your items add up to " + usd(r.fvGross) + ", more than the " + (inp.ship.declared !== null ? "declared value" : "minimum level") + " of " + usd(r.cap) + ", so the total stops there."); }
    if (r.ded) { note("Deductible taken off full value once: " + usd(r.ded) + ". Your mover's tariff says exactly how its deductible works."); }
    if (ul.children.length) { out.appendChild(ul); }
    out.appendChild(el("p", "wt-small", "This shows the published formulas, not what any mover will pay. The valuation option on your signed bill of lading controls. Under full value protection the mover chooses whether to repair, replace or pay."));
    last = { r: r, ship: inp.ship }; $("dp-actions").hidden = false; $("dp-sent").hidden = true; out.focus();
  }

  addItem(false);
  $("dp-add").addEventListener("click", function () { addItem(true); });
  root.addEventListener("submit", function (e) { e.preventDefault(); run(); });
  $("dp-reset").addEventListener("click", function () {
    clear(wrap); addItem(false); ["dp-ship", "dp-decl", "dp-ded"].forEach(function (i) { $(i).value = ""; });
    $("dp-msg").textContent = ""; $("dp-out").hidden = true; $("dp-actions").hidden = true; last = null;
  });
  $("dp-print").addEventListener("click", function () { document.documentElement.classList.add("mt-print"); window.print(); });
  window.addEventListener("afterprint", function () { document.documentElement.classList.remove("mt-print"); });
  $("dp-send").addEventListener("click", function () {
    if (!last) { return; }
    var high = last.r.rows.filter(function (x) { return x.high; }).length;
    var note = ("Please quote full value protection as its own line, with the declared value and each deductible choice." + (last.ship.lb ? " Shipment about " + Math.round(last.ship.lb).toLocaleString("en-US") + " lbs." : "") + (high ? " I have " + high + " item" + (high === 1 ? "" : "s") + " worth more than $100 per pound to declare." : "")).slice(0, 500);
    var form = document.querySelector("form[data-lead]"); if (!form) { return; }
    var n = form.elements.notes; if (n) { n.value = n.value ? (n.value + " | " + note).slice(0, 600) : note; }
    var card = $("quote"); if (card && card.scrollIntoView) { card.scrollIntoView({ behavior: "smooth", block: "start" }); }
    var nm = form.elements.name; if (nm) { setTimeout(function () { nm.focus({ preventScroll: true }); }, 400); }
    $("dp-sent").hidden = false;
  });
})();
