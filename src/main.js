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
function hideLoading() {
  const loadingEl = document.getElementById("loading");
  if (loadingEl) {
    loadingEl.style.setProperty("display", "none", "important");
  }
}

try {
  if (browserCheck()) {
    Promise.resolve()
      .then(() => init())
      .catch(err => {
        // eslint-disable-next-line no-console
        console.error("Failed to initialize game:", err);
      })
      .finally(() => {
        hideLoading();
      });
  } else {
    hideLoading();
    const warningEl = document.getElementById("browser-warning");
    if (warningEl) {
      warningEl.style.display = "flex";
    }
  }
} catch (err) {
  // eslint-disable-next-line no-console
  console.error("Startup error:", err);
  hideLoading();
}

