import { App } from "./app";
import { createWebPlatform } from "./platform/web";

const app = new App(createWebPlatform());

const params = new URLSearchParams(location.search);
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
