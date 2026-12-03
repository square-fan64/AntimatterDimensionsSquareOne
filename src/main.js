import "drag-drop-touch";
import "./shims";
import "./merge-globals";
import { browserCheck, init } from "./game";
import { DEV } from "./env";
import { watchLatestCommit } from "./commit-watcher";

if (browserCheck()) {
  Promise.resolve(init()).then(() => {
    const loadingEl = document.getElementById("loading");
    if (loadingEl) {
      loadingEl.style.display = "none";
    }
  });
}

if (DEV) watchLatestCommit();
