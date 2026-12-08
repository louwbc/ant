import { describe, expect, it } from "vitest";
import { TrailField } from "./trail";

describe("信息素场", () => {
  it("沿线段涂抹后，路线附近浓度大于 0 且方向正确", () => {
    const field = new TrailField(1600, 900, 24);
    field.paintSegment(200, 450, 800, 450, 60);
    const s = field.sample(500, 450);
    expect(s.strength).toBeGreaterThan(0.5);
    expect(s.x).toBeCloseTo(1, 3);
    expect(Math.abs(s.y)).toBeLessThan(0.01);
  });

  it("远离路线的地方浓度为 0", () => {
    const field = new TrailField(1600, 900, 24);
    field.paintSegment(200, 450, 800, 450, 60);
    expect(field.sample(200, 800).strength).toBe(0);
  });

  it("浓度随寿命线性衰减，到期归零", () => {
    const field = new TrailField(1600, 900, 24);
    field.paintSegment(200, 450, 800, 450, 60);
    const before = field.sample(500, 450).strength;
    field.step(10, 20);
    expect(field.sample(500, 450).strength).toBeCloseTo(before - 0.5, 3);
    field.step(10, 20);
    expect(field.sample(500, 450).strength).toBe(0);
  });

  it("越界采样返回零", () => {
    const field = new TrailField(1600, 900, 24);
    expect(field.sample(-10, 10).strength).toBe(0);
    expect(field.sample(9999, 10).strength).toBe(0);
  });
});

describe("信息素场边界", () => {
  it("clear 会清空浓度与进攻线标记", () => {
    const field = new TrailField(1600, 900, 24);
    field.paintSegment(200, 450, 800, 450, 60, undefined, true);
    expect(field.total()).toBeGreaterThan(0);
    expect(field.sampleCombat(500, 450)).toBeGreaterThan(0);
    field.clear();
    expect(field.total()).toBe(0);
    expect(field.sampleCombat(500, 450)).toBe(0);
  });

  it("只有 combat 标记的线才会被士兵识别", () => {
    const food = new TrailField(1600, 900, 24);
    food.paintSegment(200, 450, 800, 450, 60);
    expect(food.sample(500, 450).strength).toBeGreaterThan(0);
    expect(food.sampleCombat(500, 450)).toBe(0);

    const attack = new TrailField(1600, 900, 24);
    attack.paintSegment(200, 450, 800, 450, 60, undefined, true);
    expect(attack.sampleCombat(500, 450)).toBeGreaterThan(0);
  });

  it("地形倍率会加速信息素衰减", () => {
    const plain = new TrailField(1600, 900, 24);
    plain.paintSegment(200, 450, 800, 450, 60);
    const before = plain.sample(500, 450).strength;
    plain.step(2, 20);
    const plainAfter = plain.sample(500, 450).strength;

    const mud = new TrailField(1600, 900, 24);
    mud.paintSegment(200, 450, 800, 450, 60);
    mud.step(2, 20, () => 2);
    const mudAfter = mud.sample(500, 450).strength;

    expect(mudAfter).toBeLessThan(plainAfter);
    expect(plainAfter).toBeCloseTo(before - 0.1, 5);
  });
});
