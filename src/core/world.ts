import {
  AGGRO_RANGE,
  ATTACK_INTERVAL,
  ATTACK_RANGE,
  BITE_TIME,
  HIT_FLASH_TIME,
  NEST_RANGE,
  UNIT_STATS,
  flankMultiplier,
} from "./combat";
import { createRng, type Rng } from "./rng";
import { TerrainGrid } from "./terrain";
import { TrailField } from "./trail";
import type { UnitKind, Vec2 } from "./types";

export type { UnitKind } from "./types";

export const STROKE_LIFE = 20;
export const BRUSH_RADIUS = 60;
export const CARRY = 3;
export const WORKER_COST = 15;
export const SOLDIER_COST = 30;
export const SPITTER_COST = 55;
export const TANK_COST = 90;
export const NODE_RADIUS = 34;

export type Team = "player" | "enemy";
export type UnitState = "seek" | "toNode" | "toNest";
export type Objective = "collect" | "destroy";

export interface Unit {
  id: number;
  team: Team;
  kind: UnitKind;
  x: number;
  y: number;
  angle: number;
  speed: number;
  hp: number;
  maxHp: number;
  state: UnitState;
  nodeId: number | null;
  carrying: number;
  /** 是否已经被路线派出（派出后会持续推进，直到战斗结束） */
  committed: boolean;
  /** 攻击冷却（秒） */
  attackCooldown: number;
  /** 前扑动作剩余时间（秒） */
  biteTimer: number;
  /** 受击闪白剩余时间（秒） */
  hitFlash: number;
}

export interface FoodNode {
  id: number;
  x: number;
  y: number;
  food: number;
  capacity: number;
  radius: number;
}

export interface Nest {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
}

export interface EnemySpawn {
  interval: number;
  maxAlive: number;
  startAt: number;
}

export interface Wave {
  at: number;
  count: number;
}

export type StrokeIntent = "food" | "attack" | "recall";

export interface Stroke {
  points: Vec2[];
  life: number;
  maxLife: number;
  intent: StrokeIntent;
}

export interface Projectile {
  x: number;
  y: number;
  tx: number;
  ty: number;
  speed: number;
  team: Team;
  kind: UnitKind;
  damage: number;
  radius: number;
  targetId: number;
}

export interface WorldOptions {
  width: number;
  height: number;
  seed?: number;
  startWorkers?: number;
  startFood?: number;
  timeLimit?: number;
  target?: number;
  nodes?: Array<{ x: number; y: number; food: number }>;
  terrain?: TerrainGrid;
  nest?: Vec2;
  objective?: Objective;
  playerNestHp?: number;
  enemyNest?: { x: number; y: number; hp?: number };
  enemySpawn?: EnemySpawn;
  waves?: Wave[];
}

export interface WorldResult {
  win: boolean;
  reason: "target" | "time" | "nest";
}

export class World {
  readonly width: number;
  readonly height: number;
  readonly field: TrailField;
  readonly terrain: TerrainGrid;
  readonly playerNest: Nest;
  readonly enemyNest: Nest | null;
  readonly objective: Objective;
  readonly target: number;
  readonly timeLimit: number;

  readonly ants: Unit[] = [];
  readonly nodes: FoodNode[] = [];
  strokes: Stroke[] = [];

  food: number;
  collected = 0;
  time = 0;
  over: WorldResult | null = null;

  /** 本帧命中事件（渲染用） */
  readonly hits: Array<{ x: number; y: number; flank: number }> = [];
  /** 本帧死亡事件（渲染用） */
  readonly deaths: Array<{ x: number; y: number; team: Team }> = [];
  /** 飞行中的酸液弹 */
  readonly projectiles: Projectile[] = [];
  /** 本帧巢穴受击（渲染/音效用） */
  readonly nestHits: Array<{ x: number; y: number }> = [];
  /** 本帧巢穴被摧毁（渲染用） */
  readonly nestDestroyed: Array<{ x: number; y: number; team: Team }> = [];

  private readonly rng: Rng;
  private readonly enemySpawn: EnemySpawn | null;
  private readonly waves: Wave[] | null;
  private waveIndex = 0;
  private attacking = false;
  private current: Stroke | null = null;
  private nextId = 1;
  private enemyTimer = 0;
  private lastNestHit = -1;

  constructor(options: WorldOptions) {
    this.width = options.width;
    this.height = options.height;
    this.field = new TrailField(this.width, this.height, 24);
    this.terrain = options.terrain ?? new TerrainGrid(this.width, this.height, 32);
    this.rng = createRng(options.seed ?? 1);
    this.objective = options.objective ?? "collect";
    this.food = options.startFood ?? 0;
    this.target = options.target ?? 100;
    this.timeLimit = options.timeLimit ?? 90;
    this.enemySpawn = options.enemySpawn ?? null;
    this.waves = options.waves ?? null;

    const nest = options.nest ?? { x: 180, y: this.height / 2 };
    const playerHp = options.playerNestHp ?? 1200;
    this.playerNest = { x: nest.x, y: nest.y, hp: playerHp, maxHp: playerHp };

    this.enemyNest = options.enemyNest
      ? {
          x: options.enemyNest.x,
          y: options.enemyNest.y,
          hp: options.enemyNest.hp ?? 1200,
          maxHp: options.enemyNest.hp ?? 1200,
        }
      : null;

    this.nodes = (options.nodes ?? []).map((node, index) => ({
      id: index + 1,
      x: node.x,
      y: node.y,
      food: node.food,
      capacity: node.food,
      radius: NODE_RADIUS,
    }));

    const workers = options.startWorkers ?? 0;
    for (let i = 0; i < workers; i++) {
      this.spawnUnitAt("player", "worker", this.playerNest.x, this.playerNest.y);
    }
  }

  /** 兼容旧代码：nest 指向玩家蚁巢 */
  get nest(): Vec2 {
    return this.playerNest;
  }

  /** 下一波来袭预警（3 秒内） */
  get incomingWave(): { count: number; seconds: number } | null {
    if (!this.waves || this.over) {
      return null;
    }
    const next = this.waves[this.waveIndex];
    if (!next) {
      return null;
    }
    const seconds = next.at - this.time;
    if (seconds > 0 && seconds <= 3) {
      return { count: next.count, seconds };
    }
    return null;
  }

  get workerCount(): number {
    return this.countKind("player", "worker");
  }

  countKind(team: Team, kind: UnitKind): number {
    let n = 0;
    for (const unit of this.ants) {
      if (unit.team === team && unit.kind === kind && unit.hp > 0) {
        n++;
      }
    }
    return n;
  }

  spawnWorker(): boolean {
    if (this.over || this.food < WORKER_COST) {
      return false;
    }
    this.food -= WORKER_COST;
    this.spawnUnitAt("player", "worker", this.playerNest.x, this.playerNest.y);
    return true;
  }

  spawnSoldier(): boolean {
    return this.spawnPlayer("soldier", SOLDIER_COST);
  }

  spawnSpitter(): boolean {
    return this.spawnPlayer("spitter", SPITTER_COST);
  }

  spawnTank(): boolean {
    return this.spawnPlayer("tank", TANK_COST);
  }

  private spawnPlayer(kind: UnitKind, cost: number): boolean {
    if (this.over || this.food < cost) {
      return false;
    }
    this.food -= cost;
    this.spawnUnitAt("player", kind, this.playerNest.x, this.playerNest.y);
    return true;
  }

  /** 直接落一个单位（测试 / 刷兵用） */
  spawnUnitAt(team: Team, kind: UnitKind, x: number, y: number): Unit {
    const stats = UNIT_STATS[kind];
    const jitter = () => (this.rng.next() - 0.5) * 80;
    const clamp = (value: number, max: number): number =>
      Math.min(max - 10, Math.max(10, value));
    let px = clamp(x + jitter(), this.width);
    let py = clamp(y + jitter(), this.height);
    // 出生点被地形占住时，向四周找最近的空地
    if (this.terrain.isBlocked(px, py)) {
      const offsets: Array<[number, number]> = [
        [0, 0],
        [40, 0],
        [-40, 0],
        [0, 40],
        [0, -40],
        [40, 40],
        [-40, 40],
        [40, -40],
        [-40, -40],
        [80, 0],
        [-80, 0],
        [0, 80],
        [0, -80],
      ];
      for (const [dx, dy] of offsets) {
        const cx = clamp(x + dx, this.width);
        const cy = clamp(y + dy, this.height);
        if (!this.terrain.isBlocked(cx, cy)) {
          px = cx;
          py = cy;
          break;
        }
      }
    }
    const unit: Unit = {
      id: this.nextId++,
      team,
      kind,
      x: px,
      y: py,
      angle: team === "player" ? 0 : Math.PI,
      speed: stats.speed + this.rng.next() * 10,
      hp: stats.hp,
      maxHp: stats.hp,
      state: "seek",
      nodeId: null,
      carrying: 0,
      committed: team === "player" && kind === "soldier" && this.attacking,
      attackCooldown: this.rng.next() * 0.3,
      biteTimer: 0,
      hitFlash: 0,
    };
    this.ants.push(unit);
    return unit;
  }

  beginStroke(x: number, y: number): void {
    this.current = {
      points: [{ x, y }],
      life: STROKE_LIFE,
      maxLife: STROKE_LIFE,
      intent: "food",
    };
    this.strokes.push(this.current);
  }

  extendStroke(x: number, y: number): void {
    const stroke = this.current;
    if (!stroke) {
      return;
    }
    const last = stroke.points[stroke.points.length - 1]!;
    if (Math.hypot(x - last.x, y - last.y) < 2) {
      return;
    }
    this.field.paintSegment(
      last.x,
      last.y,
      x,
      y,
      BRUSH_RADIUS,
      (px, py) => this.terrain.isBlocked(px, py),
    );
    stroke.points.push({ x, y });
    stroke.intent = this.classifyIntent(x, y);
  }

  endStroke(): void {
    const stroke = this.current;
    this.current = null;
    if (!stroke) {
      return;
    }
    if (stroke.points.length < 2) {
      this.strokes = this.strokes.filter((s) => s !== stroke);
      return;
    }
    const end = stroke.points[stroke.points.length - 1]!;
    stroke.intent = this.classifyIntent(end.x, end.y);

    if (stroke.intent === "attack") {
      this.commitArmy();
      for (let i = 1; i < stroke.points.length; i++) {
        const a = stroke.points[i - 1]!;
        const b = stroke.points[i]!;
        this.field.paintSegment(
          a.x,
          a.y,
          b.x,
          b.y,
          BRUSH_RADIUS,
          (px, py) => this.terrain.isBlocked(px, py),
          true,
        );
      }
      return;
    }

    if (stroke.intent === "recall") {
      this.recall();
    }
  }

  /** 进攻线是全军命令：所有待命兵蚁都进入已出击状态 */
  private commitArmy(): void {
    this.attacking = true;
    for (const unit of this.ants) {
      if (unit.team === "player" && unit.kind === "soldier") {
        unit.committed = true;
      }
    }
  }

  private classifyIntent(x: number, y: number): StrokeIntent {
    if (
      this.enemyNest &&
      Math.hypot(x - this.enemyNest.x, y - this.enemyNest.y) < 350
    ) {
      return "attack";
    }
    if (Math.hypot(x - this.playerNest.x, y - this.playerNest.y) < 300) {
      return "recall";
    }
    return "food";
  }

  /** 画回自家巢穴：取消所有出击，并清掉旧的进攻线 */
  private recall(): void {
    this.attacking = false;
    for (const unit of this.ants) {
      if (unit.team === "player") {
        unit.committed = false;
      }
    }
    this.field.clearCombat();
    this.strokes = this.strokes.filter((stroke) => stroke.intent !== "attack");
  }

  step(dt: number): void {
    if (this.over) {
      return;
    }
    this.time += dt;

    for (const stroke of this.strokes) {
      stroke.life -= dt;
    }
    this.strokes = this.strokes.filter((s) => s.life > 0);
    this.field.step(dt, STROKE_LIFE, (x, y) =>
      this.terrain.trailDecayMulAt(x, y),
    );

    this.spawnEnemy(dt);

    for (const unit of this.ants) {
      if (unit.hp <= 0) {
        continue;
      }
      unit.attackCooldown = Math.max(0, unit.attackCooldown - dt);
      unit.biteTimer = Math.max(0, unit.biteTimer - dt);
      unit.hitFlash = Math.max(0, unit.hitFlash - dt);
      this.updateUnit(unit, dt);
    }

    this.updateProjectiles(dt);
    this.removeDead();
    this.checkEnd();
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]!;
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * dt;
      if (dist <= step + 6) {
        this.projectiles.splice(i, 1);
        this.applySplash(p);
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    }
  }

  private applySplash(p: Projectile): void {
    this.hits.push({ x: p.tx, y: p.ty, flank: 1 });
    for (const unit of this.ants) {
      if (unit.team === p.team || unit.hp <= 0) {
        continue;
      }
      if (Math.hypot(unit.x - p.tx, unit.y - p.ty) > p.radius) {
        continue;
      }
      const mul = unit.id === p.targetId ? 1 : 0.6;
      unit.hp = Math.max(0, unit.hp - p.damage * mul);
      unit.hitFlash = HIT_FLASH_TIME;
    }
  }

  private spawnEnemy(dt: number): void {
    const nest = this.enemyNest;
    if (!nest) {
      return;
    }

    if (this.waves) {
      while (
        this.waveIndex < this.waves.length &&
        this.time >= this.waves[this.waveIndex]!.at
      ) {
        const wave = this.waves[this.waveIndex]!;
        for (let i = 0; i < wave.count; i++) {
          this.spawnUnitAt("enemy", "soldier", nest.x, nest.y);
        }
        this.waveIndex++;
      }
      return;
    }

    const config = this.enemySpawn;
    if (!config || this.time < config.startAt) {
      return;
    }
    this.enemyTimer -= dt;
    if (this.enemyTimer > 0) {
      return;
    }
    if (this.countKind("enemy", "soldier") >= config.maxAlive) {
      this.enemyTimer = 0.5;
      return;
    }
    this.spawnUnitAt("enemy", "soldier", nest.x, nest.y);
    this.enemyTimer = config.interval;
  }

  private updateUnit(unit: Unit, dt: number): void {
    if (unit.kind === "worker") {
      this.updateWorker(unit, dt);
    } else {
      this.updateSoldier(unit, dt);
    }
  }

  private updateWorker(unit: Unit, dt: number): void {
    const threat = this.nearestEnemy(unit, 90);
    if (threat) {
      this.moveToward(unit, this.playerNest, dt);
      return;
    }

    if (unit.carrying > 0) {
      if (Math.hypot(unit.x - this.playerNest.x, unit.y - this.playerNest.y) <= 26) {
        this.food += unit.carrying;
        this.collected += unit.carrying;
        unit.carrying = 0;
        const node = this.findNode(unit.nodeId);
        if (node && node.food > 0) {
          unit.state = "toNode";
        } else {
          unit.state = "seek";
          unit.nodeId = null;
        }
      } else {
        this.moveToward(unit, this.playerNest, dt);
      }
      return;
    }

    if (unit.state === "toNode") {
      const node = this.findNode(unit.nodeId);
      if (!node || node.food <= 0) {
        unit.state = "seek";
        unit.nodeId = null;
        return;
      }
      if (Math.hypot(unit.x - node.x, unit.y - node.y) <= node.radius + 8) {
        const take = Math.min(CARRY, node.food);
        node.food -= take;
        unit.carrying = take;
        unit.state = "toNest";
      } else {
        this.moveToward(unit, node, dt);
      }
      return;
    }

    const near = this.nodeAt(unit.x, unit.y);
    if (near) {
      unit.nodeId = near.id;
      unit.state = "toNode";
      return;
    }
    if (this.followTrail(unit, dt)) {
      return;
    }
    if (Math.hypot(unit.x - this.playerNest.x, unit.y - this.playerNest.y) > 70) {
      this.moveToward(unit, this.playerNest, dt);
    }
  }

  private updateSoldier(unit: Unit, dt: number): void {
    const stats = UNIT_STATS[unit.kind];
    // 玩家士兵在进攻线上时，只理会近处"挡路"的敌人，其余情况才自由索敌
    const onCombatTrail =
      unit.team === "player" &&
      this.field.sampleCombat(unit.x, unit.y) > 0.05;
    // 踩到进攻线即视为接到出击命令，哪怕此刻正在交战
    if (unit.team === "player" && onCombatTrail) {
      unit.committed = true;
    }
    const engageRange =
      unit.team === "player"
        ? onCombatTrail
          ? Math.max(45, stats.range + 10)
          : unit.committed
            ? AGGRO_RANGE
            : 340
        : AGGRO_RANGE;
    const target = this.nearestEnemy(unit, engageRange);
    if (target) {
      // 未出击的士兵不追出家门太远，避免被敌人一路钓到对方巢穴
      if (
        unit.team === "player" &&
        !unit.committed &&
        !onCombatTrail &&
        Math.hypot(unit.x - this.playerNest.x, unit.y - this.playerNest.y) > 340
      ) {
        this.garrison(unit, dt);
        return;
      }
      const reach = stats.range > 0 ? stats.range : ATTACK_RANGE;
      if (Math.hypot(unit.x - target.x, unit.y - target.y) <= reach + 12) {
        this.attackUnit(unit, target);
      } else {
        this.moveToward(unit, target, dt);
      }
      return;
    }

    const enemyNest = unit.team === "player" ? this.enemyNest : this.playerNest;
    if (!enemyNest) {
      if (!this.followTrail(unit, dt)) {
        this.moveToward(unit, this.playerNest, dt);
      }
      return;
    }

    if (Math.hypot(unit.x - enemyNest.x, unit.y - enemyNest.y) <= NEST_RANGE) {
      this.attackNest(unit, enemyNest);
      return;
    }

    // 玩家士兵：只跟随"进攻线"；没画线就守在巢边
    if (unit.team === "player") {
      if (onCombatTrail && this.followTrail(unit, dt)) {
        return;
      }
      if (unit.committed) {
        this.moveToward(unit, enemyNest, dt);
        return;
      }
      this.garrison(unit, dt);
      return;
    }

    this.moveToward(unit, enemyNest, dt);
  }

  private garrison(unit: Unit, dt: number): void {
    const angle = (unit.id * 2.399963) % (Math.PI * 2);
    const radius = 80 + (unit.id % 5) * 18;
    const x = this.playerNest.x + Math.cos(angle) * radius;
    const y = this.playerNest.y + Math.sin(angle) * radius;
    if (Math.hypot(unit.x - x, unit.y - y) > 8) {
      this.moveToward(unit, { x, y }, dt);
    }
  }

  private attackUnit(attacker: Unit, target: Unit): void {
    if (attacker.attackCooldown > 0) {
      return;
    }
    const stats = UNIT_STATS[attacker.kind];
    const flank = flankMultiplier(attacker, target);
    attacker.attackCooldown = ATTACK_INTERVAL;
    attacker.biteTimer = BITE_TIME;
    attacker.angle = Math.atan2(target.y - attacker.y, target.x - attacker.x);

    if (stats.range > 0) {
      // 远程：发射酸液弹，落点范围伤害
      this.projectiles.push({
        x: attacker.x,
        y: attacker.y,
        tx: target.x,
        ty: target.y,
        speed: 320,
        team: attacker.team,
        kind: attacker.kind,
        damage: stats.dps * ATTACK_INTERVAL * flank,
        radius: 40,
        targetId: target.id,
      });
      return;
    }

    const damage = stats.dps * ATTACK_INTERVAL * flank;
    target.hp = Math.max(0, target.hp - damage);
    target.hitFlash = HIT_FLASH_TIME;
    this.hits.push({ x: target.x, y: target.y, flank });

    // 甲壳蚁撞击：把目标顶开一点
    if (attacker.kind === "tank") {
      const push = 8;
      const angle = Math.atan2(target.y - attacker.y, target.x - attacker.x);
      this.tryMove(
        target,
        Math.cos(angle) * push,
        Math.sin(angle) * push,
      );
    }
  }

  private attackNest(attacker: Unit, nest: Nest): void {
    if (attacker.attackCooldown > 0) {
      return;
    }
    const wasAlive = nest.hp > 0;
    const damage = UNIT_STATS[attacker.kind].dps * ATTACK_INTERVAL;
    nest.hp = Math.max(0, nest.hp - damage);
    attacker.attackCooldown = ATTACK_INTERVAL;
    attacker.biteTimer = BITE_TIME;
    attacker.angle = Math.atan2(nest.y - attacker.y, nest.x - attacker.x);
    this.hits.push({ x: nest.x, y: nest.y, flank: 1 });

    if (wasAlive && nest.hp <= 0) {
      this.nestDestroyed.push({
        x: nest.x,
        y: nest.y,
        team: nest === this.playerNest ? "player" : "enemy",
      });
      return;
    }
    if (this.time - this.lastNestHit > 0.25) {
      this.lastNestHit = this.time;
      this.nestHits.push({ x: nest.x, y: nest.y });
    }
  }

  private nearestEnemy(unit: Unit, range: number): Unit | null {
    let best: Unit | null = null;
    let bestDist = Infinity;
    for (const other of this.ants) {
      if (other.team === unit.team || other.hp <= 0) {
        continue;
      }
      const d = Math.hypot(unit.x - other.x, unit.y - other.y);
      // 草丛里的单位更难被发现
      const effective = range * this.terrain.concealAt(other.x, other.y);
      if (d <= effective && d < bestDist) {
        bestDist = d;
        best = other;
      }
    }
    return best;
  }

  private removeDead(): void {
    for (let i = this.ants.length - 1; i >= 0; i--) {
      const unit = this.ants[i]!;
      if (unit.hp <= 0) {
        this.deaths.push({ x: unit.x, y: unit.y, team: unit.team });
        this.ants.splice(i, 1);
      }
    }
  }

  private checkEnd(): void {
    if (this.enemyNest && this.enemyNest.hp <= 0) {
      this.over = { win: true, reason: "target" };
      return;
    }
    if (this.playerNest.hp <= 0) {
      this.over = { win: false, reason: "nest" };
      return;
    }
    if (this.objective === "collect" && this.collected >= this.target) {
      this.over = { win: true, reason: "target" };
      return;
    }
    if (this.time >= this.timeLimit) {
      this.over = { win: false, reason: "time" };
    }
  }

  private findNode(id: number | null): FoodNode | null {
    if (id === null) {
      return null;
    }
    return this.nodes.find((node) => node.id === id) ?? null;
  }

  private nodeAt(x: number, y: number): FoodNode | null {
    for (const node of this.nodes) {
      if (node.food <= 0) {
        continue;
      }
      if (Math.hypot(x - node.x, y - node.y) <= node.radius + 14) {
        return node;
      }
    }
    return null;
  }

  private moveToward(unit: Unit, target: Vec2, dt: number): void {
    const dx = target.x - unit.x;
    const dy = target.y - unit.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) {
      return;
    }
    unit.angle = Math.atan2(dy, dx);
    const speed = unit.speed * this.terrain.speedMulAt(unit.x, unit.y);
    const step = Math.min(speed * dt, len);
    this.tryMove(unit, (dx / len) * step, (dy / len) * step);
  }

  private followTrail(unit: Unit, dt: number): boolean {
    const sample = this.field.sample(unit.x, unit.y);
    if (sample.strength < 0.05) {
      return false;
    }
    const wobble = Math.sin(this.time * 5 + unit.id * 1.7) * 0.22;
    const dx = sample.x - sample.y * wobble;
    const dy = sample.y + sample.x * wobble;
    const len = Math.hypot(dx, dy) || 1;

    unit.angle = Math.atan2(dy, dx);
    const speed = unit.speed * this.terrain.speedMulAt(unit.x, unit.y);
    this.tryMove(unit, (dx / len) * speed * dt, (dy / len) * speed * dt);
    return true;
  }

  /** 先尝试整体移动，再尝试沿单轴滑行；都失败就停下 */
  private tryMove(unit: Unit, vx: number, vy: number): void {
    if (!this.terrain.isBlocked(unit.x + vx, unit.y + vy)) {
      unit.x += vx;
      unit.y += vy;
    } else {
      if (!this.terrain.isBlocked(unit.x + vx, unit.y)) {
        unit.x += vx;
      }
      if (!this.terrain.isBlocked(unit.x, unit.y + vy)) {
        unit.y += vy;
      }
    }
    this.clampAnt(unit);
  }

  private clampAnt(unit: Unit): void {
    const pad = 10;
    unit.x = Math.min(this.width - pad, Math.max(pad, unit.x));
    unit.y = Math.min(this.height - pad, Math.max(pad, unit.y));
  }
}
