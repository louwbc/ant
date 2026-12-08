import type { Ant } from "../core/world";
import { World } from "../core/world";
import { createAntSprite, type AntSprite } from "./antSprite";

type CanvasFactory = (width: number, height: number) => unknown;

export class Renderer {
  private readonly scale: number;
  private readonly offsetX: number;
  private readonly offsetY: number;
  private readonly terrain: unknown;
  private readonly sprite: AntSprite;
  private readonly dpr: number;
  private readonly viewWidth: number;
  private readonly viewHeight: number;

  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    createCanvas: CanvasFactory,
    private world: World,
    viewWidth: number,
    viewHeight: number,
    dpr: number,
  ) {
    this.viewWidth = viewWidth;
    this.viewHeight = viewHeight;
    this.dpr = dpr;
    this.scale = Math.min(viewWidth / world.width, viewHeight / world.height);
    this.offsetX = (viewWidth - world.width * this.scale) / 2;
    this.offsetY = (viewHeight - world.height * this.scale) / 2;
    this.terrain = this.buildTerrain(createCanvas);
    this.sprite = createAntSprite(createCanvas);
  }

  setWorld(world: World): void {
    this.world = world;
  }

  screenToWorld(x: number, y: number): { x: number; y: number } {
    return {
      x: (x - this.offsetX) / this.scale,
      y: (y - this.offsetY) / this.scale,
    };
  }

  render(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = "#0a0814";
    ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);

    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    ctx.drawImage(this.terrain as HTMLCanvasElement, 0, 0);
    this.drawNodes();
    this.drawStrokes();
    this.drawNest();
    this.drawAnts();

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

  private drawNest(): void {
    const ctx = this.ctx;
    const nest = this.world.nest;
    ctx.save();
    ctx.translate(nest.x, nest.y);

    ctx.fillStyle = "rgba(0,0,0,.4)";
    ctx.beginPath();
    ctx.ellipse(0, 20, 92, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    const mound = ctx.createRadialGradient(-20, -30, 8, 0, 0, 96);
    mound.addColorStop(0, "#b78252");
    mound.addColorStop(1, "#4a3120");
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
    const ctx = this.ctx;
    const sprite = this.sprite;
    for (const ant of this.world.ants) {
      this.drawAnt(ant, sprite);
    }
  }

  private drawAnt(ant: Ant, sprite: AntSprite): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(ant.x, ant.y);
    ctx.rotate(ant.angle);
    ctx.drawImage(
      sprite.image as HTMLCanvasElement,
      -sprite.width / 2,
      -sprite.height / 2,
      sprite.width,
      sprite.height,
    );
    ctx.restore();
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

    const rocks: Array<[number, number, number]> = [
      [320, 180, 1],
      [1180, 700, 1.1],
      [760, 140, 0.75],
      [520, 760, 0.85],
      [1380, 240, 0.7],
    ];
    for (const [x, y, s] of rocks) {
      g.save();
      g.translate(x, y);
      g.scale(s, s);
      g.fillStyle = "rgba(0,0,0,.28)";
      g.beginPath();
      g.ellipse(6, 14, 50, 17, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#5b6070";
      g.strokeStyle = "#393d49";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(-44, -8);
      g.lineTo(-22, -34);
      g.lineTo(18, -38);
      g.lineTo(46, -12);
      g.lineTo(34, 18);
      g.lineTo(-12, 24);
      g.lineTo(-40, 12);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    }

    return canvas;
  }
}
