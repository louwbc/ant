import { TerrainGrid } from "./terrain";
import { World, type WorldOptions } from "./world";

export interface TerrainRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TerrainSpec {
  rocks?: TerrainRect[];
  grass?: TerrainRect[];
  water?: TerrainRect[];
  mud?: TerrainRect[];
}

export interface LevelConfig {
  width: number;
  height: number;
  timeLimit: number;
  target: number;
  startFood: number;
  startWorkers: number;
  nodes: Array<{ x: number; y: number; food: number }>;
  terrain?: TerrainSpec;
}

/** 第 1 关：第一次采集 */
export const LEVEL_1: LevelConfig = {
  width: 1600,
  height: 900,
  timeLimit: 90,
  target: 200,
  startFood: 70,
  startWorkers: 10,
  nodes: [
    { x: 620, y: 300, food: 120 },
    { x: 820, y: 620, food: 160 },
    { x: 1180, y: 420, food: 200 },
  ],
  terrain: {
    // 一道带缺口的岩墙，把通往远处食点的路收窄成瓶颈
    rocks: [
      { x: 27, y: 0, w: 2, h: 9 },
      { x: 27, y: 18, w: 2, h: 10 },
    ],
    grass: [
      { x: 10, y: 4, w: 4, h: 3 },
      { x: 21, y: 17, w: 3, h: 3 },
    ],
  },
};

export function buildTerrain(level: LevelConfig): TerrainGrid {
  const grid = new TerrainGrid(level.width, level.height, 32);
  const spec = level.terrain;
  if (!spec) {
    return grid;
  }
  for (const rect of spec.rocks ?? []) {
    grid.setRect("rock", rect.x, rect.y, rect.w, rect.h);
  }
  for (const rect of spec.grass ?? []) {
    grid.setRect("grass", rect.x, rect.y, rect.w, rect.h);
  }
  for (const rect of spec.water ?? []) {
    grid.setRect("water", rect.x, rect.y, rect.w, rect.h);
  }
  for (const rect of spec.mud ?? []) {
    grid.setRect("mud", rect.x, rect.y, rect.w, rect.h);
  }
  return grid;
}

export function createWorldFromLevel(level: LevelConfig, seed = 1): World {
  const options: WorldOptions = {
    width: level.width,
    height: level.height,
    seed,
    startFood: level.startFood,
    startWorkers: level.startWorkers,
    timeLimit: level.timeLimit,
    target: level.target,
    nodes: level.nodes,
    terrain: buildTerrain(level),
  };
  return new World(options);
}
