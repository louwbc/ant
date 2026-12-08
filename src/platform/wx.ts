import { createSfx } from "../audio/sfx";
import type { Platform, Pointer } from "./types";

declare const wx: {
  createCanvas(): HTMLCanvasElement;
  getWindowInfo?(): { windowWidth: number; windowHeight: number; pixelRatio: number };
  getSystemInfoSync?(): { windowWidth: number; windowHeight: number; pixelRatio: number };
  onTouchStart(cb: (event: TouchEventLike) => void): void;
  onTouchMove(cb: (event: TouchEventLike) => void): void;
  onTouchEnd(cb: () => void): void;
  createWebAudioContext?(): unknown;
};

interface TouchLike {
  clientX: number;
  clientY: number;
}

interface TouchEventLike {
  touches: TouchLike[];
}

declare function requestAnimationFrame(cb: (time: number) => void): number;

export function createWxPlatform(): Platform {
  const canvas = wx.createCanvas();
  const info = wx.getWindowInfo
    ? wx.getWindowInfo()
    : wx.getSystemInfoSync!();
  const width = info.windowWidth;
  const height = info.windowHeight;
  const dpr = Math.min(info.pixelRatio || 1, 2);

  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D 不可用");
  }

  let downCb: ((p: Pointer) => void) | null = null;
  let moveCb: ((p: Pointer) => void) | null = null;
  let upCb: (() => void) | null = null;

  wx.onTouchStart((event) => {
    const touch = event.touches[0];
    if (touch) {
      downCb?.({ x: touch.clientX, y: touch.clientY });
    }
  });
  wx.onTouchMove((event) => {
    const touch = event.touches[0];
    if (touch) {
      moveCb?.({ x: touch.clientX, y: touch.clientY });
    }
  });
  wx.onTouchEnd(() => upCb?.());

  return {
    canvas,
    ctx,
    audio: createSfx(() =>
      wx.createWebAudioContext
        ? (wx.createWebAudioContext() as never)
        : null,
    ),
    width,
    height,
    dpr,
    createCanvas(w, h) {
      const c = wx.createCanvas();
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
      return Date.now();
    },
  };
}
