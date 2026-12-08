import { describe, expect, it } from "vitest";
import { flankMultiplier } from "./combat";

describe("侧后方攻击", () => {
  it("正面攻击无加成", () => {
    expect(flankMultiplier({ x: 10, y: 0 }, { x: 0, y: 0, angle: 0 })).toBe(1);
  });

  it("侧面攻击 ×1.25", () => {
    expect(flankMultiplier({ x: 0, y: 10 }, { x: 0, y: 0, angle: 0 })).toBe(1.25);
  });

  it("背后攻击 ×1.5", () => {
    expect(flankMultiplier({ x: -10, y: 0 }, { x: 0, y: 0, angle: 0 })).toBe(1.5);
  });

  it("目标朝左时，从右侧攻击算背刺", () => {
    expect(
      flankMultiplier({ x: 10, y: 0 }, { x: 0, y: 0, angle: Math.PI }),
    ).toBe(1.5);
  });
});
