/**
 * 信息素方向场：把玩家画出的线段烘焙成「每格方向 + 强度」。
 * 蚂蚁按格采样方向前进，强度随寿命线性衰减。
 */
export interface TrailSample {
  x: number;
  y: number;
  strength: number;
}

export class TrailField {
  readonly cols: number;
  readonly rows: number;
  readonly cellSize: number;
  private readonly dirX: Float32Array;
  private readonly dirY: Float32Array;
  private readonly power: Float32Array;
  private readonly combat: Float32Array;

  constructor(width: number, height: number, cellSize = 24) {
    if (cellSize <= 0) {
      throw new Error("cellSize 必须大于 0");
    }
    this.cellSize = cellSize;
    this.cols = Math.ceil(width / cellSize);
    this.rows = Math.ceil(height / cellSize);
    const n = this.cols * this.rows;
    this.dirX = new Float32Array(n);
    this.dirY = new Float32Array(n);
    this.power = new Float32Array(n);
    this.combat = new Float32Array(n);
  }

  /** 沿线段写入方向，radius 为向两侧扩散的刷子半径 */
  paintSegment(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    radius = 0,
    avoid?: (x: number, y: number) => boolean,
    combat = false,
  ): void {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) {
      return;
    }
    const ux = dx / len;
    const uy = dy / len;
    const steps = Math.max(1, Math.ceil(len / (this.cellSize * 0.5)));
    const reach = radius > 0 ? Math.ceil(radius / this.cellSize) : 0;

    for (let i = 0; i <= steps; i++) {
      const x = x1 + (dx * i) / steps;
      const y = y1 + (dy * i) / steps;
      const cx = Math.floor(x / this.cellSize);
      const cy = Math.floor(y / this.cellSize);

      for (let oy = -reach; oy <= reach; oy++) {
        for (let ox = -reach; ox <= reach; ox++) {
          const gx = cx + ox;
          const gy = cy + oy;
          if (gx < 0 || gy < 0 || gx >= this.cols || gy >= this.rows) {
            continue;
          }
          let strength = 1;
          const wx = (gx + 0.5) * this.cellSize;
          const wy = (gy + 0.5) * this.cellSize;
          if (avoid?.(wx, wy)) {
            continue;
          }
          if (radius > 0) {
            const d = Math.hypot(wx - x, wy - y);
            if (d > radius) {
              continue;
            }
            strength = 1 - d / radius;
          }
          const idx = gy * this.cols + gx;
          // 进攻线标记独立写入：避免 Float32 精度导致等于判断失败
          if (combat && strength > this.combat[idx]!) {
            this.combat[idx] = strength;
          }
          if (strength >= this.power[idx]!) {
            this.dirX[idx] = ux;
            this.dirY[idx] = uy;
            this.power[idx] = strength;
          }
        }
      }
    }
  }

  sample(x: number, y: number): TrailSample {
    const cx = Math.floor(x / this.cellSize);
    const cy = Math.floor(y / this.cellSize);
    if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) {
      return { x: 0, y: 0, strength: 0 };
    }
    const idx = cy * this.cols + cx;
    return {
      x: this.dirX[idx]!,
      y: this.dirY[idx]!,
      strength: this.power[idx]!,
    };
  }

  /** 只采样"进攻线"的强度 */
  sampleCombat(x: number, y: number): number {
    const cx = Math.floor(x / this.cellSize);
    const cy = Math.floor(y / this.cellSize);
    if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) {
      return 0;
    }
    return this.combat[cy * this.cols + cx]!;
  }

  step(
    dt: number,
    life: number,
    decayMulAt?: (x: number, y: number) => number,
  ): void {
    const base = life > 0 ? dt / life : 1;
    for (let i = 0; i < this.power.length; i++) {
      const p = this.power[i]!;
      if (p <= 0) {
        continue;
      }
      let mul = 1;
      if (decayMulAt) {
        const cx = i % this.cols;
        const cy = Math.floor(i / this.cols);
        mul = decayMulAt(
          (cx + 0.5) * this.cellSize,
          (cy + 0.5) * this.cellSize,
        );
      }
      const next = p - base * mul;
      this.power[i] = next > 0 ? next : 0;
      const c = this.combat[i]!;
      if (c > 0) {
        const nc = c - base * mul;
        this.combat[i] = nc > 0 ? nc : 0;
      }
    }
  }

  clear(): void {
    this.power.fill(0);
    this.combat.fill(0);
  }

  /** 召回时清掉所有"进攻线"标记 */
  clearCombat(): void {
    this.combat.fill(0);
  }

  total(): number {
    let sum = 0;
    for (let i = 0; i < this.power.length; i++) {
      sum += this.power[i]!;
    }
    return sum;
  }
}
