import { describe, expect, it } from "vitest";
import { World } from "./world";

const W = 1600;
const H = 900;

function makeWorld(): World {
  return new World({ width: W, height: H, antCount: 30, seed: 1 });
}

describe("世界", () => {
  it("开局生成指定数量的蚂蚁", () => {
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

  it("蚂蚁会沿着信息素方向移动", () => {
    const world = makeWorld();
    world.beginStroke(200, 450);
    world.extendStroke(800, 450);
    world.endStroke();

    const ant = world.ants[0]!;
    ant.x = 400;
    ant.y = 450;
    const x0 = ant.x;
    for (let i = 0; i < 60; i++) {
      world.step(1 / 60);
    }
    expect(ant.x).toBeGreaterThan(x0 + 20);
    expect(Math.abs(ant.y - 450)).toBeLessThan(10);
  });

  it("没有信息素时蚂蚁原地不动", () => {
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

  it("路线过期后蚂蚁停下", () => {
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

  it("蚂蚁不会跑出地图", () => {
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
});
