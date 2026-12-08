import { createRng, type Rng } from "./rng";
import { TrailField } from "./trail";
import type { Vec2 } from "./types";

export const STROKE_LIFE = 20;
export const BRUSH_RADIUS = 60;
export const CARRY = 3;
export const WORKER_COST = 15;
export const NODE_RADIUS = 34;

export type WorkerState = "seek" | "toNode" | "toNest";

export interface Ant {
  id: number;
  x: number;
  y: number;
  angle: number;
  speed: number;
  state: WorkerState;
  nodeId: number | null;
  carrying: number;
}

export interface FoodNode {
  id: number;
  x: number;
  y: number;
  food: number;
  capacity: number;
  radius: number;
}

export interface Stroke {
  points: Vec2[];
  life: number;
  maxLife: number;
}

export interface WorldOptions {
  width: number;
  height: number;
  seed?: number;
  startWorkers?: number;
  startFood?: number;
  timeLimit?: number;
  target?: number;
  nodes?: Array<{ x: number; y: number; food: number }>;
}

export interface WorldResult {
  win: boolean;
  reason: "target" | "time";
}

export class World {
  readonly width: number;
  readonly height: number;
  readonly field: TrailField;
  readonly nest: Vec2;
  readonly target: number;
  readonly timeLimit: number;

  readonly ants: Ant[] = [];
  readonly nodes: FoodNode[] = [];
  strokes: Stroke[] = [];

  food: number;
  collected = 0;
  time = 0;
  over: WorldResult | null = null;

  private readonly rng: Rng;
  private current: Stroke | null = null;
  private nextId = 1;

  constructor(options: WorldOptions) {
    this.width = options.width;
    this.height = options.height;
    this.field = new TrailField(this.width, this.height, 24);
    this.rng = createRng(options.seed ?? 1);
    this.nest = { x: 180, y: this.height / 2 };
    this.food = options.startFood ?? 0;
    this.target = options.target ?? 100;
    this.timeLimit = options.timeLimit ?? 90;

    this.nodes = (options.nodes ?? []).map((node, index) => ({
      id: index + 1,
      x: node.x,
      y: node.y,
      food: node.food,
      capacity: node.food,
      radius: NODE_RADIUS,
    }));

    const workers = options.startWorkers ?? 0;
    for (let i = 0; i < workers; i++) {
      this.spawnAntAtNest();
    }
  }

  get workerCount(): number {
    return this.ants.length;
  }

  spawnWorker(): boolean {
    if (this.over || this.food < WORKER_COST) {
      return false;
    }
    this.food -= WORKER_COST;
    this.spawnAntAtNest();
    return true;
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
    if (this.over) {
      return;
    }
    this.time += dt;

    for (const stroke of this.strokes) {
      stroke.life -= dt;
    }
    this.strokes = this.strokes.filter((s) => s.life > 0);
    this.field.step(dt, STROKE_LIFE);

    for (const ant of this.ants) {
      this.updateWorker(ant, dt);
    }

    if (this.collected >= this.target) {
      this.over = { win: true, reason: "target" };
    } else if (this.time >= this.timeLimit) {
      this.over = { win: false, reason: "time" };
    }
  }

  private spawnAntAtNest(): void {
    const jitter = () => (this.rng.next() - 0.5) * 90;
    // 新工蚁会跟随已有工蚁的采集目标（真实蚁群的信息素记忆）
    const teacher = this.ants.find(
      (ant) => ant.nodeId !== null && (this.findNode(ant.nodeId)?.food ?? 0) > 0,
    );
    this.ants.push({
      id: this.nextId++,
      x: this.nest.x + jitter(),
      y: this.nest.y + jitter(),
      angle: 0,
      speed: 95 + this.rng.next() * 20,
      state: teacher ? "toNode" : "seek",
      nodeId: teacher ? teacher.nodeId : null,
      carrying: 0,
    });
  }

  private updateWorker(ant: Ant, dt: number): void {
    if (ant.state === "toNest") {
      if (Math.hypot(ant.x - this.nest.x, ant.y - this.nest.y) <= 26) {
        this.food += ant.carrying;
        this.collected += ant.carrying;
        ant.carrying = 0;
        const node = this.findNode(ant.nodeId);
        if (node && node.food > 0) {
          ant.state = "toNode";
        } else {
          ant.state = "seek";
          ant.nodeId = null;
        }
      } else {
        this.moveToward(ant, this.nest, dt);
      }
      return;
    }

    if (ant.state === "toNode") {
      const node = this.findNode(ant.nodeId);
      if (!node || node.food <= 0) {
        ant.state = "seek";
        ant.nodeId = null;
        return;
      }
      if (Math.hypot(ant.x - node.x, ant.y - node.y) <= node.radius + 8) {
        const take = Math.min(CARRY, node.food);
        node.food -= take;
        ant.carrying = take;
        ant.state = "toNest";
      } else {
        this.moveToward(ant, node, dt);
      }
      return;
    }

    // seek：碰巧走到食物点就开工，否则沿信息素走
    const near = this.nodeAt(ant.x, ant.y);
    if (near) {
      ant.nodeId = near.id;
      ant.state = "toNode";
      return;
    }
    this.followTrail(ant, dt);
  }

  private findNode(id: number | null): FoodNode | null {
    if (id === null) {
      return null;
    }
    return this.nodes.find((node) => node.id === id) ?? null;
  }

  private nodeAt(x: number, y: number): FoodNode | null {
    for (const node of this.nodes) {
      if (node.food <= 0) {
        continue;
      }
      if (Math.hypot(x - node.x, y - node.y) <= node.radius + 14) {
        return node;
      }
    }
    return null;
  }

  private moveToward(ant: Ant, target: Vec2, dt: number): void {
    const dx = target.x - ant.x;
    const dy = target.y - ant.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) {
      return;
    }
    ant.angle = Math.atan2(dy, dx);
    const step = Math.min(ant.speed * dt, len);
    ant.x += (dx / len) * step;
    ant.y += (dy / len) * step;
    this.clampAnt(ant);
  }

  private followTrail(ant: Ant, dt: number): boolean {
    const sample = this.field.sample(ant.x, ant.y);
    if (sample.strength < 0.05) {
      return false;
    }
    const wobble = Math.sin(this.time * 5 + ant.id * 1.7) * 0.22;
    const dx = sample.x - sample.y * wobble;
    const dy = sample.y + sample.x * wobble;
    const len = Math.hypot(dx, dy) || 1;

    ant.angle = Math.atan2(dy, dx);
    ant.x += (dx / len) * ant.speed * dt;
    ant.y += (dy / len) * ant.speed * dt;
    this.clampAnt(ant);
    return true;
  }

  private clampAnt(ant: Ant): void {
    const pad = 10;
    ant.x = Math.min(this.width - pad, Math.max(pad, ant.x));
    ant.y = Math.min(this.height - pad, Math.max(pad, ant.y));
  }
}
