import { describe, expect, it } from "vitest";
import { TerrainGrid } from "./terrain";

describe("地形", () => {
  it("岩层不可通行，越界也视为岩层", () => {
    const grid = new TerrainGrid(1600, 900, 32);
    grid.setRect("rock", 10, 10, 2, 2);
    expect(grid.isBlocked(10 * 32 + 16, 10 * 32 + 16)).toBe(true);
    expect(grid.isBlocked(-1, 10)).toBe(true);
    expect(grid.isBlocked(9999, 10)).toBe(true);
    expect(grid.isBlocked(5 * 32, 5 * 32)).toBe(false);
  });

  it("草丛减速、信息素衰减更快、带隐蔽", () => {
    const grid = new TerrainGrid(1600, 900, 32);
    grid.setRect("grass", 3, 3, 2, 2);
    const x = 3 * 32 + 16;
    const y = 3 * 32 + 16;
    expect(grid.speedMulAt(x, y)).toBe(0.8);
    expect(grid.trailDecayMulAt(x, y)).toBeCloseTo(0.6, 5);
    expect(grid.concealAt(x, y)).toBeCloseTo(0.6, 5);
  });

  it("泥地减速但让信息素留得更久", () => {
    const grid = new TerrainGrid(1600, 900, 32);
    grid.setRect("mud", 2, 2, 1, 1);
    const x = 2 * 32 + 16;
    const y = 2 * 32 + 16;
    expect(grid.speedMulAt(x, y)).toBeCloseTo(0.6, 5);
    expect(grid.trailDecayMulAt(x, y)).toBe(2);
  });

  it("可以用 ASCII 构建地图", () => {
    const grid = TerrainGrid.fromAscii(["..#", ".G.", "..."], 32);
    expect(grid.cols).toBe(3);
    expect(grid.rows).toBe(3);
    expect(grid.typeAtCell(2, 0)).toBe("rock");
    expect(grid.typeAtCell(1, 1)).toBe("grass");
    expect(grid.typeAtCell(0, 2)).toBe("ground");
  });

  it("setRect 会填充矩形区域", () => {
    const grid = new TerrainGrid(1600, 900, 32);
    grid.setRect("water", 1, 1, 2, 3);
    expect(grid.typeAtCell(1, 1)).toBe("water");
    expect(grid.typeAtCell(2, 3)).toBe("water");
    expect(grid.typeAtCell(3, 3)).toBe("ground");
  });
});

describe("地形边界", () => {
  it("非法的格子尺寸会报错", () => {
    expect(() => new TerrainGrid(100, 100, 0)).toThrow();
  });

  it("越界写入会被忽略", () => {
    const grid = new TerrainGrid(1600, 900, 32);
    expect(() => grid.setCell(-1, 0, "rock")).not.toThrow();
    expect(grid.typeAtCell(-1, 0)).toBe("rock");
    expect(grid.typeAtCell(0, 0)).toBe("ground");
  });

  it("ASCII 行不齐时缺失部分按地面处理", () => {
    const grid = TerrainGrid.fromAscii(["##", "#"], 32);
    expect(grid.cols).toBe(2);
    expect(grid.rows).toBe(2);
    expect(grid.typeAtCell(1, 0)).toBe("rock");
    expect(grid.typeAtCell(1, 1)).toBe("ground");
  });
});
