import { build } from "esbuild";
import { copyFile, mkdir } from "node:fs/promises";

await mkdir("dist-wx", { recursive: true });

await build({
  entryPoints: ["src/entry-wx.ts"],
  bundle: true,
  format: "iife",
  platform: "neutral",
  target: "es2018",
  outfile: "dist-wx/game.js",
  minify: true,
  legalComments: "none",
  logLevel: "info",
});

await copyFile("wechat/game.json", "dist-wx/game.json");
await copyFile("wechat/project.config.json", "dist-wx/project.config.json");

console.log("微信小游戏构建完成：dist-wx/（用微信开发者工具打开该目录）");
