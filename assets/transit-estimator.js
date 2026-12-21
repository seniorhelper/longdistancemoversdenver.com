/* Farhaul: interstate transit-time estimator from Denver.
   Benchmark = maximum transit days in the GSA Household Goods Tender of Service
   (edition effective Nov 1, 2023, section 10.2.1, interstate). Counted in calendar days
   from the day loading is completed; a last day on a weekend or federal holiday moves to
   the next federal business day. Pure client-side; no network calls. */
(function () {
  "use strict";
  var root = document.getElementById("transit-tool");
  if (!root) { return; }

  /* [upper mileage, days for 0-999, 1000-1999, 2000-3999, 4000-7999, 8000+ lbs] */
  var TABLE = [
    [250, 8, 7, 6, 5, 4], [500, 9, 9, 7, 6, 5], [750, 11, 10, 9, 8, 7], [1000, 13, 11, 9, 9, 8],
    [1250, 14, 12, 10, 9, 9], [1500, 15, 13, 11, 10, 9], [1750, 16, 14, 12, 11, 10], [2000, 17, 15, 13, 12, 11],
    [2250, 18, 16, 14, 13, 12], [2500, 18, 17, 15, 14, 13], [2750, 19, 18, 16, 15, 14], [3000, 20, 18, 17, 16, 15],
    [3250, 21, 19, 18, 17, 16]
  ];
  var BANDS = ["under 1,000 lbs", "1,000 to 1,999 lbs", "2,000 to 3,999 lbs", "4,000 to 7,999 lbs", "8,000 lbs and over"];

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text !== undefined) { e.textContent = text; } return e; }
  function clear(n) { while (n.firstChild) { n.removeChild(n.firstChild); } }
  function ymd(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function nice(d) { return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }); }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }

  /* US federal holidays (5 U.S.C. 6103), with Saturday/Sunday observance shifts */
  function nthWeekday(y, m, wd, n) { var d = new Date(y, m, 1); var off = (wd - d.getDay() + 7) % 7; return new Date(y, m, 1 + off + 7 * (n - 1)); }
  function lastWeekday(y, m, wd) { var d = new Date(y, m + 1, 0); var off = (d.getDay() - wd + 7) % 7; return new Date(y, m, d.getDate() - off); }
  function observed(d) { var w = d.getDay(); return w === 6 ? addDays(d, -1) : w === 0 ? addDays(d, 1) : d; }
  var holCache = {};
  function holidays(y) {
    if (holCache[y]) { return holCache[y]; }
    var list = [
      observed(new Date(y, 0, 1)), nthWeekday(y, 0, 1, 3), nthWeekday(y, 1, 1, 3), lastWeekday(y, 4, 1),
      observed(new Date(y, 5, 19)), observed(new Date(y, 6, 4)), nthWeekday(y, 8, 1, 1), nthWeekday(y, 9, 1, 2),
      observed(new Date(y, 10, 11)), nthWeekday(y, 10, 4, 4), observed(new Date(y, 11, 25)),
      observed(new Date(y + 1, 0, 1))
    ];
    var set = {}; list.forEach(function (d) { set[ymd(d)] = true; });
    holCache[y] = set; return set;
  }
  function isBusiness(d) { var w = d.getDay(); return w !== 0 && w !== 6 && !holidays(d.getFullYear())[ymd(d)]; }
  function businessDaysBetween(a, b) { /* business days after a, up to and including b */
    var n = 0, d = addDays(a, 1); while (d <= b) { if (isBusiness(d)) { n++; } d = addDays(d, 1); } return n;
  }

  function row(miles) { for (var i = 0; i < TABLE.length; i++) { if (miles <= TABLE[i][0]) { return TABLE[i]; } } return null; }

  var preset = $("tt-dest"), miles = $("tt-miles");
  preset.addEventListener("change", function () { if (preset.value) { miles.value = preset.value; } });
  miles.addEventListener("input", function () { preset.value = ""; });

  function bar(out, days, extra) {
    var wrap = el("div", "tt-bar"); wrap.setAttribute("aria-hidden", "true");
    var total = days + extra;
    for (var i = 1; i <= total; i++) {
      var c = el("span", i <= days ? "tt-d" : "tt-x");
      wrap.appendChild(c);
    }
    out.appendChild(wrap);
  }

  function run() {
    var msg = $("tt-msg"); msg.textContent = "";
    var m = parseInt(String(miles.value).replace(/[^\d]/g, ""), 10);
    if (!m || m < 1) { msg.textContent = "Enter the miles from Denver, or pick a city from the list."; miles.focus(); return; }
    var r = row(m);
    if (!r) { msg.textContent = "The benchmark table on this tool stops at 3,250 miles. For longer moves, ask each mover for its written delivery spread."; return; }
    var band = $("tt-weight").value;
    var lv = $("tt-load").value;
    var load = lv ? new Date(lv + "T12:00:00") : null;
    var out = $("tt-out"); clear(out); out.hidden = false;
    var lo = r[0] === 250 ? 1 : TABLE[TABLE.indexOf(r) - 1][0] + 1;
    out.appendChild(el("h3", "", "About " + m.toLocaleString("en-US") + " miles from Denver"));
    out.appendChild(el("p", "tt-band", "Benchmark row: " + lo.toLocaleString("en-US") + " to " + r[0].toLocaleString("en-US") + " miles."));

    if (band === "") {
      var tbl = el("table", "tt-table"); var th = el("tr");
      ["Shipment weight", "Benchmark max transit"].forEach(function (h) { th.appendChild(el("th", "", h)); });
      var thead = el("thead"); thead.appendChild(th); tbl.appendChild(thead);
      var tb = el("tbody");
      BANDS.forEach(function (b, i) { var tr = el("tr"); tr.appendChild(el("td", "", b)); tr.appendChild(el("td", "", r[i + 1] + " days")); tb.appendChild(tr); });
      tbl.appendChild(tb);
      var tw = el("div", "table-wrap"); tw.appendChild(tbl); out.appendChild(tw);
      out.appendChild(el("p", "", "Your written estimate shows the estimated weight. Pick that band above to get dates."));
      lastResult = { miles: m, band: "weight not set", days: r[1] + " to " + r[5], date: null };
      $("tt-actions").hidden = false;
      return;
    }
    var idx = parseInt(band, 10), days = r[idx + 1];
    var big = el("p", "tt-big"); big.appendChild(el("strong", "", days + " calendar days"));
    big.appendChild(document.createTextNode(" benchmark for " + BANDS[idx] + "."));
    out.appendChild(big);
    lastResult = { miles: m, band: BANDS[idx], days: String(days), date: null };

    if (load) {
      var raw = addDays(load, days), end = raw, shifted = 0;
      while (!isBusiness(end)) { end = addDays(end, 1); shifted++; }
      bar(out, days, shifted);
      var dl = el("dl", "tt-dates");
      function pair(k, v) { dl.appendChild(el("dt", "", k)); dl.appendChild(el("dd", "", v)); }
      pair("Loading finished", nice(load));
      pair("Day 1 of transit", nice(addDays(load, 1)));
      pair("Benchmark last day", nice(end) + (shifted ? " (moved past a weekend or federal holiday)" : ""));
      out.appendChild(dl);
      lastResult.date = ymd(end);
      var today = new Date(); today = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      if (load > today) {
        var bd = businessDaysBetween(today, load);
        if (bd < 5) {
          out.appendChild(el("p", "tt-warn", "Booking with " + bd + " business day" + (bd === 1 ? "" : "s") + " of notice before pickup. Under the GSA rules, each day short of five adds a business day to the allowed transit time, so expect a longer spread on a rushed booking."));
        }
      }
      var ul = el("ul", "checklist");
      ["Ask every mover for its pickup and delivery spread in writing; it goes on the bill of lading.",
       "Compare the last day of each spread with " + nice(end) + ". A much later date is worth a question; an earlier one may cost extra (expedited or guaranteed service).",
       "Plan to reach the new address before the window opens, or name someone who can accept delivery.",
       "Keep your phone on: the driver owes you at least 24 hours' notice before delivery, not counting weekends and federal holidays."
      ].forEach(function (t) { ul.appendChild(el("li", "", t)); });
      out.appendChild(ul);
    } else {
      out.appendChild(el("p", "", "Add the date loading should finish to see the benchmark last day on a calendar."));
    }
    $("tt-actions").hidden = false;
    out.focus();
  }
  var lastResult = null;
  $("tt-run").addEventListener("click", run);
  root.addEventListener("submit", function (e) { e.preventDefault(); run(); });

  $("tt-send").addEventListener("click", function () {
    if (!lastResult) { run(); }
    if (!lastResult) { return; }
    var dest = preset.value ? preset.options[preset.selectedIndex].text.replace(/\s*\(.*$/, "") : "";
    var note = "Transit check: Denver to " + (dest || "about " + lastResult.miles + " miles") + "; " + lastResult.band +
      "; federal GSA benchmark " + lastResult.days + " days" + (lastResult.date ? ", last day " + lastResult.date : "") +
      ". Please quote with a written delivery spread.";
    var form = document.querySelector("form[data-lead]"); if (!form) { return; }
    var n = form.elements.notes; if (n) { n.value = n.value ? (n.value + " | " + note).slice(0, 600) : note.slice(0, 600); }
    var md = form.elements.move_date, lv = $("tt-load").value; if (md && lv && !md.value) { md.value = lv; }
    var card = document.getElementById("quote"); if (card) { card.scrollIntoView({ behavior: "smooth", block: "start" }); }
    var nm = form.elements.name; if (nm) { setTimeout(function () { nm.focus({ preventScroll: true }); }, 400); }
    $("tt-sent").hidden = false;
  });

  /* prefill from links on route guides and the weight estimator: ?miles=1035&w=3 */
  try {
    var qs = new URLSearchParams(location.search), qm = parseInt(qs.get("miles"), 10), qw = qs.get("w");
    if (qm > 0 && qm < 100000) {
      var hit = Array.prototype.filter.call(preset.options, function (o) { return o.value === String(qm); })[0];
      if (hit) { preset.value = hit.value; }
      miles.value = String(qm);
    }
    if (qw && /^[0-4]$/.test(qw)) { $("tt-weight").value = qw; }
    if (qm > 0) { run(); }
  } catch (e) { /* old browsers: leave the form blank */ }
})();
