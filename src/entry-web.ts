import { App } from "./app";
import { createWebPlatform } from "./platform/web";

const app = new App(createWebPlatform());

if (new URLSearchParams(location.search).has("demo")) {
  setTimeout(() => app.drawDemoStroke(), 200);
}

app.start();
