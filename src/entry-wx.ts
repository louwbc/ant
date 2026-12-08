import { App } from "./app";
import { createWxPlatform } from "./platform/wx";

new App(createWxPlatform()).start();
