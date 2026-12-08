import { describe, expect, it } from "vitest";
import { TerrainGrid } from "./terrain";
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

  it("没有信息素时工蚁回巢待命，不会乱走", () => {
    const world = makeWorld();
    const ant = world.ants[0]!;
    ant.x = 400;
    ant.y = 450;
    for (let i = 0; i < 5 * 60; i++) {
      world.step(1 / 60);
    }
    const distToNest = Math.hypot(ant.x - world.nest.x, ant.y - world.nest.y);
    expect(distToNest).toBeLessThan(80);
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

describe("地形与信息素", () => {
  it("岩层会挡住工蚁", () => {
    const terrain = new TerrainGrid(1600, 900, 32);
    terrain.setRect("rock", 27, 0, 2, 28);
    const world = makeWorld({ terrain, startWorkers: 1 });
    const ant = world.ants[0]!;
    ant.x = 800;
    ant.y = 450;

    world.beginStroke(700, 450);
    world.extendStroke(1000, 450);
    world.endStroke();

    for (let i = 0; i < 120; i++) {
      world.step(1 / 60);
    }
    expect(ant.x).toBeLessThan(27 * 32);
  });

  it("信息素不会画到岩层上", () => {
    const terrain = new TerrainGrid(1600, 900, 32);
    terrain.setRect("rock", 27, 0, 2, 28);
    const world = makeWorld({ terrain });

    world.beginStroke(700, 450);
    world.extendStroke(1000, 450);
    world.endStroke();

    expect(world.field.sample(880, 450).strength).toBe(0);
    expect(world.field.sample(800, 450).strength).toBeGreaterThan(0);
  });

  it("草丛会降低移动速度", () => {
    const plain = new TerrainGrid(1600, 900, 32);
    const grass = new TerrainGrid(1600, 900, 32);
    grass.setRect("grass", 0, 0, 50, 28);

    const a = makeWorld({ terrain: plain, startWorkers: 1 });
    const b = makeWorld({ terrain: grass, startWorkers: 1 });
    a.ants[0]!.x = 400;
    a.ants[0]!.y = 450;
    b.ants[0]!.x = 400;
    b.ants[0]!.y = 450;
    a.ants[0]!.state = "toNest";
    b.ants[0]!.state = "toNest";
    a.ants[0]!.carrying = 1;
    b.ants[0]!.carrying = 1;

    for (let i = 0; i < 60; i++) {
      a.step(1 / 60);
      b.step(1 / 60);
    }
    expect(b.ants[0]!.x).toBeGreaterThan(a.ants[0]!.x);
  });
});

describe("战斗", () => {
  it("孵喷酸蚁和甲壳蚁会扣对应食物", () => {
    const world = makeWorld({ startWorkers: 0, startFood: 200 });
    expect(world.spawnSpitter()).toBe(true);
    expect(world.food).toBe(145);
    expect(world.spawnTank()).toBe(true);
    expect(world.food).toBe(55);
  });

  it("喷酸蚁远程攻击并造成范围伤害", () => {
    const world = makeWorld({ startWorkers: 0 });
    const spitter = world.spawnUnitAt("player", "spitter", 400, 450);
    spitter.x = 400;
    spitter.y = 450;
    const a = world.spawnUnitAt("enemy", "soldier", 500, 450);
    a.x = 500;
    a.y = 450;
    a.angle = Math.PI;
    const b = world.spawnUnitAt("enemy", "soldier", 520, 450);
    b.x = 520;
    b.y = 450;
    b.angle = Math.PI;

    for (let i = 0; i < 60; i++) {
      world.step(1 / 60);
    }
    expect(a.hp).toBeLessThan(55);
    expect(b.hp).toBeLessThan(55);
  });

  it("战斗按节奏出招，不是持续掉血", () => {
    const world = makeWorld({ startWorkers: 0 });
    const enemy = world.spawnUnitAt("enemy", "soldier", 500, 450);
    enemy.x = 500;
    enemy.y = 450;
    enemy.angle = Math.PI;
    const player = world.spawnUnitAt("player", "soldier", 470, 450);
    player.x = 470;
    player.y = 450;
    player.angle = 0;
    enemy.attackCooldown = 0;
    player.attackCooldown = 0;

    world.step(1 / 60);
    const firstHp = enemy.hp;
    expect(firstHp).toBeLessThan(55);
    expect(enemy.hitFlash).toBeGreaterThan(0);
    expect(world.hits.length).toBeGreaterThan(0);

    world.step(0.2);
    expect(enemy.hp).toBe(firstHp);

    world.step(0.45);
    expect(enemy.hp).toBeLessThan(firstHp);
  });

  it("单位死亡会产生死亡事件", () => {
    const world = makeWorld({ startWorkers: 0 });
    const enemy = world.spawnUnitAt("enemy", "soldier", 500, 450);
    enemy.x = 500;
    enemy.y = 450;
    enemy.angle = Math.PI;
    const a = world.spawnUnitAt("player", "soldier", 470, 450);
    a.x = 470;
    a.y = 450;
    const b = world.spawnUnitAt("player", "soldier", 530, 450);
    b.x = 530;
    b.y = 450;

    for (let i = 0; i < 8 * 60; i++) {
      world.step(1 / 60);
    }
    expect(world.deaths.length).toBeGreaterThan(0);
  });

  it("两个士兵能围杀一个敌方士兵", () => {
    const world = makeWorld({ startWorkers: 0 });
    const enemy = world.spawnUnitAt("enemy", "soldier", 500, 450);
    enemy.x = 500;
    enemy.y = 450;
    enemy.angle = Math.PI;

    const a = world.spawnUnitAt("player", "soldier", 460, 450);
    a.x = 460;
    a.y = 450;
    const b = world.spawnUnitAt("player", "soldier", 540, 450);
    b.x = 540;
    b.y = 450;

    for (let i = 0; i < 6 * 60; i++) {
      world.step(1 / 60);
    }
    expect(world.ants.includes(enemy)).toBe(false);
  });

  it("士兵会拆掉敌方巢穴并获胜", () => {
    const world = makeWorld({
      startWorkers: 0,
      enemyNest: { x: 420, y: 450, hp: 100 },
    });
    world.spawnUnitAt("player", "soldier", 390, 450);

    for (let i = 0; i < 10 * 60; i++) {
      world.step(1 / 60);
    }
    expect(world.enemyNest!.hp).toBe(0);
    expect(world.over).toEqual({ win: true, reason: "target" });
  });

  it("攻击敌方巢穴会产生受击与摧毁事件", () => {
    const world = makeWorld({
      startWorkers: 0,
      enemyNest: { x: 420, y: 450, hp: 30 },
    });
    const soldier = world.spawnUnitAt("player", "soldier", 390, 450);
    soldier.x = 390;
    soldier.y = 450;
    soldier.attackCooldown = 0;

    world.step(1 / 60);
    expect(world.nestHits.length).toBeGreaterThan(0);

    for (let i = 0; i < 3 * 60; i++) {
      world.step(1 / 60);
    }
    expect(world.nestDestroyed.length).toBeGreaterThan(0);
    expect(world.nestDestroyed[0]!.team).toBe("enemy");
    expect(world.over).toEqual({ win: true, reason: "target" });
  });

  it("沿线推进时只打挡路的敌人，不被侧后方敌人拽走", () => {
    const world = makeWorld({
      startWorkers: 0,
      enemyNest: { x: 1400, y: 450 }, 
    });
    const player = world.spawnUnitAt("player", "soldier", 400, 450);
    player.x = 400;
    player.y = 450;
    const enemy = world.spawnUnitAt("enemy", "soldier", 320, 450);
    enemy.x = 320;
    enemy.y = 450;
    enemy.angle = 0;

    world.beginStroke(380, 450);
    world.extendStroke(1360, 450);
    world.endStroke();

    const x0 = player.x;
    for (let i = 0; i < 60; i++) {
      world.step(1 / 60);
    }
    expect(player.x).toBeGreaterThan(x0 + 20);
  });

  it("敌方会按配置刷兵", () => {
    const world = makeWorld({
      startWorkers: 0,
      enemyNest: { x: 1400, y: 450 },
      enemySpawn: { interval: 5, maxAlive: 2, startAt: 1 },
      timeLimit: 60,
    });

    for (let i = 0; i < 20 * 60; i++) {
      world.step(1 / 60);
    }
    const enemies = world.countKind("enemy", "soldier");
    expect(enemies).toBeGreaterThan(0);
    expect(enemies).toBeLessThanOrEqual(2);
  });
});
