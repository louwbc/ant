import { createWorldFromLevel, LEVELS } from "./core/levels";
import type { World } from "./core/world";
import type { Platform } from "./platform/types";
import { Hud } from "./render/hud";
import { Renderer } from "./render/renderer";

const STEP = 1 / 60;

export class App {
  private world: World;
  private readonly renderer: Renderer;
  private readonly hud: Hud;
  private levelIndex: number;
  private last = 0;
  private acc = 0;
  private dragging = false;

  constructor(
    private readonly platform: Platform,
    startLevel = 0,
  ) {
    this.levelIndex = Math.min(Math.max(0, startLevel), LEVELS.length - 1);
    this.world = createWorldFromLevel(LEVELS[this.levelIndex]!, 7);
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
      const hasNext = this.levelIndex < LEVELS.length - 1;
      const hit = this.hud.hitTest(p.x, p.y, this.world, hasNext);
      if (hit === "next") {
        this.loadLevel(this.levelIndex + 1);
        return;
      }
      if (hit === "restart") {
        this.loadLevel(this.levelIndex);
        return;
      }
      if (hit === "worker") {
        this.world.spawnWorker();
        return;
      }
      if (hit === "soldier") {
        this.world.spawnSoldier();
        return;
      }
      if (hit === "spitter") {
        this.world.spawnSpitter();
        return;
      }
      if (hit === "tank") {
        this.world.spawnTank();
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

  /** 仅用于演示/截图 */
  drawDemoStroke(): void {
    const nest = this.world.nest;
    if (this.world.enemyNest) {
      const demoKinds = [
        "soldier",
        "soldier",
        "spitter",
        "soldier",
        "tank",
        "soldier",
        "spitter",
        "soldier",
      ] as const;
      for (let i = 0; i < demoKinds.length; i++) {
        this.world.spawnUnitAt("player", demoKinds[i]!, 300 + i * 14, 450);
      }
      for (let i = 0; i < 5; i++) {
        this.world.spawnUnitAt("enemy", "soldier", 1000 - i * 12, 450);
      }
      const enemy = this.world.enemyNest;
      this.world.beginStroke(nest.x + 40, nest.y);
      this.world.extendStroke(500, 470);
      this.world.extendStroke(760, 450);
      this.world.extendStroke(900, 450);
      this.world.extendStroke(enemy.x - 80, enemy.y);
      this.world.endStroke();
      return;
    }

    const node = this.world.nodes[0];
    if (!node) {
      return;
    }
    this.world.beginStroke(nest.x + 50, nest.y);
    this.world.extendStroke(400, 500);
    this.world.extendStroke(node.x, node.y);
    this.world.endStroke();
  }

  fastForward(seconds: number): void {
    const steps = Math.round(seconds / STEP);
    for (let i = 0; i < steps; i++) {
      this.world.step(STEP);
    }
  }

  private loadLevel(index: number): void {
    this.levelIndex = Math.min(Math.max(0, index), LEVELS.length - 1);
    this.world = createWorldFromLevel(
      LEVELS[this.levelIndex]!,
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

    this.renderer.render(dt);
    this.hud.draw(
      this.platform.ctx,
      this.world,
      this.levelIndex < LEVELS.length - 1,
    );
  }
}
