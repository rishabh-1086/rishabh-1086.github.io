/* Rishabh Agrawal — site interactions */
(function () {
  "use strict";

  /* ---- Theme (respects OS pref, remembers choice) ---- */
  var root = document.documentElement;
  var stored = null;
  try { stored = localStorage.getItem("theme"); } catch (e) {}
  var prefersDark = window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  root.setAttribute("data-theme", stored || (prefersDark ? "dark" : "light"));

  function bindTheme() {
    var btn = document.querySelector(".theme");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) {}
    });
  }

  /* ---- Scroll reveal ---- */
  function bindReveal() {
    var els = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window) ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      els.forEach(function (el) { el.classList.add("in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    els.forEach(function (el, i) {
      el.style.transitionDelay = Math.min(i * 40, 240) + "ms";
      io.observe(el);
    });
  }

  /* ---- News: fade out the bottom gradient + hint when scrolled to the end ---- */
  function bindNewsScroll() {
    var wrap = document.querySelector(".news-wrap");
    var scroller = wrap && wrap.querySelector(".news-scroll");
    if (!wrap || !scroller) return;
    function update() {
      var atEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 6;
      wrap.classList.toggle("at-end", atEnd);
    }
    scroller.addEventListener("scroll", update, { passive: true });
    update();
  }

  /* ---- Email: click to copy address ---- */
  function bindCopy() {
    document.querySelectorAll(".email-copy").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var text = btn.getAttribute("data-copy");
        var done = function () {
          btn.classList.add("copied");
          var hint = btn.querySelector(".copy-hint");
          var prev = hint ? hint.textContent : "";
          if (hint) hint.textContent = "Copied";
          setTimeout(function () {
            btn.classList.remove("copied");
            if (hint) hint.textContent = prev || "Copy";
          }, 1600);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(function () {});
        } else {
          var ta = document.createElement("textarea");
          ta.value = text; document.body.appendChild(ta); ta.select();
          try { document.execCommand("copy"); done(); } catch (e) {}
          document.body.removeChild(ta);
        }
      });
    });
  }

  /* ---- Visitor counter ----
     Uses a free, no-signup counter API. To swap providers (e.g. GoatCounter),
     change NAMESPACE/KEY/ENDPOINT below; the element hides itself if the
     service is unreachable so nothing ever looks broken. */
  function bindCounter() {
    var el = document.querySelector("[data-visits]");
    if (!el) return;
    var wrap = el.closest(".visits");
    var NAMESPACE = "rishabh-1086";
    var KEY = "portfolio";
    var base = "https://api.counterapi.dev/v1/" + NAMESPACE + "/" + KEY;

    var counted = false;
    try { counted = sessionStorage.getItem("rv_counted") === "1"; } catch (e) {}
    var url = counted ? base + "/" : base + "/up";

    fetch(url, { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var n = d && (d.count != null ? d.count : d.value);
        if (n == null || isNaN(n)) throw new Error("bad payload");
        el.textContent = Number(n).toLocaleString();
        if (wrap) wrap.classList.add("is-ready");
        try { sessionStorage.setItem("rv_counted", "1"); } catch (e) {}
      })
      .catch(function () { /* leave hidden — never show a broken widget */ });
  }


  /* ---- In-page section nav: highlight current section ---- */
  function bindSecnav() {
    var nav = document.querySelector(".secnav");
    if (!nav) return;
    var links = Array.prototype.slice.call(nav.querySelectorAll("a"));
    var map = {}; var targets = [];
    links.forEach(function (a) {
      var el = document.getElementById(a.getAttribute("href").slice(1));
      if (el) { map[el.id] = a; targets.push(el); }
    });
    if (!("IntersectionObserver" in window) || !targets.length) return;
    if (links[0]) links[0].classList.add("is-active");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          links.forEach(function (l) { l.classList.remove("is-active"); });
          if (map[e.target.id]) map[e.target.id].classList.add("is-active");
        }
      });
    }, { rootMargin: "-18% 0px -72% 0px", threshold: 0 });
    targets.forEach(function (t) { io.observe(t); });
  }

  /* ---- Figures: click (or Enter / Space) on a thumbnail to see it large ---- */
  function bindZoom() {
    var thumbs = document.querySelectorAll(".pub__media img, .rpub__media img");
    if (!thumbs.length) return;

    var box = document.createElement("div");
    box.className = "lightbox";
    box.hidden = true;
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Figure");
    box.innerHTML =
      '<button class="lightbox__close" type="button" aria-label="Close figure">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
      '</button>' +
      '<figure class="lightbox__fig"><img alt=""><figcaption><b></b><span></span></figcaption></figure>';
    document.body.appendChild(box);

    var big = box.querySelector("img");
    var capTitle = box.querySelector("figcaption b");
    var capText = box.querySelector("figcaption span");
    var closeBtn = box.querySelector(".lightbox__close");
    var opener = null, hideTimer = null;

    function open(img) {
      var card = img.closest(".pub, .rpub");
      var title = card && card.querySelector(".pub__title, .rpub__title");
      opener = img.parentNode;
      clearTimeout(hideTimer);
      big.src = img.currentSrc || img.src;
      big.alt = img.alt || "";
      capTitle.textContent = title ? title.textContent : "";
      capText.textContent = img.getAttribute("data-caption") || "";
      box.hidden = false;
      var bar = window.innerWidth - root.clientWidth;      /* scrollbar width, 0 with overlay scrollbars */
      if (bar > 0) document.body.style.paddingRight = bar + "px";
      root.classList.add("has-lightbox");
      void box.offsetWidth;                       /* start the fade from the hidden state */
      box.classList.add("is-open");
      closeBtn.focus();
    }
    function close() {
      box.classList.remove("is-open");
      root.classList.remove("has-lightbox");
      document.body.style.paddingRight = "";
      hideTimer = setTimeout(function () { box.hidden = true; }, 200);
      if (opener) opener.focus();
    }

    Array.prototype.forEach.call(thumbs, function (img) {
      var wrap = img.parentNode;
      var card = img.closest(".pub, .rpub");
      var title = card && card.querySelector(".pub__title, .rpub__title");
      wrap.classList.add("is-zoomable");
      wrap.setAttribute("tabindex", "0");
      wrap.setAttribute("role", "button");
      wrap.setAttribute("aria-label", "Enlarge figure" + (title ? ": " + title.textContent : ""));
      wrap.addEventListener("click", function () { open(img); });
      wrap.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(img); }
      });
    });

    box.addEventListener("click", function (e) {
      if (!e.target.closest("figcaption")) close();   /* the caption stays selectable */
    });
    document.addEventListener("keydown", function (e) {
      if (box.hidden) return;
      if (e.key === "Escape") close();
      else if (e.key === "Tab") { e.preventDefault(); closeBtn.focus(); }
    });
  }

  /* ---- Sidebar: keep it in view while scrolling, but only when the whole card fits in the window ---- */
  function bindSide() {
    var side = document.querySelector(".side");
    if (!side) return;
    var wide = window.matchMedia("(min-width: 941px)");
    function update() {
      side.classList.toggle("is-pinned", wide.matches && side.offsetHeight <= window.innerHeight);
    }
    update();
    window.addEventListener("resize", update);
    window.addEventListener("load", update);
    if ("ResizeObserver" in window) new ResizeObserver(update).observe(side);
  }

  /* ---- Logo tiles: if a remotely hosted logo cannot load, show the organisation's initial instead ---- */
  function bindLogos() {
    Array.prototype.forEach.call(document.querySelectorAll(".aff__logo img"), function (img) {
      var tile = img.parentNode;
      function missing() { tile.classList.add("is-missing"); }
      if (img.complete && img.naturalWidth === 0) missing();
      else img.addEventListener("error", missing);
    });
  }

  /* ---- Footer year ---- */
  function bindYear() {
    document.querySelectorAll("[data-year]").forEach(function (y) {
      y.textContent = new Date().getFullYear();
    });
  }

  function init() {
    bindTheme(); bindReveal(); bindNewsScroll();
    bindCopy(); bindSecnav(); bindYear(); bindZoom();
    bindSide(); bindLogos();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else { init(); }
})();
