import { describe, expect, it } from "vitest";
import { buildTerrain, LEVELS } from "./levels";

describe("关卡配置", () => {
  it.each(LEVELS.map((level, index) => [index + 1, level] as const))(
    "第 %i 关的巢穴与食物点都在可通行地面上",
    (_index, level) => {
      const terrain = buildTerrain(level);
      expect(terrain.isBlocked(180, 450)).toBe(false);
      for (const node of level.nodes) {
        expect(terrain.isBlocked(node.x, node.y)).toBe(false);
      }
      if (level.enemyNest) {
        expect(terrain.isBlocked(level.enemyNest.x, level.enemyNest.y)).toBe(false);
      }
    },
  );

  it("拆巢关必须有敌巢，采集关必须有目标", () => {
    for (const level of LEVELS) {
      if (level.objective === "destroy") {
        expect(level.enemyNest).toBeDefined();
        expect(level.enemyNest!.hp ?? 1200).toBeGreaterThan(0);
      } else {
        expect(level.target).toBeGreaterThan(0);
      }
    }
  });

  it("每关最多使用 4 种地形", () => {
    for (const level of LEVELS) {
      const types = new Set<string>();
      for (const [type, rects] of Object.entries(level.terrain ?? {})) {
        if (rects && rects.length > 0) {
          types.add(type);
        }
      }
      expect(types.size).toBeLessThanOrEqual(4);
    }
  });
});
