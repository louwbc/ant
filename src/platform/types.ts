import type { AudioSink } from "../audio/sfx";

export interface Pointer {
  x: number;
  y: number;
}

export interface Platform {
  readonly canvas: unknown;
  readonly ctx: CanvasRenderingContext2D;
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
  createCanvas(width: number, height: number): unknown;
  onDown(cb: (p: Pointer) => void): void;
  onMove(cb: (p: Pointer) => void): void;
  onUp(cb: () => void): void;
  raf(cb: (time: number) => void): void;
  now(): number;
  audio: AudioSink;
}
