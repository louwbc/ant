import { createRng, type Rng } from "./rng";
import { TrailField } from "./trail";
import type { Vec2 } from "./types";

export const STROKE_LIFE = 20;
export const BRUSH_RADIUS = 60;

export interface Ant {
  id: number;
  x: number;
  y: number;
  angle: number;
  speed: number;
}

export interface Stroke {
  points: Vec2[];
  life: number;
  maxLife: number;
}

export interface WorldOptions {
  width: number;
  height: number;
  antCount?: number;
  seed?: number;
}

export class World {
  readonly width: number;
  readonly height: number;
  readonly field: TrailField;
  readonly nest: Vec2;
  readonly ants: Ant[] = [];
  strokes: Stroke[] = [];
  time = 0;

  private readonly rng: Rng;
  private current: Stroke | null = null;
  private nextId = 1;

  constructor(options: WorldOptions) {
    this.width = options.width;
    this.height = options.height;
    this.field = new TrailField(this.width, this.height, 24);
    this.rng = createRng(options.seed ?? 1);
    this.nest = { x: 180, y: this.height / 2 };

    const count = options.antCount ?? 30;
    for (let i = 0; i < count; i++) {
      this.ants.push({
        id: this.nextId++,
        x: this.nest.x + (this.rng.next() - 0.5) * 90,
        y: this.nest.y + (this.rng.next() - 0.5) * 90,
        angle: 0,
        speed: 90 + this.rng.next() * 25,
      });
    }
  }

  beginStroke(x: number, y: number): void {
    this.current = {
      points: [{ x, y }],
      life: STROKE_LIFE,
      maxLife: STROKE_LIFE,
    };
    this.strokes.push(this.current);
  }

  extendStroke(x: number, y: number): void {
    const stroke = this.current;
    if (!stroke) {
      return;
    }
    const last = stroke.points[stroke.points.length - 1]!;
    if (Math.hypot(x - last.x, y - last.y) < 2) {
      return;
    }
    this.field.paintSegment(last.x, last.y, x, y, BRUSH_RADIUS);
    stroke.points.push({ x, y });
  }

  endStroke(): void {
    const stroke = this.current;
    this.current = null;
    if (stroke && stroke.points.length < 2) {
      this.strokes = this.strokes.filter((s) => s !== stroke);
    }
  }

  step(dt: number): void {
    this.time += dt;

    for (const stroke of this.strokes) {
      stroke.life -= dt;
    }
    this.strokes = this.strokes.filter((s) => s.life > 0);
    this.field.step(dt, STROKE_LIFE);

    for (const ant of this.ants) {
      this.updateAnt(ant, dt);
    }
  }

  private updateAnt(ant: Ant, dt: number): void {
    const sample = this.field.sample(ant.x, ant.y);
    if (sample.strength < 0.05) {
      return;
    }

    // 每只蚂蚁带一点横向摆动，形成流动的蚁群而不是一条线
    const wobble = Math.sin(this.time * 5 + ant.id * 1.7) * 0.22;
    const dx = sample.x - sample.y * wobble;
    const dy = sample.y + sample.x * wobble;
    const len = Math.hypot(dx, dy) || 1;

    ant.angle = Math.atan2(dy, dx);
    ant.x += (dx / len) * ant.speed * dt;
    ant.y += (dy / len) * ant.speed * dt;

    const pad = 10;
    ant.x = Math.min(this.width - pad, Math.max(pad, ant.x));
    ant.y = Math.min(this.height - pad, Math.max(pad, ant.y));
  }
}
