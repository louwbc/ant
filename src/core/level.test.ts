import { describe, expect, it } from "vitest";
import { createWorldFromLevel, LEVEL_1 } from "./levels";

describe("第 1 关", () => {
  it("持续补工蚁 + 食点采空后改线，可以在 90 秒内达标", () => {
    const world = createWorldFromLevel(LEVEL_1, 1);
    let target = 0;

    const guide = (index: number): void => {
      const node = world.nodes[index]!;
      world.beginStroke(world.nest.x + 40, world.nest.y);
      world.extendStroke(node.x, node.y);
      world.endStroke();
    };

    guide(0);

    for (let i = 0; i < 95 * 60 && !world.over; i++) {
      if (target < world.nodes.length - 1 && world.nodes[target]!.food <= 0) {
        target++;
        guide(target);
      }
      if (world.workerCount < 24 && world.food >= 15) {
        world.spawnWorker();
      }
      world.step(1 / 60);
    }

    expect(world.over?.win).toBe(true);
  });

  it("完全不操作会失败", () => {
    const world = createWorldFromLevel(LEVEL_1, 1);
    for (let i = 0; i < 95 * 60 && !world.over; i++) {
      world.step(1 / 60);
    }
    expect(world.over).toEqual({ win: false, reason: "time" });
  });
});
