/* =========================================
   THOLABUL ILMI V2
   GLOBAL TACTILE INTERACTION CONTROLLER
   PRESS FEEDBACK + RIPPLE + PAGE TRANSITION
========================================= */

(function () {
  "use strict";

  if (window.__TI_INTERAKSI_READY__) return;
  window.__TI_INTERAKSI_READY__ = true;

  const INTERACTIVE_SELECTOR = [
    "button:not(:disabled)",
    "a[href]",
    "[role='button']",
    ".dock-item",
    ".ti-sheet-item",
    ".ti-top-icon",
    ".ti-hero-pill",
    ".ti-stat-clickable",
    ".ti-quick-card-v2",
    ".ti-menu-card",
    ".ti-settings-row",
    ".ds-student-card",
    ".ds-filter",
    ".ti-group-card"
  ].join(",");

  const reducedMotion = () =>
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function isDarkBackground(el) {
    let node = el;
    while (node && node !== document.body) {
      const bg = getComputedStyle(node).backgroundColor;
      if (bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") {
        const match = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        if (match) {
          const r = Number(match[1]);
          const g = Number(match[2]);
          const b = Number(match[3]);
          // Perceived luminance (0 = black, 255 = white)
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          return lum < 170;
        }
      }
      // Also check buttons with dark/primary gradient backgrounds
      const bgImg = getComputedStyle(node).backgroundImage;
      if (bgImg && bgImg !== "none" && bgImg.includes("gradient")) {
        if (
          node.matches(
            ".dock-main button, .ds-primary, .ds-save, .ti-group-button, .ti-ui-button.primary, .ti-ui-button.danger, .ka-btn-primary, #auth-submit"
          )
        ) {
          return true;
        }
      }
      node = node.parentElement;
    }
    return false;
  }

  function spawnRipple(target, clientX, clientY) {
    if (reducedMotion()) return;
    if (!target || target.disabled) return;

    // Hindari ripple pada input/checkbox/select dan container besar
    if (target.matches("input, select, textarea, .ti-sheet-overlay")) return;

    const rect = target.getBoundingClientRect();
    if (rect.width < 12 || rect.height < 12) return;

    const computed = getComputedStyle(target);
    const addedHostClass = computed.position === "static";
    const addedOverflowClass = computed.overflow !== "hidden";

    if (addedHostClass) target.classList.add("ti-ripple-host");
    else if (addedOverflowClass) target.classList.add("ti-ripple-overflow");

    const size = Math.max(rect.width, rect.height) * 0.9;
    const x = clientX ? clientX - rect.left - size / 2 : rect.width / 2 - size / 2;
    const y = clientY ? clientY - rect.top - size / 2 : rect.height / 2 - size / 2;

    const ripple = document.createElement("span");
    ripple.className = "ti-ripple " + (isDarkBackground(target) ? "is-light" : "is-dark");
    ripple.style.width = size + "px";
    ripple.style.height = size + "px";
    ripple.style.left = x + "px";
    ripple.style.top = y + "px";

    target.appendChild(ripple);

    const cleanup = () => {
      ripple.remove();
      if (!target.querySelector(".ti-ripple")) {
        if (addedHostClass) target.classList.remove("ti-ripple-host");
        if (addedOverflowClass) target.classList.remove("ti-ripple-overflow");
      }
    };

    ripple.addEventListener("animationend", cleanup, { once: true });
    setTimeout(cleanup, 650);
  }

  function attachPressFeedback() {
    let activeTarget = null;
    let pressTimer = null;
    let pressedAt = 0;

    function releaseTarget() {
      if (!activeTarget) return;
      const el = activeTarget;
      const elapsed = Date.now() - pressedAt;
      const wait = Math.max(0, 95 - elapsed);

      activeTarget = null;

      clearTimeout(pressTimer);
      pressTimer = setTimeout(() => {
        el.classList.remove("ti-pressed");
      }, wait);
    }

    document.addEventListener(
      "pointerdown",
      event => {
        if (event.button && event.button !== 0) return;

        const target = event.target.closest(INTERACTIVE_SELECTOR);
        if (!target || target.disabled || target.getAttribute("aria-disabled") === "true") {
          return;
        }

        if (activeTarget && activeTarget !== target) {
          activeTarget.classList.remove("ti-pressed");
        }

        clearTimeout(pressTimer);
        activeTarget = target;
        pressedAt = Date.now();
        target.classList.add("ti-pressed");

        spawnRipple(target, event.clientX, event.clientY);
      },
      { passive: true }
    );

    ["pointerup", "pointercancel", "pointerleave"].forEach(type => {
      document.addEventListener(type, releaseTarget, { passive: true });
    });

    window.addEventListener("blur", releaseTarget, { passive: true });
  }

  function triggerPageTransition() {
    if (reducedMotion()) return;
    const content = document.getElementById("app-content");
    if (!content) return;

    content.classList.remove("ti-page-enter");
    // Force reflow agar animasi selalu terulang saat pindah halaman
    void content.offsetWidth;
    content.classList.add("ti-page-enter");
  }

  function hookAppNavigation() {
    if (!window.App) return;

    if (typeof window.App.navigate === "function" && !window.App.__tiNavWrapped) {
      const origNavigate = window.App.navigate.bind(window.App);
      window.App.navigate = function (...args) {
        const result = origNavigate(...args);
        triggerPageTransition();
        return result;
      };
      window.App.__tiNavWrapped = true;
    }

    if (typeof window.App.openMenu === "function" && !window.App.__tiMenuWrapped) {
      const origOpenMenu = window.App.openMenu.bind(window.App);
      window.App.openMenu = function (...args) {
        const result = origOpenMenu(...args);
        triggerPageTransition();
        return result;
      };
      window.App.__tiMenuWrapped = true;
    }
  }

  attachPressFeedback();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", hookAppNavigation, { once: true });
  } else {
    hookAppNavigation();
  }
})();
