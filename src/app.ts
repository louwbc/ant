import { World } from "./core/world";
import type { Platform } from "./platform/types";
import { Renderer } from "./render/renderer";

const WORLD_WIDTH = 1600;
const WORLD_HEIGHT = 900;
const STEP = 1 / 60;

export class App {
  private readonly world: World;
  private readonly renderer: Renderer;
  private last = 0;
  private acc = 0;
  private dragging = false;

  constructor(private readonly platform: Platform) {
    this.world = new World({
      width: WORLD_WIDTH,
      height: WORLD_HEIGHT,
      antCount: 40,
      seed: 7,
    });

    this.renderer = new Renderer(
      platform.ctx,
      (w, h) => platform.createCanvas(w, h),
      this.world,
      platform.width,
      platform.height,
      platform.dpr,
    );

    platform.onDown((p) => {
      const w = this.renderer.screenToWorld(p.x, p.y);
      this.dragging = true;
      this.world.beginStroke(w.x, w.y);
    });

    platform.onMove((p) => {
      if (!this.dragging) {
        return;
      }
      const w = this.renderer.screenToWorld(p.x, p.y);
      this.world.extendStroke(w.x, w.y);
    });

    platform.onUp(() => {
      if (!this.dragging) {
        return;
      }
      this.dragging = false;
      this.world.endStroke();
    });
  }

  /** 仅用于演示/截图：程序化画一条 S 形路线 */
  drawDemoStroke(): void {
    const points = [
      [220, 450],
      [420, 430],
      [620, 470],
      [820, 440],
      [1020, 480],
      [1220, 440],
    ] as const;
    this.world.beginStroke(points[0]![0], points[0]![1]);
    for (let i = 1; i < points.length; i++) {
      this.world.extendStroke(points[i]![0], points[i]![1]);
    }
    this.world.endStroke();
  }

  start(): void {
    this.last = this.platform.now();
    const loop = (): void => {
      this.frame();
      this.platform.raf(loop);
    };
    this.platform.raf(loop);
  }

  private frame(): void {
    const now = this.platform.now();
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.acc += dt;

    let guard = 0;
    while (this.acc >= STEP && guard++ < 8) {
      this.world.step(STEP);
      this.acc -= STEP;
    }

    this.renderer.render();
  }
}
