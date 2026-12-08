import { App } from "./app";
import { createWebPlatform } from "./platform/web";
import { parseStartLevel } from "./startLevel";

const params = new URLSearchParams(location.search);
const app = new App(createWebPlatform(), parseStartLevel(params.get("level")));

if (params.has("paused")) {
  setTimeout(() => app.pauseForDemo(), 300);
}

if (params.has("demo")) {
  const ff = Number(params.get("ff") ?? "0");
  setTimeout(() => {
    app.drawDemoStroke();
    if (Number.isFinite(ff) && ff > 0) {
      app.fastForward(ff);
    }
  }, 150);
}

app.start();
