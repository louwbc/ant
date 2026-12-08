/**
 * 地形网格：所有地形效果集中在这里，World 只负责查询。
 * 格子大小 32，1600×900 的地图是 50×28 格。
 */

export type TerrainType = "ground" | "rock" | "grass" | "water" | "mud";

export interface TerrainStats {
  passable: boolean;
  speedMul: number;
  trailDecayMul: number;
  conceal: number;
}

export const TERRAIN_STATS: Record<TerrainType, TerrainStats> = {
  ground: { passable: true, speedMul: 1, trailDecayMul: 1, conceal: 1 },
  rock: { passable: false, speedMul: 0, trailDecayMul: 0, conceal: 1 },
  grass: { passable: true, speedMul: 0.8, trailDecayMul: 0.6, conceal: 0.6 },
  water: { passable: false, speedMul: 0, trailDecayMul: 0, conceal: 1 },
  mud: { passable: true, speedMul: 0.6, trailDecayMul: 2, conceal: 1 },
};

const ASCII: Record<string, TerrainType> = {
  ".": "ground",
  "#": "rock",
  G: "grass",
  W: "water",
  M: "mud",
};

export class TerrainGrid {
  readonly cols: number;
  readonly rows: number;
  readonly cellSize: number;
  private readonly cells: TerrainType[];

  constructor(width: number, height: number, cellSize = 32, fill: TerrainType = "ground") {
    if (cellSize <= 0) {
      throw new Error("cellSize 必须大于 0");
    }
    this.cellSize = cellSize;
    this.cols = Math.ceil(width / cellSize);
    this.rows = Math.ceil(height / cellSize);
    this.cells = new Array<TerrainType>(this.cols * this.rows).fill(fill);
  }

  typeAtCell(cx: number, cy: number): TerrainType {
    if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) {
      return "rock";
    }
    return this.cells[cy * this.cols + cx]!;
  }

  typeAt(x: number, y: number): TerrainType {
    return this.typeAtCell(
      Math.floor(x / this.cellSize),
      Math.floor(y / this.cellSize),
    );
  }

  statsAt(x: number, y: number): TerrainStats {
    const cx = Math.floor(x / this.cellSize);
    const cy = Math.floor(y / this.cellSize);
    if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) {
      return TERRAIN_STATS.rock;
    }
    return TERRAIN_STATS[this.cells[cy * this.cols + cx]!];
  }

  isBlocked(x: number, y: number): boolean {
    return !this.statsAt(x, y).passable;
  }

  speedMulAt(x: number, y: number): number {
    return this.statsAt(x, y).speedMul;
  }

  trailDecayMulAt(x: number, y: number): number {
    return this.statsAt(x, y).trailDecayMul;
  }

  concealAt(x: number, y: number): number {
    return this.statsAt(x, y).conceal;
  }

  setCell(cx: number, cy: number, type: TerrainType): void {
    if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) {
      return;
    }
    this.cells[cy * this.cols + cx] = type;
  }

  setRect(type: TerrainType, cx: number, cy: number, w: number, h: number): void {
    for (let y = cy; y < cy + h; y++) {
      for (let x = cx; x < cx + w; x++) {
        this.setCell(x, y, type);
      }
    }
  }

  static fromAscii(rows: string[], cellSize = 32): TerrainGrid {
    const height = rows.length;
    const width = rows[0]?.length ?? 0;
    const grid = new TerrainGrid(width * cellSize, height * cellSize, cellSize);
    for (let y = 0; y < height; y++) {
      const row = rows[y] ?? "";
      for (let x = 0; x < width; x++) {
        const type = ASCII[row[x] ?? "."] ?? "ground";
        grid.setCell(x, y, type);
      }
    }
    return grid;
  }
}
