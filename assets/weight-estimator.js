/* Farhaul: household shipment weight estimator.
   Cubic feet per article: California Bureau of Household Goods and Services, Maximum Rate
   Tariff 4, Item 410 "Table of Measurement and Estimate" (2023 edition). Weight: 7 pounds per
   cubic foot, the constructive-weight figure in the federal travel regulation (41 CFR 302-7.13)
   and in state household goods tariffs. Pure client-side; no network calls. */
(function () {
  "use strict";
  var root = document.getElementById("weight-tool");
  if (!root) { return; }
  var LBS_PER_CF = 7;

  /* [id, label, cubic feet] grouped by room */
  var ROOMS = [
    ["Living and family room", [
      ["sofa3", "Sofa, 3 cushions", 50], ["sofa2", "Loveseat (sofa, 2 cushions)", 35], ["sofa4", "Sofa, 4 cushions", 60],
      ["sect", "Sectional, per section", 30], ["chairo", "Overstuffed chair", 25], ["chaira", "Armchair", 10],
      ["ctable", "Coffee table", 5], ["bookc", "Bookcase", 20], ["tvbig", "Big-screen TV", 40],
      ["tvcon", "Console TV or radio cabinet", 15], ["desks", "Desk, small", 22], ["rugl", "Rug, large, rolled", 10],
      ["pianou", "Piano, upright or baby grand", 70], ["pianos", "Piano, spinet", 60]
    ]],
    ["Dining room", [
      ["dtable", "Dining table", 30], ["dchair", "Dining chair", 5], ["buffet", "Buffet or sideboard", 30], ["china", "China cabinet", 25]
    ]],
    ["Bedrooms", [
      ["bedk", "Bed, king (with mattress and spring)", 70], ["bedd", "Bed, double or queen*", 60], ["beds", "Bed, single or twin", 40],
      ["bunk", "Bunk beds (set of 2)", 70], ["crib", "Crib", 10], ["dresser", "Dresser or chest of drawers", 25],
      ["ddresser", "Double dresser", 50], ["night", "Nightstand", 5], ["chest", "Chest", 12], ["wardl", "Wardrobe, large", 40],
      ["bike", "Exercise bike", 10]
    ]],
    ["Kitchen and appliances", [
      ["fridge", "Refrigerator, 11 cu ft or larger", 60], ["washer", "Washing machine", 25], ["dryer", "Dryer", 25],
      ["range", "Range or stove", 30], ["dish", "Dishwasher", 20], ["freezer", "Freezer, 16 cu ft or larger", 60],
      ["btable", "Kitchen or breakfast table", 10], ["kchair", "Kitchen chair", 5], ["micro", "Microwave", 5]
    ]],
    ["Garage, office and outdoor", [
      ["bicycle", "Bicycle", 10], ["mower", "Power lawn mower", 15], ["grill", "Barbecue grill", 10], ["bench", "Workbench", 20],
      ["toolc", "Tool chest", 10], ["power", "Power tools (shop set)", 50], ["file", "Filing cabinet", 20], ["deskoff", "Office desk", 30],
      ["ptable", "Picnic table", 20], ["patio", "Patio table", 10], ["lawnc", "Lawn chair", 5], ["ladder", "Extension ladder", 10], ["tires", "Tire", 5],
      ["pool", "Pool table", 40]
    ]],
    ["Boxes", [
      ["box15", "Small box (1.5 cu ft)", 1.5], ["box3", "Medium box (3 cu ft)", 3], ["box45", "Large box (4.5 cu ft)", 4.5],
      ["box6", "Extra-large box (6 cu ft)", 6], ["dishp", "Dish pack", 10], ["wardb", "Wardrobe box", 15]
    ]]
  ];
  var BANDS = [[999, "0", "under 1,000 lbs"], [1999, "1", "1,000 to 1,999 lbs"], [3999, "2", "2,000 to 3,999 lbs"], [7999, "3", "4,000 to 7,999 lbs"], [Infinity, "4", "8,000 lbs and over"]];
  var INDEX = {};

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text !== undefined) { e.textContent = text; } return e; }
  function fmt(n) { return Math.round(n).toLocaleString("en-US"); }

  /* render the inventory */
  var wrap = $("wt-rooms");
  ROOMS.forEach(function (room, ri) {
    var d = el("details", "wt-room"); if (ri !== 4) { d.open = true; }
    var s = el("summary"); s.appendChild(el("span", "", room[0])); var cnt = el("span", "wt-count", ""); cnt.id = "wt-c" + ri; s.appendChild(cnt); d.appendChild(s);
    var g = el("div", "wt-grid");
    room[1].forEach(function (it) {
      INDEX[it[0]] = { label: it[1], cf: it[2], room: ri };
      var row = el("div", "wt-row");
      var lab = el("label", "", it[1]); lab.setAttribute("for", "wt-" + it[0]);
      var cf = el("span", "wt-cf", it[2] + " cu ft each");
      var inp = el("input"); inp.id = "wt-" + it[0]; inp.type = "number"; inp.min = "0"; inp.max = "500"; inp.step = "1"; inp.inputMode = "numeric"; inp.value = ""; inp.placeholder = "0";
      lab.appendChild(cf); row.appendChild(lab); row.appendChild(inp); g.appendChild(row);
    });
    d.appendChild(g); wrap.appendChild(d);
  });

  function count(id) { var v = parseInt($("wt-" + id).value, 10); return isNaN(v) || v < 0 ? 0 : Math.min(v, 500); }

  function totals() {
    var cf = 0, pieces = 0, lines = [], perRoom = ROOMS.map(function () { return 0; });
    Object.keys(INDEX).forEach(function (id) {
      var n = count(id); if (!n) { return; }
      var c = n * INDEX[id].cf; cf += c; pieces += n; perRoom[INDEX[id].room] += n;
      lines.push({ label: INDEX[id].label, n: n, cf: c });
    });
    perRoom.forEach(function (n, i) { $("wt-c" + i).textContent = n ? n + " item" + (n === 1 ? "" : "s") : ""; });
    return { cf: cf, lbs: cf * LBS_PER_CF, pieces: pieces, lines: lines };
  }

  var live = $("wt-live");
  root.addEventListener("input", function () { var t = totals(); live.textContent = t.pieces ? fmt(t.cf) + " cu ft so far, about " + fmt(t.lbs) + " lbs" : "Add counts above"; });

  var last = null;
  function run() {
    var t = totals(), msg = $("wt-msg"), out = $("wt-out"); msg.textContent = "";
    if (!t.pieces) { msg.textContent = "Enter how many of each item you are moving. Leave the rest blank."; var f = root.querySelector(".wt-row input"); if (f) { f.focus(); } return; }
    var band = BANDS.filter(function (b) { return t.lbs <= b[0]; })[0];
    while (out.firstChild) { out.removeChild(out.firstChild); }
    out.hidden = false;
    var big = el("p", "wt-big"); big.appendChild(el("strong", "", "About " + fmt(t.lbs) + " lbs"));
    big.appendChild(document.createTextNode(" (" + fmt(t.cf) + " cubic feet × " + LBS_PER_CF + " lbs per cubic foot, " + t.pieces + " pieces)")); out.appendChild(big);
    var dl = el("dl", "wt-facts");
    function pair(k, v) { dl.appendChild(el("dt", "", k)); dl.appendChild(el("dd", "", v)); }
    pair("Weight band", band[2]);
    pair("Scale", t.lbs < 3000 ? "Under 3,000 lbs: federal rules let a mover weigh a shipment this size on a certified warehouse scale." : "3,000 lbs or more: expect the truck to be weighed empty and loaded on a certified scale, with signed weight tickets.");
    pair("Estimate check", "On a non-binding estimate, compare each mover's estimated weight with this number. One far below the rest deserves a question.");
    out.appendChild(dl);
    var top = t.lines.slice().sort(function (a, b) { return b.cf - a.cf; }).slice(0, 5);
    out.appendChild(el("h4", "", "Where the weight is"));
    var ul = el("ul", "wt-top");
    top.forEach(function (l) { ul.appendChild(el("li", "", l.label + " × " + l.n + ": about " + fmt(l.cf * LBS_PER_CF) + " lbs")); });
    out.appendChild(ul);
    out.appendChild(el("p", "wt-small", "This uses an average density. Boxes of books, tools and dishes weigh more than 7 lbs per cubic foot; bulky light items such as lampshades weigh less. On a non-binding estimate the certified scale decides what you pay."));
    var tt = $("wt-transit"); tt.href = "/delivery-windows/?w=" + band[1] + "#transit-tool";
    last = { t: t, band: band };
    $("wt-actions").hidden = false; $("wt-sent").hidden = true;
    out.focus();
  }

  $("wt-run").addEventListener("click", run);
  root.addEventListener("submit", function (e) { e.preventDefault(); run(); });
  $("wt-reset").addEventListener("click", function () {
    Array.prototype.forEach.call(root.querySelectorAll(".wt-row input"), function (i) { i.value = ""; });
    totals(); live.textContent = "Add counts above"; $("wt-out").hidden = true; $("wt-actions").hidden = true; last = null;
  });
  $("wt-send").addEventListener("click", function () {
    if (!last) { return; }
    var biggest = last.t.lines.slice().sort(function (a, b) { return b.cf - a.cf; }).slice(0, 4).map(function (l) { return l.n + " " + l.label.toLowerCase(); });
    var note = ("Weight estimate: about " + fmt(last.t.lbs) + " lbs (" + fmt(last.t.cf) + " cu ft, " + last.t.pieces + " pieces); largest: " + biggest.join(", ") + ". Please quote on a binding or not-to-exceed basis if you can.").slice(0, 500);
    var form = document.querySelector("form[data-lead]"); if (!form) { return; }
    var n = form.elements.notes; if (n) { n.value = n.value ? (n.value + " | " + note).slice(0, 600) : note; }
    var card = document.getElementById("quote"); if (card) { card.scrollIntoView({ behavior: "smooth", block: "start" }); }
    var nm = form.elements.name; if (nm) { setTimeout(function () { nm.focus({ preventScroll: true }); }, 400); }
    $("wt-sent").hidden = false;
  });
})();
