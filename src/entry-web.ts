import { App } from "./app";
import { createWebPlatform } from "./platform/web";

const params = new URLSearchParams(location.search);
const level = Number(params.get("level") ?? "1");
const app = new App(createWebPlatform(), Math.max(0, level - 1));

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
