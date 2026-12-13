/* Quote forms -> Lead Net (own lead server). v4, 2026-12-13.
   Spam defense: two honeypots, js_check token, real-interaction check, 3 s minimum,
   spam-word and link filter (asks the person to edit, never drops a request silently), field validation
   that moves focus to the field at fault, required consent box, terms confirm dialog.
   The endpoint is assembled at submit time and never appears in markup. No email address in this file.
   Contract: <form data-lead data-who="..."> with name, phone (required), email, from_zip, to_zip,
   home_size, move_date, notes, hidden service, consent checkbox + label .consent-text,
   .hp honeypots (_honey, website_url), hidden js_check, button[type=submit][data-label], .form-msg, and a
   sibling .form-done box. Dialog classes .agree-dlg/.agree-actions/.agree-yes/.agree-no live in site.css. */
(function () {
  "use strict";
  var TERMS_VERSION = "2026-12-12";
  var CALL = document.documentElement.getAttribute("data-phone") || "";
  function endpoint() { return ["https://clients", ".eyetoad.com", "/lead/", "send.php"].join(""); }
  var SPAM = ["viagra", "casino", "payday", "backlink", "link building", "guest post", "seo service", "crypto", "bitcoin", "free money", "telegram", "whatsapp group", "click here"];
  function spammy(t) {
    t = String(t || "").toLowerCase();
    for (var i = 0; i < SPAM.length; i++) { if (t.indexOf(SPAM[i]) > -1) { return true; } }
    if (/[Ѐ-ӿ一-鿿؀-ۿ]/.test(t)) { return true; }
    return (t.match(/https?:\/\/|www\./g) || []).length > 0;
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text) { e.textContent = text; } return e; }

  function confirmTerms(who, kind) {
    return new Promise(function (resolve) {
      var lines = kind === "listing" ? [
        "We review your company details and may call, text or email you about how customer requests work.",
        "Calls or texts may use automated means. Agreeing is not a condition of any purchase.",
        "Reply STOP to any text to opt out" + (CALL ? ", or call " + CALL + " to have your details deleted." : ".")
      ] : [
        "A real person reviews your request, then sends it to " + who + ".",
        "We and those movers may call or text you about this move, including by automated means.",
        "You never have to hire anyone. Agreeing is not a condition of any purchase.",
        "Reply STOP to any text to opt out" + (CALL ? ", or call " + CALL + " to have your details deleted." : ".")
      ];
      if (typeof HTMLDialogElement !== "function") {
        resolve(window.confirm("Before we send it:\n\n- " + lines.join("\n- ") + "\n\nAgree to the Terms and send?"));
        return;
      }
      var d = el("dialog", "agree-dlg");
      d.setAttribute("aria-labelledby", "agree-h");
      var h = el("h2", "", "Before we send your request"); h.id = "agree-h"; d.appendChild(h);
      var ul = el("ul"); lines.forEach(function (l) { ul.appendChild(el("li", "", l)); }); d.appendChild(ul);
      var p = el("p"); p.appendChild(document.createTextNode("Full details: "));
      var a1 = el("a", "", "Terms"); a1.href = "/terms/"; a1.target = "_blank"; a1.rel = "noopener";
      var a2 = el("a", "", "Privacy Policy"); a2.href = "/privacy/"; a2.target = "_blank"; a2.rel = "noopener";
      p.appendChild(a1); p.appendChild(document.createTextNode(" and ")); p.appendChild(a2); p.appendChild(document.createTextNode("."));
      d.appendChild(p);
      var row = el("div", "agree-actions");
      var yes = el("button", "agree-yes", "I agree, send it"); yes.type = "button";
      var no = el("button", "agree-no", "Go back"); no.type = "button";
      row.appendChild(yes); row.appendChild(no); d.appendChild(row);
      document.body.appendChild(d);
      function done(v) { d.close(); d.remove(); resolve(v); }
      yes.addEventListener("click", function () { done(true); });
      no.addEventListener("click", function () { done(false); });
      d.addEventListener("cancel", function (e) { e.preventDefault(); done(false); });
      d.showModal(); yes.focus();
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll("form[data-lead]"), function (form) {
    var started = Date.now(), human = false, busy = false;
    var jc = form.querySelector("input[name=js_check]"); if (jc) { jc.value = "human-js-ok"; }
    ["pointerdown", "keydown", "touchstart", "input", "change", "click"].forEach(function (ev) { form.addEventListener(ev, function () { human = true; }, { passive: true }); });
    form.addEventListener("input", function (e) { if (e.target && e.target.removeAttribute) { e.target.removeAttribute("aria-invalid"); } });
    var msg = form.querySelector(".form-msg");
    var btn = form.querySelector("button[type=submit]");
    var who = form.getAttribute("data-who") || "up to three independent moving companies";
    function say(text, bad, field) {
      msg.textContent = text; msg.className = bad ? "form-msg bad" : "form-msg";
      var f = field && form.elements[field];
      if (f && f.focus) { f.setAttribute("aria-invalid", "true"); f.focus(); } else { msg.focus(); }
    }
    function today() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
    function g(n) { var f = form.elements[n]; return f && typeof f.value === "string" ? f.value.trim() : ""; }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (busy) { return; }
      if (g("_honey") || g("website_url")) { form.reset(); say("Thanks. We got your request."); return; }
      if (!human || Date.now() - started < 3000) { say("Please take a moment to check your details, then send again.", true); return; }
      var digits = g("phone").replace(/\D+/g, "");
      if (digits.length === 11 && digits.charAt(0) === "1") { digits = digits.slice(1); }
      if (!g("name") || g("name").length < 2) { say("Please add your name.", true, "name"); return; }
      if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(digits) || /^(\d)\1{9}$/.test(digits)) { say("Please enter a 10-digit phone number, area code first.", true, "phone"); return; }
      if (g("email") && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(g("email"))) { say("That email doesn't look right. Fix it or leave it blank.", true, "email"); return; }
      var zips = ["from_zip", "to_zip"];
      for (var z = 0; z < zips.length; z++) { if (g(zips[z]) && !/^\d{5}$/.test(g(zips[z]))) { say("ZIP codes need five digits.", true, zips[z]); return; } }
      if (g("move_date") && /^\d{4}-\d{2}-\d{2}$/.test(g("move_date")) && g("move_date") < today()) { say("That move date has already passed. Pick a later date or leave it blank.", true, "move_date"); return; }
      var flagged = spammy(g("name")) ? "name" : (spammy(g("notes")) ? "notes" : "");
      if (flagged) { say("Please take web links and promotional wording out of your " + flagged + ", keep it in plain English, then send again.", true, flagged); return; }
      var consent = form.querySelector("input[name=consent]");
      if (!consent || !consent.checked) { say(form.getAttribute("data-kind") === "listing" ? "Please tick the consent box so we can contact you." : "Please tick the consent box so we can pass on your request.", true, "consent"); return; }
      busy = true;
      confirmTerms(who, form.getAttribute("data-kind")).then(function (ok) {
        if (!ok) { busy = false; say("Not sent. Nothing was shared.", true); return; }
        var host = location.hostname.replace(/^www\./, "");
        var ctext = form.querySelector(".consent-text");
        var fd = new FormData();
        ["name", "email", "from_zip", "to_zip", "home_size", "move_date", "service", "crew_need", "origin_state", "move_type", "company", "permit_no", "service_area"].forEach(function (n) { if (g(n)) { fd.append(n, g(n).slice(0, 120)); } });
        fd.append("phone", digits);
        fd.append("notes", g("notes").slice(0, 600));
        fd.append("consent", "yes");
        fd.append("consent_text", ctext ? ctext.textContent.replace(/\s+/g, " ").trim() : "");
        fd.append("consent_at", new Date().toISOString());
        fd.append("terms_agreed", "popup v" + TERMS_VERSION);
        fd.append("site", host);
        fd.append("page", location.pathname.slice(0, 200));
        fd.append("form", form.getAttribute("data-form-name") || "quote");
        fd.append("source", host + " " + (form.getAttribute("data-form-name") || "quote") + " form");
        fd.append("_subject", "New moving lead - " + host + " - " + g("name").slice(0, 40));
        fd.append("Referrer", (document.referrer || "Direct / none").slice(0, 300));
        fd.append("Submitted At", new Date().toLocaleString("en-US", { timeZone: "America/Denver" }) + " MT");
        fd.append("lead_device", window.innerWidth < 760 ? "phone" : "desktop");
        fd.append("js_check", "human-js-ok");
        fd.append("_t", String(started));
        fd.append("_honey", "");
        btn.disabled = true; btn.textContent = "Sending…";
        fetch(endpoint(), { method: "POST", body: fd, headers: { "Accept": "application/json" }, credentials: "omit", referrerPolicy: "strict-origin-when-cross-origin" })
          .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.ok) { throw new Error("send failed"); } return j; }); })
          .then(function () {
            form.reset(); form.hidden = true;
            var box = form.parentNode.querySelector(".form-done");
            if (box) { box.hidden = false; box.focus(); }
          })
          .catch(function () {
            busy = false; btn.disabled = false; btn.textContent = btn.getAttribute("data-label");
            say("Sorry, that didn't go through." + (CALL ? " Please call " + CALL + " so your request isn't lost." : " Please try again."), true);
          });
      });
    });
  });
})();
