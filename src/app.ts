import { createWorldFromLevel, LEVEL_1 } from "./core/levels";
import { World } from "./core/world";
import type { Platform } from "./platform/types";
import { Hud } from "./render/hud";
import { Renderer } from "./render/renderer";

const STEP = 1 / 60;

export class App {
  private world: World;
  private readonly renderer: Renderer;
  private readonly hud: Hud;
  private last = 0;
  private acc = 0;
  private dragging = false;

  constructor(private readonly platform: Platform) {
    this.world = createWorldFromLevel(LEVEL_1, 7);
    this.hud = new Hud(platform.width, platform.height);

    this.renderer = new Renderer(
      platform.ctx,
      (w, h) => platform.createCanvas(w, h),
      this.world,
      platform.width,
      platform.height,
      platform.dpr,
    );

    platform.onDown((p) => {
      const hit = this.hud.hitTest(p.x, p.y, this.world);
      if (hit === "restart") {
        this.reset();
        return;
      }
      if (hit === "spawn") {
        this.world.spawnWorker();
        return;
      }
      if (this.world.over) {
        return;
      }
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

  /** 仅用于演示/截图：从巢口画一条线到第一个食物堆 */
  drawDemoStroke(): void {
    const node = this.world.nodes[this.world.nodes.length - 1];
    if (!node) {
      return;
    }
    const nest = this.world.nest;
    // 穿过岩墙缺口，展示地形对路线的影响
    this.world.beginStroke(nest.x + 50, nest.y);
    this.world.extendStroke(400, 500);
    this.world.extendStroke(700, 470);
    this.world.extendStroke(860, 430);
    this.world.extendStroke(980, 420);
    this.world.extendStroke(node.x, node.y);
    this.world.endStroke();
  }

  /** 仅用于演示/验收：同步推进若干秒 */
  fastForward(seconds: number): void {
    const steps = Math.round(seconds / STEP);
    for (let i = 0; i < steps; i++) {
      this.world.step(STEP);
    }
  }

  private reset(): void {
    this.world = createWorldFromLevel(
      LEVEL_1,
      Math.floor(Math.random() * 1_000_000),
    );
    this.renderer.setWorld(this.world);
    this.dragging = false;
    this.acc = 0;
    this.last = this.platform.now();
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
    this.hud.draw(this.platform.ctx, this.world);
  }
}
