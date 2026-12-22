/* Farhaul: total cost of four ways to move out of state, from the visitor's own quotes.
   No built-in prices. The only starting figure is 8 miles per gallon, the low end of the 8 to 10 mpg
   U-Haul publishes for its 26-foot truck, and it can be edited. 110 percent rule: 49 CFR Part 375,
   Appendix A. Pure client-side; no network calls, nothing stored. */
(function () {
  "use strict";
  var root = document.getElementById("method-tool");
  if (!root) { return; }
  var last = null;
  var LEFT = {
    truck: "Not in this total: your days of driving, loading and unloading, the risk of driving a large truck, and any damage your coverage excludes.",
    box: "Not in this total: your packing and loading time, extra rental days if dates slip, and any loss the container contract does not cover.",
    freight: "Not in this total: your packing and loading time, fees if you use more space than you booked, and any loss the contract does not cover.",
    full: "Not in this total: your time packing whatever you pack yourself, tips if you choose to give them, and items you add after the estimate."
  };
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text !== undefined) { e.textContent = text; } return e; }
  function clear(n) { while (n.firstChild) { n.removeChild(n.firstChild); } }
  function usd(n) { return "$" + Math.round(n).toLocaleString("en-US"); }
  function Bad(id, text) { this.id = id; this.text = text; }
  function val(id) {
    var s = $(id).value.replace(/[$,\s]/g, ""); if (s === "") { return 0; }
    var lab = root.querySelector("label[for=" + id + "]").firstChild.textContent.trim();
    if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) { throw new Bad(id, lab + ": enter a plain number, or leave it blank."); }
    var v = parseFloat(s); if (v > 1000000) { throw new Bad(id, lab + ": that number looks too large. Check it."); }
    return v;
  }
  function calc() {
    var trip = val("mc-trip"), M = [];
    function method(key, name, quote, lines) {
      if (!quote) { return; }
      lines = lines.filter(function (l) { return l[1] > 0; });
      M.push({ key: key, name: name, lines: lines, total: lines.reduce(function (a, l) { return a + l[1]; }, 0) });
    }
    var q = val("mc-tq"), mi = val("mc-mi"), mpg = val("mc-mpg"), gas = val("mc-gas"), fuel = 0, nights = val("mc-nights"), rate = val("mc-rate");
    var t = [["Truck rental", q], ["Lodging, " + nights + " night" + (nights === 1 ? "" : "s") + " × " + usd(rate), nights * rate], ["Tolls and parking", val("mc-toll")], ["Hired loading and unloading help", val("mc-thelp")], ["Damage coverage", val("mc-tcov")], ["Towing or shipping your car, dollies, pads, other", val("mc-tother")]];
    if (q) {
      if (!mi) { throw new Bad("mc-mi", "Enter the miles for the rental truck, so fuel is counted."); }
      if (!mpg) { throw new Bad("mc-mpg", "Enter miles per gallon above zero."); }
      if (!gas) { throw new Bad("mc-gas", "Enter a fuel price per gallon, so fuel is counted."); }
      fuel = mi / mpg * gas; t.splice(1, 0, ["Fuel, " + Math.round(mi / mpg).toLocaleString("en-US") + " gallons", fuel]);
    }
    method("truck", "Rental truck", q, t);
    var own = ["Your household's own trip", trip];
    var b = val("mc-bq"); method("box", "Portable container", b, [["Container quote", b], ["Hired loading and unloading help", val("mc-bhelp")], ["Coverage, permits, extra days, other", val("mc-bother")], own]);
    var f = val("mc-fq"); method("freight", "Freight trailer, you load", f, [["Freight quote", f], ["Hired loading and unloading help", val("mc-fhelp")], ["Coverage and other", val("mc-fother")], own]);
    var s = val("mc-sq"); method("full", "Full-service mover", s, [["Written estimate", s], ["Valuation upgrade", val("mc-sval")], ["Packing, storage, other extras not in the estimate", val("mc-sother")], own]);
    return { methods: M, est: s, kind: $("mc-skind").value, trip: trip };
  }
  function seeMsg() { var m = $("mc-msg"); $("mc-out").hidden = true; $("mc-actions").hidden = true; last = null; if (m.scrollIntoView) { m.scrollIntoView({ block: "center" }); } }
  function run() {
    $("mc-msg").textContent = ""; Array.prototype.forEach.call(root.querySelectorAll("[aria-invalid]"), function (n) { n.removeAttribute("aria-invalid"); });
    var r;
    try { r = calc(); } catch (e) { if (!(e instanceof Bad)) { throw e; } $("mc-msg").textContent = e.text; $(e.id).setAttribute("aria-invalid", "true"); $(e.id).focus({ preventScroll: true }); seeMsg(); return; }
    if (!r.methods.length) { $("mc-msg").textContent = "Enter at least one quote. Leave out any method you are not considering."; $("mc-tq").focus({ preventScroll: true }); seeMsg(); return; }
    var out = $("mc-out"); clear(out); out.hidden = false;
    var sorted = r.methods.slice().sort(function (a, b) { return a.total - b.total; }), low = sorted[0], max = sorted[sorted.length - 1].total;
    out.appendChild(el("h3", "", sorted.length > 1 ? "Lowest total: " + low.name + ", " + usd(low.total) : low.name + ": " + usd(low.total)));
    if (sorted.length < 2) { out.appendChild(el("p", "", "Add a second quote to compare. One total on its own does not tell you much.")); }
    sorted.forEach(function (m) {
      var c = el("div", "mt-m" + (m === low && sorted.length > 1 ? " low" : "")), h = el("h4"); h.appendChild(el("span", "", m.name)); h.appendChild(el("b", "", usd(m.total))); c.appendChild(h);
      var tr = el("span", "mt-track"), i = el("i"); tr.setAttribute("aria-hidden", "true"); i.style.setProperty("--w", (m.total / max * 100).toFixed(1) + "%"); tr.appendChild(i); c.appendChild(tr);
      if (m !== low) { c.appendChild(el("p", "", usd(m.total - low.total) + " more than the lowest total.")); }
      var dl = el("dl"); m.lines.forEach(function (l) { dl.appendChild(el("dt", "", l[0])); dl.appendChild(el("dd", "", usd(l[1]))); }); c.appendChild(dl);
      if (m.key === "full" && r.kind === "non") { c.appendChild(el("p", "", "Non-binding: the final price can go above the estimate. The most the mover can require at delivery for the listed goods and services is 110 percent, " + usd(r.est * 1.1) + ". Any balance is billed later.")); }
      if (m.key === "full" && r.kind === "bind") { c.appendChild(el("p", "", "Binding: the price holds for the goods and services listed. Anything you add can change it.")); }
      c.appendChild(el("p", "", LEFT[m.key])); out.appendChild(c);
    });
    if (!r.trip && r.methods.some(function (m) { return m.key !== "truck"; }) && r.methods.some(function (m) { return m.key === "truck"; })) { out.appendChild(el("p", "tt-warn", "You left your household's own trip blank. The rental total includes a drive; the others do not yet, so they look a little low.")); }
    last = r; $("mc-actions").hidden = false; $("mc-sent").hidden = true; out.focus();
  }
  root.addEventListener("submit", function (e) { e.preventDefault(); run(); });
  $("mc-reset").addEventListener("click", function () { root.reset(); $("mc-msg").textContent = ""; $("mc-out").hidden = true; $("mc-actions").hidden = true; last = null; });
  $("mc-print").addEventListener("click", function () { document.documentElement.classList.add("mt-print"); window.print(); });
  window.addEventListener("afterprint", function () { document.documentElement.classList.remove("mt-print"); });
  $("mc-send").addEventListener("click", function () {
    if (!last) { return; }
    var others = last.methods.filter(function (m) { return m.key !== "full"; }).map(function (m) { return m.name.toLowerCase().replace(/,.*/, ""); });
    var note = "I am comparing total cost" + (others.length ? " with: " + others.join(", ") : "") + ". Please give a binding or not-to-exceed price if you can, and list valuation, packing and storage as separate lines.";
    var form = document.querySelector("form[data-lead]"); if (!form) { return; }
    var n = form.elements.notes; if (n) { n.value = n.value ? (n.value + " | " + note).slice(0, 600) : note; }
    var card = $("quote"); if (card && card.scrollIntoView) { card.scrollIntoView({ behavior: "smooth", block: "start" }); }
    var nm = form.elements.name; if (nm) { setTimeout(function () { nm.focus({ preventScroll: true }); }, 400); }
    $("mc-sent").hidden = false;
  });
})();
