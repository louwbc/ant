import { describe, expect, it } from "vitest";
import {
  isCompactHud,
  pauseButtonRect,
  pauseMenuLayout,
  resourcePanelRect,
  resultButtonRect,
  unitButtonLayout,
  type Rect,
} from "./hudLayout";

function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    b.x < a.x + a.w &&
    a.y < b.y + b.h &&
    b.y < a.y + a.h
  );
}

function inside(r: Rect, width: number, height: number): boolean {
  return r.x >= 0 && r.y >= 0 && r.x + r.w <= width && r.y + r.h <= height;
}

describe("HUD 布局", () => {
  it.each([
    [1600, 900],
    [1280, 720],
    [1001, 600],
    [1000, 600],
    [844, 390],
    [667, 375],
    [568, 320],
    [480, 320],
  ])("%i×%i 下所有元素都在屏幕内且互不重叠", (width, height) => {
    const buttons = unitButtonLayout(width, height, true);
    const panel = resourcePanelRect(width, height);

    expect(buttons).toHaveLength(4);
    for (const button of buttons) {
      expect(inside(button.rect, width, height)).toBe(true);
      expect(button.rect.h).toBeGreaterThanOrEqual(44);
      expect(overlaps(button.rect, panel)).toBe(false);
    }
    expect(inside(panel, width, height)).toBe(true);
  });

  it("窄屏切成两排，宽屏一排四个", () => {
    const phone = unitButtonLayout(844, 390, true);
    const ys = new Set(phone.map((b) => b.rect.y));
    expect(ys.size).toBe(2);

    const desktop = unitButtonLayout(1600, 900, true);
    expect(new Set(desktop.map((b) => b.rect.y)).size).toBe(1);
  });

  it("没有敌方巢穴时只显示工蚁按钮", () => {
    const buttons = unitButtonLayout(844, 390, false);
    expect(buttons).toHaveLength(1);
    expect(buttons[0]!.kind).toBe("worker");
  });

  it("紧凑阈值稳定", () => {
    expect(isCompactHud(999)).toBe(true);
    expect(isCompactHud(1000)).toBe(false);
  });

  it("结算按钮在屏幕内", () => {
    for (const [w, h] of [
      [844, 390],
      [1600, 900],
    ] as const) {
      const rect = resultButtonRect(w, h);
      expect(inside(rect, w, h)).toBe(true);
    }
  });
});

describe("暂停界面布局", () => {
  it.each([
    [1600, 900],
    [844, 390],
    [480, 320],
  ])("%i×%i 下暂停按钮与菜单都在屏幕内", (width, height) => {
    const pause = pauseButtonRect(width, height);
    expect(inside(pause, width, height)).toBe(true);

    const menu = pauseMenuLayout(width, height);
    for (const rect of [menu.card, menu.resume, menu.restart, menu.mute]) {
      expect(inside(rect, width, height)).toBe(true);
    }
    expect(overlaps(menu.resume, menu.restart)).toBe(false);
    expect(overlaps(menu.restart, menu.mute)).toBe(false);
    expect(menu.resume.h).toBeGreaterThanOrEqual(44);
  });
});
