import { createSfx } from "../audio/sfx";
import type { Platform, Pointer } from "./types";

export function createWebPlatform(): Platform {
  const canvas = document.getElementById("game") as HTMLCanvasElement;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D 不可用");
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  let downCb: ((p: Pointer) => void) | null = null;
  let moveCb: ((p: Pointer) => void) | null = null;
  let upCb: (() => void) | null = null;

  canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture(event.pointerId);
    downCb?.({ x: event.clientX, y: event.clientY });
  });
  canvas.addEventListener("pointermove", (event) => {
    moveCb?.({ x: event.clientX, y: event.clientY });
  });
  window.addEventListener("pointerup", () => upCb?.());
  window.addEventListener("pointercancel", () => upCb?.());

  return {
    canvas,
    ctx,
    audio: createSfx(() => {
      if (typeof AudioContext === "undefined") {
        return null;
      }
      try {
        return new AudioContext();
      } catch {
        return null;
      }
    }),
    width,
    height,
    dpr,
    createCanvas(w, h) {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      return c;
    },
    onDown(cb) {
      downCb = cb;
    },
    onMove(cb) {
      moveCb = cb;
    },
    onUp(cb) {
      upCb = cb;
    },
    raf(cb) {
      requestAnimationFrame(cb);
    },
    now() {
      return performance.now();
    },
  };
}
