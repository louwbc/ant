import type {
  StrokeIntent,
  Team,
  Unit,
  UnitKind,
} from "../core/world";
import { World } from "../core/world";
import type { AudioSink } from "../audio/sfx";
import { BITE_TIME, HIT_FLASH_TIME } from "../core/combat";
import { createAntSprite, type AntSprite } from "./antSprite";
import { computeViewport, screenToWorldPoint, type Viewport } from "./viewport";

type CanvasFactory = (width: number, height: number) => unknown;

export class Renderer {
  private viewport: Viewport;
  private terrain: unknown;
  private readonly createCanvas: CanvasFactory;
  private readonly sprites: Record<Team, Record<UnitKind, AntSprite>>;
  private readonly dpr: number;
  private readonly audio: AudioSink;
  private shake = 0;
  private particles: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
    color: string;
    size: number;
  }> = [];
  private sparks: Array<{
    x: number;
    y: number;
    flank: number;
    life: number;
    maxLife: number;
  }> = [];
  private readonly viewWidth: number;
  private readonly viewHeight: number;

  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    createCanvas: CanvasFactory,
    private world: World,
    viewWidth: number,
    viewHeight: number,
    dpr: number,
    audio: AudioSink,
  ) {
    this.createCanvas = createCanvas;
    this.viewWidth = viewWidth;
    this.viewHeight = viewHeight;
    this.dpr = dpr;
    this.audio = audio;
    this.viewport = computeViewport(
      world.width,
      world.height,
      viewWidth,
      viewHeight,
    );
    this.terrain = this.buildTerrain(createCanvas);
    this.sprites = {
      player: {
        worker: createAntSprite(createCanvas, "player", "worker"),
        soldier: createAntSprite(createCanvas, "player", "soldier"),
        spitter: createAntSprite(createCanvas, "player", "spitter"),
        tank: createAntSprite(createCanvas, "player", "tank"),
      },
      enemy: {
        worker: createAntSprite(createCanvas, "enemy", "worker"),
        soldier: createAntSprite(createCanvas, "enemy", "soldier"),
        spitter: createAntSprite(createCanvas, "enemy", "spitter"),
        tank: createAntSprite(createCanvas, "enemy", "tank"),
      },
    };
  }

  setWorld(world: World): void {
    this.world = world;
    this.viewport = computeViewport(
      world.width,
      world.height,
      this.viewWidth,
      this.viewHeight,
    );
    this.terrain = this.buildTerrain(this.createCanvas);
    this.particles = [];
    this.sparks = [];
    this.shake = 0;
  }

  screenToWorld(x: number, y: number): { x: number; y: number } {
    return screenToWorldPoint(x, y, this.viewport);
  }

  render(dt: number): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = "#0a0814";
    ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);

    const shakeX = (Math.random() - 0.5) * this.shake * 14;
    const shakeY = (Math.random() - 0.5) * this.shake * 14;
    this.shake = Math.max(0, this.shake - dt * 4);

    ctx.save();
    ctx.translate(this.viewport.offsetX + shakeX, this.viewport.offsetY + shakeY);
    ctx.scale(this.viewport.scale, this.viewport.scale);

    ctx.drawImage(this.terrain as HTMLCanvasElement, 0, 0);
    this.drawNodes();
    this.drawStrokes();
    this.drawNests();
    this.drawAnts();
    this.drawProjectiles();
    this.updateEffects(dt);
    this.drawEffects();

    ctx.restore();

    this.drawVignette();
  }

  private drawStrokes(): void {
    const ctx = this.ctx;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (const stroke of this.world.strokes) {
      if (stroke.points.length < 2) {
        continue;
      }
      const alpha = Math.max(0, stroke.life / stroke.maxLife);

      ctx.strokeStyle = `rgba(255,150,60,${0.10 * alpha})`;
      ctx.lineWidth = 50;
      this.trace(stroke.points);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255,165,70,${0.34 * alpha})`;
      ctx.lineWidth = 18;
      this.trace(stroke.points);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255,240,210,${0.55 * alpha})`;
      ctx.lineWidth = 3;
      this.trace(stroke.points);
      ctx.stroke();
    }
  }

  private trace(points: Array<{ x: number; y: number }>): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(points[0]!.x, points[0]!.y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i]!.x, points[i]!.y);
    }
  }

  private drawNodes(): void {
    const ctx = this.ctx;
    for (const node of this.world.nodes) {
      if (node.food <= 0) {
        continue;
      }
      const ratio = node.food / node.capacity;
      const size = 14 + 24 * Math.sqrt(ratio);
      ctx.save();
      ctx.translate(node.x, node.y);
      ctx.fillStyle = "rgba(0,0,0,.3)";
      ctx.beginPath();
      ctx.ellipse(0, size * 0.5, size * 1.1, size * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();

      const blobs: Array<[number, number, number]> = [
        [-0.55, 0.1, 0.42],
        [0, -0.35, 0.5],
        [0.5, 0.05, 0.38],
        [-0.1, 0.35, 0.36],
        [0.35, -0.3, 0.28],
      ];
      for (const [bx, by, br] of blobs) {
        const r = size * br;
        const grad = ctx.createRadialGradient(
          bx * size - r * 0.3,
          by * size - r * 0.35,
          r * 0.1,
          bx * size,
          by * size,
          r,
        );
        grad.addColorStop(0, "#f6e39a");
        grad.addColorStop(0.65, "#e0a93c");
        grad.addColorStop(1, "#a8701f");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(bx * size, by * size, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawNests(): void {
    this.drawNest(this.world.playerNest, "player");
    if (this.world.enemyNest) {
      this.drawNest(this.world.enemyNest, "enemy");
    }
  }

  private drawNest(
    nest: { x: number; y: number },
    team: Team,
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(nest.x, nest.y);

    ctx.fillStyle = "rgba(0,0,0,.4)";
    ctx.beginPath();
    ctx.ellipse(0, 20, 92, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    const mound = ctx.createRadialGradient(-20, -30, 8, 0, 0, 96);
    if (team === "player") {
      mound.addColorStop(0, "#b78252");
      mound.addColorStop(1, "#4a3120");
    } else {
      mound.addColorStop(0, "#7f93ab");
      mound.addColorStop(1, "#2c3744");
    }
    ctx.fillStyle = mound;
    ctx.beginPath();
    ctx.moveTo(-84, 6);
    ctx.bezierCurveTo(-82, -42, -40, -70, 0, -70);
    ctx.bezierCurveTo(40, -70, 82, -42, 84, 6);
    ctx.bezierCurveTo(84, 28, 40, 38, 0, 38);
    ctx.bezierCurveTo(-40, 38, -84, 28, -84, 6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#120c07";
    ctx.beginPath();
    ctx.ellipse(0, 6, 28, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawAnts(): void {
    for (const ant of this.world.ants) {
      this.drawAnt(ant, this.sprites[ant.team][ant.kind]);
    }
  }

  private drawAnt(ant: Unit, sprite: AntSprite): void {
    const ctx = this.ctx;

    // 出招时向前扑一下
    let lunge = 0;
    if (ant.biteTimer > 0) {
      const t = 1 - ant.biteTimer / BITE_TIME;
      lunge = Math.sin(t * Math.PI) * 5;
    }

    ctx.save();
    ctx.translate(
      ant.x + Math.cos(ant.angle) * lunge,
      ant.y + Math.sin(ant.angle) * lunge,
    );
    ctx.rotate(ant.angle);
    ctx.drawImage(
      sprite.image as HTMLCanvasElement,
      -sprite.width / 2,
      -sprite.height / 2,
      sprite.width,
      sprite.height,
    );

    // 受击闪白
    if (ant.hitFlash > 0) {
      ctx.globalAlpha = (ant.hitFlash / HIT_FLASH_TIME) * 0.4;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(0, 0, sprite.width * 0.34, sprite.height * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // 工蚁叼着食物时，嘴边多一颗琥珀色颗粒
    if (ant.kind === "worker" && ant.carrying > 0) {
      ctx.fillStyle = "#ffe08a";
      ctx.beginPath();
      ctx.arc(sprite.width * 0.32, 0, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawProjectiles(): void {
    const ctx = this.ctx;
    for (const p of this.world.projectiles) {
      const angle = Math.atan2(p.ty - p.y, p.tx - p.x);
      const color = p.team === "player" ? "198,255,122" : "134,230,255";
      ctx.strokeStyle = `rgba(${color},.45)`;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p.x - Math.cos(angle) * 9, p.y - Math.sin(angle) * 9);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      ctx.fillStyle = `rgb(${color})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private updateEffects(dt: number): void {
    const hadHit = this.world.hits.length > 0;
    const hadNestHit = this.world.nestHits.length > 0;
    const destroyed = this.world.nestDestroyed.length > 0;

    for (const hit of this.world.hits) {
      if (this.sparks.length >= 8) {
        break;
      }
      this.sparks.push({ x: hit.x, y: hit.y, flank: hit.flank, life: 0.18, maxLife: 0.18 });
    }
    this.world.hits.length = 0;

    if (hadHit) {
      this.audio.play("hit");
    }
    if (hadNestHit || destroyed) {
      this.audio.play("nest");
      this.shake = Math.min(1, this.shake + (destroyed ? 1 : 0.35));
    }
    this.world.nestHits.length = 0;

    for (const burst of this.world.nestDestroyed) {
      const colors: Record<Team, string> = {
        player: "#ff9d3d",
        enemy: "#4fa8ff",
      };
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = 40 + Math.random() * 140;
        this.particles.push({
          x: burst.x,
          y: burst.y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          life: 0.8,
          maxLife: 0.8,
          color: i % 4 === 0 ? "#ffe0a0" : colors[burst.team],
          size: 2 + Math.random() * 3,
        });
      }
    }
    this.world.nestDestroyed.length = 0;

    const colors: Record<Team, string> = { player: "#ff9d3d", enemy: "#4fa8ff" };
    const hadDeath = this.world.deaths.length > 0;
    for (const death of this.world.deaths) {
      for (let i = 0; i < 5; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = 20 + Math.random() * 50;
        this.particles.push({
          x: death.x,
          y: death.y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          life: 0.5,
          maxLife: 0.5,
          color: colors[death.team],
          size: 1.5 + Math.random() * 2,
        });
      }
    }
    this.world.deaths.length = 0;
    if (hadDeath) {
      this.audio.play("death");
    }

    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.9;
      p.vy *= 0.9;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const spark of this.sparks) {
      spark.life -= dt;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
  }

  private drawEffects(): void {
    const ctx = this.ctx;

    for (const spark of this.sparks) {
      const k = 1 - spark.life / spark.maxLife;
      const r = 3 + k * 7;
      ctx.strokeStyle =
        spark.flank > 1.2
          ? `rgba(255,226,150,${(1 - k) * 0.9})`
          : `rgba(255,255,255,${(1 - k) * 0.7})`;
      ctx.lineWidth = spark.flank > 1.2 ? 1.6 : 1.2;
      ctx.lineCap = "round";
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + k * 0.8;
        ctx.beginPath();
        ctx.moveTo(spark.x + Math.cos(a) * r * 0.4, spark.y + Math.sin(a) * r * 0.4);
        ctx.lineTo(spark.x + Math.cos(a) * r, spark.y + Math.sin(a) * r);
        ctx.stroke();
      }
    }

    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private drawVignette(): void {
    const ctx = this.ctx;
    const gradient = ctx.createRadialGradient(
      this.viewWidth / 2,
      this.viewHeight / 2,
      this.viewHeight * 0.35,
      this.viewWidth / 2,
      this.viewHeight / 2,
      this.viewHeight * 0.95,
    );
    gradient.addColorStop(0, "rgba(0,0,0,0)");
    gradient.addColorStop(1, "rgba(0,0,0,.55)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);
  }

  private buildTerrain(createCanvas: CanvasFactory): unknown {
    const canvas = createCanvas(this.world.width, this.world.height) as HTMLCanvasElement;
    const g = canvas.getContext("2d");
    if (!g) {
      return canvas;
    }

    const base = g.createRadialGradient(
      this.world.width / 2,
      this.world.height / 2,
      60,
      this.world.width / 2,
      this.world.height / 2,
      1050,
    );
    base.addColorStop(0, "#41532f");
    base.addColorStop(0.55, "#2f3f26");
    base.addColorStop(1, "#151d13");
    g.fillStyle = base;
    g.fillRect(0, 0, this.world.width, this.world.height);

    let seed = 20261208;
    const rnd = (): number => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    // 地表色斑
    for (let i = 0; i < 70; i++) {
      const x = rnd() * this.world.width;
      const y = rnd() * this.world.height;
      const r = 40 + rnd() * 150;
      g.globalAlpha = 0.15 + rnd() * 0.18;
      g.fillStyle = rnd() > 0.5 ? "#3a4c2a" : "#293720";
      g.beginPath();
      g.ellipse(x, y, r, r * 0.45, rnd() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;

    const terrain = this.world.terrain;
    const cell = terrain.cellSize;

    // 先画可通行的特殊地面（草、泥、水），岩石最后盖上去
    for (let cy = 0; cy < terrain.rows; cy++) {
      for (let cx = 0; cx < terrain.cols; cx++) {
        const type = terrain.typeAtCell(cx, cy);
        const x = cx * cell;
        const y = cy * cell;

        if (type === "grass") {
          g.fillStyle = "rgba(86,124,56,.5)";
          g.fillRect(x - 1, y - 1, cell + 2, cell + 2);
          g.strokeStyle = "rgba(120,160,80,.55)";
          g.lineWidth = 1.6;
          for (let i = 0; i < 3; i++) {
            const bx = x + 6 + rnd() * (cell - 12);
            const by = y + cell - 4;
            g.beginPath();
            g.moveTo(bx, by);
            g.quadraticCurveTo(bx + (rnd() - 0.5) * 8, by - 12, bx + (rnd() - 0.5) * 14, by - 20);
            g.stroke();
          }
        } else if (type === "mud") {
          g.fillStyle = "rgba(92,66,40,.6)";
          g.fillRect(x - 1, y - 1, cell + 2, cell + 2);
          g.fillStyle = "rgba(140,104,62,.45)";
          for (let i = 0; i < 4; i++) {
            g.beginPath();
            g.arc(x + 4 + rnd() * (cell - 8), y + 4 + rnd() * (cell - 8), 1 + rnd() * 1.6, 0, Math.PI * 2);
            g.fill();
          }
        } else if (type === "water") {
          g.fillStyle = "rgba(48,104,140,.72)";
          g.fillRect(x - 1, y - 1, cell + 2, cell + 2);
          g.strokeStyle = "rgba(150,210,235,.35)";
          g.lineWidth = 1.2;
          for (let i = 0; i < 2; i++) {
            const wy = y + 8 + i * 12;
            g.beginPath();
            g.moveTo(x + 3, wy);
            g.quadraticCurveTo(x + cell / 2, wy - 3, x + cell - 3, wy);
            g.stroke();
          }
        }
      }
    }

    // 岩石：先铺暗底把整片墙连起来，再叠不规则岩块
    g.fillStyle = "#343947";
    for (let cy = 0; cy < terrain.rows; cy++) {
      for (let cx = 0; cx < terrain.cols; cx++) {
        if (terrain.typeAtCell(cx, cy) !== "rock") {
          continue;
        }
        g.fillRect(cx * cell - 1, cy * cell - 1, cell + 2, cell + 2);
      }
    }

    for (let cy = 0; cy < terrain.rows; cy++) {
      for (let cx = 0; cx < terrain.cols; cx++) {
        if (terrain.typeAtCell(cx, cy) !== "rock") {
          continue;
        }
        const x = cx * cell + cell / 2 + (rnd() - 0.5) * 10;
        const y = cy * cell + cell / 2 + (rnd() - 0.5) * 10;
        const r = cell * 0.72 + rnd() * 6;
        const grad = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
        grad.addColorStop(0, "#78809a");
        grad.addColorStop(1, "#454a5b");
        g.fillStyle = grad;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }
    }

    // 顶部亮边，让岩墙有体积感
    g.strokeStyle = "rgba(160,170,195,.25)";
    g.lineWidth = 2;
    for (let cy = 0; cy < terrain.rows; cy++) {
      for (let cx = 0; cx < terrain.cols; cx++) {
        if (terrain.typeAtCell(cx, cy) !== "rock") {
          continue;
        }
        if (terrain.typeAtCell(cx, cy - 1) === "rock") {
          continue;
        }
        g.beginPath();
        g.moveTo(cx * cell, cy * cell + 2);
        g.lineTo(cx * cell + cell, cy * cell + 2);
        g.stroke();
      }
    }

    return canvas;
  }
}
