import { describe, expect, it } from "vitest";
import { createWorldFromLevel, LEVEL_1, LEVEL_2 } from "./levels";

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

describe("第 2 关", () => {
  it("运营 + 进攻可以在 180 秒内拆掉敌巢", () => {
    const world = createWorldFromLevel(LEVEL_2, 1);
    const nest = world.nest;

    const guide = (x: number, y: number): void => {
      world.beginStroke(nest.x + 40, nest.y);
      world.extendStroke(x, y);
      world.endStroke();
    };

    guide(world.nodes[0]!.x, world.nodes[0]!.y);
    let attacked = false;
    let reguided = false;

    for (let i = 0; i < 185 * 60 && !world.over; i++) {
      if (world.workerCount < 16 && world.food >= 15) {
        world.spawnWorker();
      } else if (world.food >= 30) {
        world.spawnSoldier();
      }

      if (!reguided && world.nodes[0]!.food <= 0) {
        reguided = true;
        guide(world.nodes[1]!.x, world.nodes[1]!.y);
      }

      if (
        !attacked &&
        world.time > 30 &&
        world.countKind("player", "soldier") >= 10
      ) {
        attacked = true;
        const enemy = world.enemyNest!;
        world.beginStroke(nest.x + 40, nest.y);
        world.extendStroke(640, 450);
        world.extendStroke(800, 450);
        world.extendStroke(1100, 450);
        world.extendStroke(enemy.x - 60, enemy.y);
        world.endStroke();
      }

      world.step(1 / 60);
    }

    expect(world.over?.win).toBe(true);
  });
});
