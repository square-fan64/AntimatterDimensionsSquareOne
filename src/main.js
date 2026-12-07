import "drag-drop-touch";
import "./shims";
import "./merge-globals";
import { browserCheck, init } from "./game";
import { DEV } from "./env";
import { watchLatestCommit } from "./commit-watcher";

function showErrorOnScreen(label, err) {
  const render = () => {
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:99999;background:#900;color:#fff;padding:16px;font-family:monospace;white-space:pre-wrap;";
    box.textContent = `${label}: ${err && err.stack ? err.stack : err}`;
    (document.body || document.documentElement).appendChild(box);
  };
  if (document.body) {
    render();
  } else {
    window.addEventListener("DOMContentLoaded", render, { once: true });
  }
}

window.addEventListener("error", e => showErrorOnScreen("Window Error", e.error || e.message));
window.addEventListener("unhandledrejection", e => showErrorOnScreen("Promise Error", e.reason));

function hideLoading() {
  const loadingEl = document.getElementById("loading");
  if (loadingEl) {
    loadingEl.style.setProperty("display", "none", "important");
  }
}

const stallTimer = setTimeout(() => {
  showErrorOnScreen("Timeout", "init() is still running after 5s without finishing or throwing.");
}, 5000);

try {
  if (browserCheck()) {
    Promise.resolve()
      .then(() => init())
      .then(() => {
        clearTimeout(stallTimer);
        hideLoading();
      })
      .catch(err => {
        clearTimeout(stallTimer);
        showErrorOnScreen("Init Error", err);
      });
  } else {
    clearTimeout(stallTimer);
    hideLoading();
    const warningEl = document.getElementById("browser-warning");
    if (warningEl) {
      warningEl.style.display = "flex";
    }
  }
} catch (err) {
  clearTimeout(stallTimer);
  showErrorOnScreen("Startup Error", err);
}

if (DEV) watchLatestCommit();
