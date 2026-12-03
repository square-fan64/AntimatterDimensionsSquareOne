import "drag-drop-touch";
import "./shims";
import "./merge-globals";
import { browserCheck, init } from "./game";
import { DEV } from "./env";
import { watchLatestCommit } from "./commit-watcher";

function hideLoading() {
  const loadingEl = document.getElementById("loading");
  if (loadingEl) {
    loadingEl.style.display = "none";
  }
}

if (browserCheck()) {
  Promise.resolve()
    .then(() => init())
    .then(() => {
      hideLoading();
    })
    .catch(err => {
      // eslint-disable-next-line no-console
      console.error("Failed to initialize game:", err);
      const loadingEl = document.getElementById("loading");
      if (loadingEl) {
        loadingEl.textContent = "Failed to initialize game. Check console for details.";
      }
    });
} else {
  hideLoading();
  const warningEl = document.getElementById("browser-warning");
  if (warningEl) {
    warningEl.style.display = "flex";
  }
}
