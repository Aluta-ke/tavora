(function () {
  "use strict";

  var STORAGE_KEY = "tavoraai-install-dismissed";
  var DISMISS_MS = 14 * 24 * 60 * 60 * 1000;
  var STYLE_ID = "tavoraai-pwa-install-styles";
  var ROOT_ID = "tavoraai-pwa-install";

  var deferredPrompt = null;
  var card = null;
  var shown = false;

  function isStandalone() {
    return (
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      window.navigator.standalone === true
    );
  }

  function isIos() {
    var ua = window.navigator.userAgent || "";
    var iOSDevice = /iPad|iPhone|iPod/.test(ua);
    var iPadOs = window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1;
    return (iOSDevice || iPadOs) && !window.MSStream;
  }

  function isLocalPreview() {
    var host = window.location.hostname;
    return host === "localhost" || host === "127.0.0.1";
  }

  function wantsForcedPreview() {
    try {
      return new URLSearchParams(window.location.search).has("preview-install");
    } catch (e) {
      return false;
    }
  }

  function wasDismissed() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      var ts = parseInt(raw, 10);
      if (!Number.isFinite(ts)) return true;
      return Date.now() - ts < DISMISS_MS;
    } catch (e) {
      return false;
    }
  }

  function rememberDismiss() {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(Date.now()));
    } catch (e) {}
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent =
      "#" + ROOT_ID + "{position:fixed;z-index:60;top:auto;right:max(12px,env(safe-area-inset-right,0px));left:auto;bottom:max(12px,env(safe-area-inset-bottom,0px));width:auto;height:auto;max-width:calc(100vw - 20px);box-sizing:border-box;margin:0;padding:5px 10px 5px 5px;border:0;border-radius:999px;background:#2784DF;color:#FFFFFF;box-shadow:0 10px 24px -12px rgba(8,16,32,.8);font-family:Manrope,ui-sans-serif,system-ui,sans-serif;pointer-events:auto;display:inline-flex;flex-direction:row;align-items:center;gap:7px;text-align:left;cursor:pointer;transform-origin:right bottom;animation:tavoraai-pwa-in .45s ease both,tavoraai-pwa-pop 2.4s ease-in-out .6s infinite}" +
      "#" + ROOT_ID + " .tavoraai-pwa-logo{width:22px;height:22px;border-radius:50%;object-fit:cover;flex:0 0 auto;background:#0E3A42}" +
      "#" + ROOT_ID + " .tavoraai-pwa-label{font-size:10px;font-weight:800;letter-spacing:.06em;line-height:1;white-space:nowrap;color:#FFFFFF}" +
      "#" + ROOT_ID + ":hover{filter:brightness(1.08);animation-play-state:paused}" +
      "#" + ROOT_ID + ":active{transform:scale(.97)}" +
      "@media (max-width:640px){#" + ROOT_ID + "{right:max(8px,env(safe-area-inset-right,0px));bottom:max(10px,env(safe-area-inset-bottom,0px));padding:4px 8px 4px 4px;gap:6px}#" + ROOT_ID + " .tavoraai-pwa-logo{width:18px;height:18px}#" + ROOT_ID + " .tavoraai-pwa-label{font-size:9px}}" +
      "@keyframes tavoraai-pwa-in{0%{opacity:0;transform:translateY(8px) scale(.9)}100%{opacity:1;transform:none}}" +
      "@keyframes tavoraai-pwa-pop{0%,68%,100%{transform:scale(1)}76%{transform:scale(1.06)}86%{transform:scale(.98)}}" +
      "@media (prefers-reduced-motion:reduce){#" + ROOT_ID + "{animation:none}}";
    document.head.appendChild(style);
  }

  function hideCard() {
    if (card && card.parentNode) card.parentNode.removeChild(card);
    card = null;
    shown = false;
  }

  function showCard() {
    if (shown || isStandalone()) return;
    if (!document.body) return;

    injectStyles();
    hideCard();

    var ios = isIos();
    card = document.createElement("button");
    card.type = "button";
    card.id = ROOT_ID;
    card.setAttribute("aria-label", "Download the app");
    if (ios) card.title = "On iPhone: tap Share, then Add to Home Screen";

    card.innerHTML =
      '<img class="tavoraai-pwa-logo" src="/tavora-logo.png" width="22" height="22" alt="">' +
      '<span class="tavoraai-pwa-label">DOWNLOAD THE APP</span>';

    card.addEventListener("click", function () {
      if (deferredPrompt) {
        var promptEvent = deferredPrompt;
        deferredPrompt = null;
        promptEvent.prompt();
        promptEvent.userChoice.then(function (choice) {
          if (choice && choice.outcome === "accepted") {
            hideCard();
          }
        }).catch(function () {});
        return;
      }
      if (ios) card.title = "On iPhone: tap Share, then Add to Home Screen";
    });

    document.body.appendChild(card);
    shown = true;
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(function () {});
  }

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    deferredPrompt = event;
  });

  window.addEventListener("appinstalled", function () {
    deferredPrompt = null;
    hideCard();
  });

  function onDownloadClick(event) {
    var trigger = event.target && event.target.closest && event.target.closest("#tavora-download-app");
    if (!trigger) return;
    event.preventDefault();
    if (deferredPrompt) {
      var promptEvent = deferredPrompt;
      deferredPrompt = null;
      promptEvent.prompt();
      promptEvent.userChoice.then(function (choice) {
        if (choice && choice.outcome === "accepted") {
          var hintDone = document.getElementById("tavora-download-hint");
          if (hintDone) hintDone.hidden = true;
        }
      }).catch(function () {});
      return;
    }
    if (isIos()) {
      var hint = document.getElementById("tavora-download-hint");
      if (hint) hint.hidden = false;
    }
  }

  function start() {
    registerServiceWorker();
    if (isStandalone()) {
      document.documentElement.classList.add("tavora-standalone");
      return;
    }
    document.addEventListener("click", onDownloadClick);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
