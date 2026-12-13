(function () {
  "use strict";
  var t = document.querySelector(".nav-toggle"), n = document.getElementById("site-nav");
  if (t && n) {
    t.addEventListener("click", function () {
      var open = t.getAttribute("aria-expanded") === "true";
      t.setAttribute("aria-expanded", open ? "false" : "true");
      n.classList.toggle("open", !open);
      document.body.classList.toggle("nav-open", !open);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && n.classList.contains("open")) { t.click(); t.focus(); }
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll("[data-year]"), function (y) { y.textContent = new Date().getFullYear(); });
  Array.prototype.forEach.call(document.querySelectorAll("a[data-mu]"), function (a) {
    var addr = a.getAttribute("data-mu").split("").reverse().join("") + "@" + a.getAttribute("data-md");
    a.href = "mailto:" + addr; if (a.hasAttribute("data-show")) { a.textContent = addr; }
  });
  var r = document.querySelector("meta[name=redirect-to]");
  if (r) { location.replace(r.getAttribute("content")); }
})();
