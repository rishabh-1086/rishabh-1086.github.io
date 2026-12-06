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


  /* ---- Navigation bar: publish its height, so a jump link stops with its heading just below the bar ---- */
  function bindTopbar() {
    var bar = document.querySelector(".topbar");
    if (!bar) return;
    function update() { root.style.setProperty("--topbar-h", bar.offsetHeight + "px"); }
    update();
    window.addEventListener("resize", update);
    window.addEventListener("load", update);
    if ("ResizeObserver" in window) new ResizeObserver(update).observe(bar);
  }

  /* ---- "On this page": tint the link of the section being read ---- */
  function bindSecnav() {
    var nav = document.querySelector(".secnav");
    if (!nav) return;
    var bar = document.querySelector(".topbar") || nav;
    var strip = nav.querySelector(".secnav__links") || nav;
    var links = [], targets = [];
    Array.prototype.forEach.call(nav.querySelectorAll('a[href^="#"]'), function (a) {
      var el = document.getElementById(a.getAttribute("href").slice(1));
      if (el) { links.push(a); targets.push(el); }
    });
    if (!targets.length) return;
    var current = -1, queued = false, settle = 0;

    /* on phones the links may not fit in the row: mark which side has more (that edge fades out) */
    function edges() {
      var max = strip.scrollWidth - strip.clientWidth;
      strip.classList.toggle("more-left", strip.scrollLeft > 2);
      strip.classList.toggle("more-right", strip.scrollLeft < max - 2);
    }
    /* ... and, once the page has stopped moving, slide the row so the current section's link is in view */
    function reveal() {
      var a = links[current];
      if (!a || strip.scrollWidth <= strip.clientWidth) return;
      var s = strip.getBoundingClientRect(), r = a.getBoundingClientRect();
      if (r.left < s.left + 30) strip.scrollLeft -= s.left + 30 - r.left;
      else if (r.right > s.right - 30) strip.scrollLeft += r.right - (s.right - 30);
    }
    function mark(i) {
      if (i === current) return;
      current = i;
      links.forEach(function (a, k) {
        a.classList.toggle("is-active", k === i);
        if (k === i) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
      });
      window.clearTimeout(settle);
      settle = window.setTimeout(reveal, 140);
    }
    /* the section being read is the last one whose heading has come up to the bar (within 64px of it);
       at the end of the page it is the last one */
    function update() {
      queued = false;
      var doc = document.documentElement;
      var line = Math.max(bar.getBoundingClientRect().bottom, 0) + 64, i = 0;
      targets.forEach(function (t, k) { if (t.getBoundingClientRect().top <= line) i = k; });
      if (doc.scrollHeight > window.innerHeight + 2 && window.innerHeight + window.pageYOffset >= doc.scrollHeight - 2) i = targets.length - 1;
      mark(i);
      edges();
    }
    function queue() { if (!queued) { queued = true; window.requestAnimationFrame(update); } }
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    window.addEventListener("load", queue);
    /* headings also move without any scrolling: when the web fonts arrive, or an abstract is opened */
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(queue);
    if ("ResizeObserver" in window) new ResizeObserver(queue).observe(document.body);
    strip.addEventListener("scroll", edges, { passive: true });
    update();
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
    bindCopy(); bindTopbar(); bindSecnav(); bindYear(); bindZoom();
    bindSide(); bindLogos();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else { init(); }
})();
