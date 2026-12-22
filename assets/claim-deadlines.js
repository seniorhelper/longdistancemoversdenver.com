/* Farhaul: interstate loss and damage claim dates.
   9 months to file, 30 days to acknowledge, 120 days to decide, 60-day updates after that:
   49 CFR Part 375 Appendix A; 49 CFR 370.5 and 370.9. At least 2 years to sue, counted from the
   carrier's written disallowance: 49 U.S.C. 14706(e). Pure client-side; nothing sent, nothing stored. */
(function () {
  "use strict";
  var root = document.getElementById("claim-tool");
  if (!root) { return; }
  var events = [];
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text !== undefined) { e.textContent = text; } return e; }
  function clear(n) { while (n.firstChild) { n.removeChild(n.firstChild); } }
  function p2(n) { return ("0" + n).slice(-2); }
  /* all dates are handled as UTC midnights so clocks changing never moves a day */
  function parse(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ""); if (!m) { return null; }
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCMonth() === +m[2] - 1 && +m[1] >= 2000 && +m[1] <= 2100 ? d : null;
  }
  function iso(d) { return d.getUTCFullYear() + "-" + p2(d.getUTCMonth() + 1) + "-" + p2(d.getUTCDate()); }
  function nice(d) { return d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric", year: "numeric" }); }
  function addDays(d, n) { return new Date(d.getTime() + n * 86400000); }
  /* same day number n months on; if that month is shorter, its last day (the earlier, safer date) */
  function addMonths(d, n) {
    var y = d.getUTCFullYear(), m = d.getUTCMonth() + n, end = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), end)));
  }
  function today() { var t = new Date(); return new Date(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate())); }

  function fail(text, id) { $("cd-msg").textContent = text; if (id) { $(id).setAttribute("aria-invalid", "true"); $(id).focus({ preventScroll: true }); } show($("cd-msg")); }
  function show(n) { if (n.scrollIntoView) { n.scrollIntoView({ block: "center" }); } }
  function badDate(id) { return $(id).validity && $(id).validity.badInput || ($(id).value && !parse($(id).value)); }

  function syncMode() { var co = $("cd-kind").value === "co"; $("cd-dates").hidden = co; }
  function run() {
    $("cd-msg").textContent = ""; events = [];
    ["cd-deliv", "cd-filed", "cd-denied"].forEach(function (i) { $(i).removeAttribute("aria-invalid"); });
    var out = $("cd-out"); clear(out); out.hidden = true; $("cd-actions").hidden = true;
    if ($("cd-kind").value === "co") {
      out.appendChild(el("h3", "", "In-state move: your contract sets the date"));
      out.appendChild(el("p", "", "These federal dates do not apply to a move that starts and ends in Colorado. We found no statewide claim deadline in the Colorado mover rules we read, so look for the claim deadline in your signed contract, and file as soon as you can."));
      out.hidden = false; out.focus(); return;
    }
    var dv = parse($("cd-deliv").value), fl = parse($("cd-filed").value), dn = parse($("cd-denied").value);
    if (!dv) { return fail("Enter the delivery date, or the date delivery should have happened.", "cd-deliv"); }
    if (badDate("cd-filed")) { return fail("Check the claim date, or clear it.", "cd-filed"); }
    if (badDate("cd-denied")) { return fail("Check the denial date, or clear it.", "cd-denied"); }
    if (fl && fl < dv) { return fail("The claim date is before the delivery date. Check both.", "cd-filed"); }
    if (dn && dn < (fl || dv)) { return fail("The denial date is before the " + (fl ? "claim" : "delivery") + " date. Check both.", "cd-denied"); }

    var lastDay = addMonths(dv, 9), aim = addDays(lastDay, -14), now = today();
    out.appendChild(el("h3", "", "Your interstate claim dates"));
    var ol = el("ol", "mt-dates");
    function step(title, d, text, key, cal) {
      var li = el("li", key ? "key" : ""); li.appendChild(el("b", "", title));
      var t = el("time", "", nice(d)); t.dateTime = iso(d); li.appendChild(t); li.appendChild(el("span", "", text)); ol.appendChild(li);
      if (cal && d >= now) { events.push({ d: d, title: cal, text: text }); }
    }
    var wk = lastDay.getUTCDay() === 0 || lastDay.getUTCDay() === 6;
    if (!fl && aim >= now) { step("Aim to have it filed by", aim, "Our suggestion, not a rule: two weeks of slack for mail and missing papers.", false, "Aim to file moving damage claim"); }
    var left = Math.round((lastDay - now) / 86400000);
    var txt = "Nine months after " + nice(dv) + "." + (wk ? " It falls on a weekend; do not count on extra time." : "");
    if (!fl) { txt += left < 0 ? " That date has passed. Nine months is the least a mover may allow, so read your bill of lading for a longer period and ask the mover in writing." : left === 0 ? " That is today." : " " + left.toLocaleString("en-US") + " day" + (left === 1 ? "" : "s") + " from today."; }
    step("Last day to file", lastDay, txt, true, fl ? "" : "Last day to file moving damage claim");
    if (fl) {
      if (fl > lastDay) { out.appendChild(el("p", "tt-warn", "The claim date you entered is after the nine-month mark. Nine months is the least a mover may allow, so check your bill of lading for a longer period.")); }
      step("Mover's acknowledgment due", addDays(fl, 30), "30 days after the mover received the claim on " + nice(fl) + ".", false, "Mover's claim acknowledgment due");
      step("Mover's decision due", addDays(fl, 120), "120 days after receipt: pay, decline or make a firm written offer. If it needs longer, it must write to you with the status and the reason.", true, "Mover's claim decision due");
      if (!dn) { step("Next written update, if still open", addDays(fl, 180), "60 days after the 120-day mark, and every 60 days while the claim stays open.", false, "Written claim status update due if still open"); }
    } else { out.appendChild(el("p", "wt-small", "Add the date the mover received your claim to see the 30-day and 120-day dates.")); }
    if (dn) { step("Two years from the written denial", addMonths(dn, 24), "The earliest a contract time limit on a lawsuit can run out. Your contract may allow longer. Get legal advice well before this date.", true, "Earliest end of time to sue mover (get legal advice well before)"); }
    out.insertBefore(ol, out.children[1] || null);
    out.appendChild(el("p", "wt-small", "A planning aid, not legal advice. File well before the last day, and check every date against your bill of lading."));
    out.hidden = false; $("cd-actions").hidden = false; $("cd-cal").hidden = !events.length; out.focus();
  }

  function esc(s) { return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n"); }
  function fold(l) { var o = ""; while (l.length > 73) { o += l.slice(0, 73) + "\r\n "; l = l.slice(73); } return o + l; }
  function ics() {
    var stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, ""), L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Farhaul//Claim dates//EN", "CALSCALE:GREGORIAN"];
    events.forEach(function (e, i) {
      L.push("BEGIN:VEVENT", "UID:claim-" + i + "-" + iso(e.d) + "-" + stamp + "@longdistancemoversdenver.com", "DTSTAMP:" + stamp,
        "DTSTART;VALUE=DATE:" + iso(e.d).replace(/-/g, ""), "DTEND;VALUE=DATE:" + iso(addDays(e.d, 1)).replace(/-/g, ""),
        "SUMMARY:" + esc(e.title), "DESCRIPTION:" + esc(e.text.replace(/ (?:-?[\d,]+ days? from today|That is today)\./, "") + " Planning aid only; check your bill of lading."), "TRANSP:TRANSPARENT",
        "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + esc(e.title), "TRIGGER:-P7D", "END:VALARM", "END:VEVENT");
    });
    L.push("END:VCALENDAR"); return L.map(fold).join("\r\n") + "\r\n";
  }
  $("cd-cal").addEventListener("click", function () {
    if (!events.length) { return; }
    var url = URL.createObjectURL(new Blob([ics()], { type: "text/calendar;charset=utf-8" })), a = el("a");
    a.href = url; a.download = "moving-claim-dates.ics"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  });
  $("cd-print").addEventListener("click", function () { document.documentElement.classList.add("mt-print"); window.print(); });
  window.addEventListener("afterprint", function () { document.documentElement.classList.remove("mt-print"); });
  $("cd-kind").addEventListener("change", function () { syncMode(); $("cd-out").hidden = true; $("cd-actions").hidden = true; });
  root.addEventListener("submit", function (e) { e.preventDefault(); run(); });
  $("cd-reset").addEventListener("click", function () {
    ["cd-deliv", "cd-filed", "cd-denied"].forEach(function (i) { $(i).value = ""; $(i).removeAttribute("aria-invalid"); }); $("cd-kind").value = "inter"; syncMode();
    $("cd-msg").textContent = ""; $("cd-out").hidden = true; $("cd-actions").hidden = true; events = [];
  });
  syncMode();
})();
