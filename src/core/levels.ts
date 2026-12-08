import { World, type WorldOptions } from "./world";

export interface LevelConfig {
  width: number;
  height: number;
  timeLimit: number;
  target: number;
  startFood: number;
  startWorkers: number;
  nodes: Array<{ x: number; y: number; food: number }>;
}

/** 第 1 关：第一次采集 */
export const LEVEL_1: LevelConfig = {
  width: 1600,
  height: 900,
  timeLimit: 90,
  target: 200,
  startFood: 50,
  startWorkers: 8,
  nodes: [
    { x: 620, y: 300, food: 100 },
    { x: 820, y: 620, food: 140 },
    { x: 1180, y: 420, food: 180 },
  ],
};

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
  };
  return new World(options);
}
