import type { UnitKind } from "./types";

export interface UnitStats {
  hp: number;
  speed: number;
  dps: number;
  /** 0 = 近战；>0 = 远程射程 */
  range: number;
}

export const UNIT_STATS: Record<UnitKind, UnitStats> = {
  worker: { hp: 20, speed: 100, dps: 3, range: 0 },
  soldier: { hp: 55, speed: 80, dps: 12, range: 0 },
  spitter: { hp: 35, speed: 70, dps: 10, range: 120 },
  tank: { hp: 220, speed: 55, dps: 8, range: 0 },
};

export const ATTACK_RANGE = 24;
/** 出招间隔：0.6 秒咬一口，让战斗有节奏和动作 */
export const ATTACK_INTERVAL = 0.6;
export const BITE_TIME = 0.16;
export const HIT_FLASH_TIME = 0.12;
export const AGGRO_RANGE = 110;
export const NEST_RANGE = 46;

/**
 * 侧后方攻击加成：目标面朝移动方向，从背后打 ×1.5，从侧面打 ×1.25。
 * 这是"画线绕后"能产生战果的核心。
 */
export function flankMultiplier(
  attacker: { x: number; y: number },
  target: { x: number; y: number; angle: number },
): number {
  const toAttacker = Math.atan2(attacker.y - target.y, attacker.x - target.x);
  let diff = Math.abs(toAttacker - target.angle);
  if (diff > Math.PI) {
    diff = Math.PI * 2 - diff;
  }
  if (diff > 2.35) {
    return 1.5;
  }
  if (diff > 1.15) {
    return 1.25;
  }
  return 1;
}
