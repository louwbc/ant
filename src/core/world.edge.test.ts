import { describe, expect, it } from "vitest";
import { TerrainGrid } from "./terrain";
import { World, type Unit } from "./world";

const W = 1600;
const H = 900;

function makeWorld(
  overrides: Partial<ConstructorParameters<typeof World>[0]> = {},
): World {
  return new World({
    width: W,
    height: H,
    seed: 7,
    startWorkers: 0,
    timeLimit: 90,
    target: 100,
    ...overrides,
  });
}

function freeze(
  unit: Unit,
  x: number,
  y: number,
  angle = 0,
): Unit {
  unit.x = x;
  unit.y = y;
  unit.angle = angle;
  unit.speed = 0;
  unit.attackCooldown = 0;
  return unit;
}

describe("世界边界与战斗细节", () => {
  it("出生点会夹在地图内，不会出现在墙外", () => {
    const world = makeWorld();
    const unit = world.spawnUnitAt("player", "worker", 0, 0);
    expect(unit.x).toBeGreaterThanOrEqual(10);
    expect(unit.y).toBeGreaterThanOrEqual(10);
    expect(unit.x).toBeLessThanOrEqual(W - 10);
    expect(unit.y).toBeLessThanOrEqual(H - 10);
  });

  it("出生点落在岩层里时会自动挪到最近的空地", () => {
    const terrain = new TerrainGrid(W, H, 32);
    terrain.setRect("rock", 10, 10, 2, 2);
    const world = makeWorld({ terrain });
    const unit = world.spawnUnitAt("player", "worker", 336, 336);
    expect(terrain.isBlocked(unit.x, unit.y)).toBe(false);
  });

  it("酸液主目标全额、周围目标 60%", () => {
    const world = makeWorld();
    const spitter = freeze(
      world.spawnUnitAt("player", "spitter", 400, 450),
      400,
      450,
    );
    const primary = freeze(
      world.spawnUnitAt("enemy", "soldier", 500, 450),
      500,
      450,
      Math.PI,
    );
    const splash = freeze(
      world.spawnUnitAt("enemy", "soldier", 520, 450),
      520,
      450,
      Math.PI,
    );

    for (let i = 0; i < 40; i++) {
      world.step(1 / 60);
    }

    expect(spitter.hp).toBe(35);
    expect(primary.hp).toBeCloseTo(49, 5);
    expect(splash.hp).toBeCloseTo(51.4, 5);
  });

  it("酸液不会误伤友军", () => {
    const world = makeWorld();
    freeze(world.spawnUnitAt("player", "spitter", 400, 450), 400, 450);
    const ally = freeze(
      world.spawnUnitAt("player", "soldier", 520, 450),
      520,
      450,
    );
    freeze(world.spawnUnitAt("enemy", "worker", 500, 450), 500, 450);

    for (let i = 0; i < 40; i++) {
      world.step(1 / 60);
    }
    expect(ally.hp).toBe(55);
  });

  it("喷酸蚁超出射程不会开火", () => {
    const world = makeWorld();
    freeze(world.spawnUnitAt("player", "spitter", 400, 450), 400, 450);
    const enemy = freeze(
      world.spawnUnitAt("enemy", "soldier", 560, 450),
      560,
      450,
    );

    world.step(1 / 60);
    expect(world.projectiles).toHaveLength(0);
    expect(enemy.hp).toBe(55);
  });

  it("敌方在 startAt 之前不会刷兵", () => {
    const world = makeWorld({
      enemyNest: { x: 1400, y: 450 },
      enemySpawn: { interval: 5, maxAlive: 2, startAt: 2 },
      timeLimit: 60,
    });

    for (let i = 0; i < 100; i++) {
      world.step(1 / 60);
    }
    expect(world.countKind("enemy", "soldier")).toBe(0);

    for (let i = 0; i < 30; i++) {
      world.step(1 / 60);
    }
    expect(world.countKind("enemy", "soldier")).toBe(1);
  });

  it("同一帧拆掉敌巢优先于时间到", () => {
    const world = makeWorld({
      enemyNest: { x: 420, y: 450, hp: 7 },
      timeLimit: 0.01,
    });
    freeze(world.spawnUnitAt("player", "soldier", 390, 450), 390, 450);

    world.step(0.02);
    expect(world.over).toEqual({ win: true, reason: "target" });
  });

  it("多个工蚁抢最后一个食物不会把食物扣成负数", () => {
    const world = makeWorld({
      nodes: [{ x: 500, y: 450, food: 1 }],
    });

    for (let i = 0; i < 5; i++) {
      const worker = world.spawnUnitAt("player", "worker", 500, 450);
      freeze(worker, 500, 450);
      worker.state = "toNode";
      worker.nodeId = 1;
    }

    world.step(1 / 60);
    expect(world.nodes[0]!.food).toBe(0);
    const carried = world.ants.reduce((sum, unit) => sum + unit.carrying, 0);
    expect(carried).toBe(1);
  });

  it("同种子同操作产生完全一致的结果", () => {
    const run = (): unknown => {
      const world = makeWorld({
        seed: 42,
        startWorkers: 8,
        startFood: 100,
        nodes: [{ x: 620, y: 300, food: 300 }],
      });
      world.beginStroke(200, 450);
      world.extendStroke(620, 300);
      world.endStroke();
      for (let i = 0; i < 180; i++) {
        if (i === 60) {
          world.spawnWorker();
        }
        world.step(1 / 60);
      }
      return world.ants.map((unit) => [
        unit.id,
        unit.x,
        unit.y,
        unit.hp,
        unit.carrying,
      ]);
    };

    expect(run()).toEqual(run());
  });

  it("终点远离敌巢的线不会让士兵出击", () => {
    const world = makeWorld({ enemyNest: { x: 1400, y: 450 } });
    const soldier = freeze(
      world.spawnUnitAt("player", "soldier", 400, 450),
      400,
      450,
    );

    world.beginStroke(380, 450);
    world.extendStroke(800, 450);
    world.endStroke();
    world.step(1 / 60);

    expect(soldier.committed).toBe(false);
  });

  it("终点靠近敌巢的线会让士兵出击", () => {
    const world = makeWorld({ enemyNest: { x: 1400, y: 450 } });
    const soldier = freeze(
      world.spawnUnitAt("player", "soldier", 400, 450),
      400,
      450,
    );

    world.beginStroke(380, 450);
    world.extendStroke(1360, 450);
    world.endStroke();
    world.step(1 / 60);

    expect(soldier.committed).toBe(true);
  });

  it("工蚁遇到敌人会往自家巢穴逃", () => {
    const world = makeWorld();
    const worker = world.spawnUnitAt("player", "worker", 400, 450);
    worker.x = 400;
    worker.y = 450;
    worker.speed = 100;
    freeze(world.spawnUnitAt("enemy", "soldier", 430, 450), 430, 450);

    world.step(0.2);
    expect(worker.x).toBeLessThan(400);
  });
});
