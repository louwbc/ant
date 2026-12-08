import { describe, expect, it } from "vitest";
import { World } from "../core/world";
import { Hud } from "./hud";
import {
  pauseButtonRect,
  pauseMenuLayout,
  resultButtonRect,
  unitButtonLayout,
} from "./hudLayout";

function makeWorld(hasEnemy: boolean): World {
  return new World({
    width: 1600,
    height: 900,
    startWorkers: 0,
    timeLimit: 60,
    target: 100,
    ...(hasEnemy ? { enemyNest: { x: 1420, y: 450 } } : {}),
  });
}

describe("HUD 点击命中", () => {
  it.each([
    [1600, 900],
    [844, 390],
    [568, 320],
  ])("%i×%i 下每个按钮中心都能命中对应兵种", (width, height) => {
    const hud = new Hud(width, height);
    const world = makeWorld(true);
    const buttons = unitButtonLayout(width, height, true);
    for (const button of buttons) {
      const x = button.rect.x + button.rect.w / 2;
      const y = button.rect.y + button.rect.h / 2;
      expect(hud.hitTest(x, y, world, true)).toBe(button.kind);
    }
  });

  it("点击按钮外返回 null", () => {
    const hud = new Hud(844, 390);
    const world = makeWorld(true);
    expect(hud.hitTest(5, 5, world, true)).toBeNull();
  });

  it("第 1 关不显示战斗兵种按钮", () => {
    const hud = new Hud(844, 390);
    const world = makeWorld(false);
    expect(hud.hitTest(600, 340, world, true)).toBeNull();
  });

  it("结算按钮：有下一关返回 next，否则 restart", () => {
    const hud = new Hud(844, 390);
    const world = makeWorld(true);
    world.over = { win: true, reason: "target" };
    const rect = resultButtonRect(844, 390);
    const x = rect.x + rect.w / 2;
    const y = rect.y + rect.h / 2;
    expect(hud.hitTest(x, y, world, true)).toBe("next");
    expect(hud.hitTest(x, y, world, false)).toBe("restart");
  });
});

describe("暂停菜单命中", () => {
  it("暂停按钮中心返回 pause", () => {
    const hud = new Hud(844, 390);
    const world = makeWorld(true);
    const rect = pauseButtonRect(844, 390);
    expect(
      hud.hitTest(rect.x + rect.w / 2, rect.y + rect.h / 2, world, true, false),
    ).toBe("pause");
  });

  it("暂停时三个菜单按钮分别命中", () => {
    const hud = new Hud(844, 390);
    const world = makeWorld(true);
    const menu = pauseMenuLayout(844, 390);
    const center = (rect: { x: number; y: number; w: number; h: number }) =>
      [rect.x + rect.w / 2, rect.y + rect.h / 2] as const;

    const [rx, ry] = center(menu.resume);
    expect(hud.hitTest(rx, ry, world, true, true)).toBe("resume");
    const [sx, sy] = center(menu.restart);
    expect(hud.hitTest(sx, sy, world, true, true)).toBe("restart");
    const [mx, my] = center(menu.mute);
    expect(hud.hitTest(mx, my, world, true, true)).toBe("mute");
  });
});
