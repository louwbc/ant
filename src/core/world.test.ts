import { describe, expect, it } from "vitest";
import { World } from "./world";

const W = 1600;
const H = 900;

function makeWorld(overrides: Partial<ConstructorParameters<typeof World>[0]> = {}): World {
  return new World({
    width: W,
    height: H,
    seed: 1,
    startWorkers: 30,
    ...overrides,
  });
}

describe("世界", () => {
  it("开局生成指定数量的工蚁", () => {
    const world = makeWorld();
    expect(world.ants).toHaveLength(30);
    for (const ant of world.ants) {
      expect(ant.x).toBeGreaterThan(0);
      expect(ant.x).toBeLessThan(W);
    }
  });

  it("画线会生成路线并写入信息素场", () => {
    const world = makeWorld();
    world.beginStroke(200, 450);
    world.extendStroke(800, 450);
    world.endStroke();

    expect(world.strokes).toHaveLength(1);
    expect(world.strokes[0]!.points.length).toBeGreaterThanOrEqual(2);
    expect(world.field.sample(500, 450).strength).toBeGreaterThan(0.5);
  });

  it("工蚁会沿着信息素方向移动", () => {
    const world = makeWorld();
    world.beginStroke(200, 450);
    world.extendStroke(800, 450);
    world.endStroke();

    const ant = world.ants[0]!;
    ant.x = 400;
    ant.y = 450;
    for (let i = 0; i < 60; i++) {
      world.step(1 / 60);
    }
    expect(ant.x).toBeGreaterThan(420);
    expect(Math.abs(ant.y - 450)).toBeLessThan(10);
  });

  it("没有信息素时工蚁原地不动", () => {
    const world = makeWorld();
    const ant = world.ants[0]!;
    ant.x = 400;
    ant.y = 450;
    for (let i = 0; i < 60; i++) {
      world.step(1 / 60);
    }
    expect(ant.x).toBeCloseTo(400, 5);
    expect(ant.y).toBeCloseTo(450, 5);
  });

  it("路线过期后信息素归零", () => {
    const world = makeWorld();
    world.beginStroke(200, 450);
    world.extendStroke(800, 450);
    world.endStroke();

    for (let i = 0; i < 21 * 60; i++) {
      world.step(1 / 60);
    }
    expect(world.strokes).toHaveLength(0);
    expect(world.field.sample(500, 450).strength).toBe(0);
  });

  it("工蚁不会跑出地图", () => {
    const world = makeWorld();
    world.beginStroke(100, 100);
    world.extendStroke(1500, 100);
    world.endStroke();

    for (const ant of world.ants) {
      ant.x = 100;
      ant.y = 100;
    }
    for (let i = 0; i < 60 * 30; i++) {
      world.step(1 / 60);
    }
    for (const ant of world.ants) {
      expect(ant.x).toBeGreaterThanOrEqual(0);
      expect(ant.x).toBeLessThanOrEqual(W);
      expect(ant.y).toBeGreaterThanOrEqual(0);
      expect(ant.y).toBeLessThanOrEqual(H);
    }
  });

  it("孵工蚁扣食物并增加一只", () => {
    const world = makeWorld({ startFood: 50 });
    const before = world.ants.length;
    expect(world.spawnWorker()).toBe(true);
    expect(world.ants).toHaveLength(before + 1);
    expect(world.food).toBe(35);
  });

  it("食物不足时无法孵工蚁", () => {
    const world = makeWorld({ startFood: 10 });
    expect(world.spawnWorker()).toBe(false);
    expect(world.food).toBe(10);
  });

  it("工蚁沿路线找到食物点，采集并搬回巢", () => {
    const world = makeWorld({
      startWorkers: 3,
      startFood: 50,
      nodes: [{ x: 620, y: 300, food: 100 }],
    });
    world.beginStroke(180, 450);
    world.extendStroke(620, 300);
    world.endStroke();

    const node = world.nodes[0]!;
    for (let i = 0; i < 60 * 30; i++) {
      world.step(1 / 60);
    }

    expect(world.collected).toBeGreaterThan(0);
    expect(node.food).toBeLessThan(100);
    expect(world.food).toBeGreaterThan(50);
  });

  it("食物点采空后，工蚁停止搬运", () => {
    const world = makeWorld({
      startWorkers: 3,
      nodes: [{ x: 620, y: 300, food: 3 }],
    });
    world.beginStroke(180, 450);
    world.extendStroke(620, 300);
    world.endStroke();

    for (let i = 0; i < 60 * 30; i++) {
      world.step(1 / 60);
    }
    const node = world.nodes[0]!;
    expect(node.food).toBe(0);
    expect(world.ants.every((a) => a.state !== "toNode" || a.nodeId === null)).toBe(true);
  });

  it("采集达标立即获胜", () => {
    const world = makeWorld({ target: 200, timeLimit: 90 });
    world.collected = 200;
    world.step(1 / 60);
    expect(world.over).toEqual({ win: true, reason: "target" });
  });

  it("时间到未达标则失败", () => {
    const world = makeWorld({ target: 200, timeLimit: 90 });
    world.time = 90;
    world.step(1 / 60);
    expect(world.over).toEqual({ win: false, reason: "time" });
  });
});
