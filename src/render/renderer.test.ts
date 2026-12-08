import { describe, expect, it } from "vitest";
import type { AudioSink } from "../audio/sfx";
import { TerrainGrid } from "../core/terrain";
import { World } from "../core/world";
import { Renderer } from "./renderer";
import { computeViewport } from "./viewport";

const audio: AudioSink = {
  init() {},
  play() {},
  setMuted() {},
  isMuted() {
    return false;
  },
};

function fakeContext(): CanvasRenderingContext2D {
  const gradient = { addColorStop() {} };
  return new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === "createRadialGradient" || prop === "createLinearGradient") {
          return () => gradient;
        }
        return () => undefined;
      },
      set() {
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;
}

function fakeCanvas(width: number, height: number): HTMLCanvasElement {
  return {
    width,
    height,
    getContext: () => fakeContext(),
  } as unknown as HTMLCanvasElement;
}

describe("渲染器切关", () => {
  it("setWorld 会为新关卡重建地形，而不是沿用上一关", () => {
    const worldA = new World({ width: 1600, height: 900, startWorkers: 0 });
    const made: Array<[number, number]> = [];
    const renderer = new Renderer(
      fakeContext(),
      (w, h) => {
        made.push([w, h]);
        return fakeCanvas(w, h);
      },
      worldA,
      1600,
      900,
      1,
      audio,
    );

    const afterConstructor = made.length;
    expect(afterConstructor).toBeGreaterThan(0);

    const terrain = new TerrainGrid(1200, 700, 32);
    terrain.setRect("rock", 5, 5, 2, 2);
    const worldB = new World({
      width: 1200,
      height: 700,
      startWorkers: 0,
      terrain,
    });
    renderer.setWorld(worldB);

    expect(made.length).toBe(afterConstructor + 1);
    expect(made[made.length - 1]).toEqual([1200, 700]);
    const vp = computeViewport(1200, 700, 1600, 900);
    const center = renderer.screenToWorld(
      vp.offsetX + 600 * vp.scale,
      vp.offsetY + 350 * vp.scale,
    );
    expect(center.x).toBeCloseTo(600, 6);
    expect(center.y).toBeCloseTo(350, 6);
  });
});
