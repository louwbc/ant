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
  }

  /** 沿线段写入方向，radius 为向两侧扩散的刷子半径 */
  paintSegment(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    radius = 0,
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
          if (radius > 0) {
            const wx = (gx + 0.5) * this.cellSize;
            const wy = (gy + 0.5) * this.cellSize;
            const d = Math.hypot(wx - x, wy - y);
            if (d > radius) {
              continue;
            }
            strength = 1 - d / radius;
          }
          const idx = gy * this.cols + gx;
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

  step(dt: number, life: number): void {
    const decay = life > 0 ? dt / life : 1;
    for (let i = 0; i < this.power.length; i++) {
      const p = this.power[i]!;
      if (p > 0) {
        const next = p - decay;
        this.power[i] = next > 0 ? next : 0;
      }
    }
  }

  clear(): void {
    this.power.fill(0);
  }

  total(): number {
    let sum = 0;
    for (let i = 0; i < this.power.length; i++) {
      sum += this.power[i]!;
    }
    return sum;
  }
}
