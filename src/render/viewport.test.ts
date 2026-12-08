import { describe, expect, it } from "vitest";
import { computeViewport, screenToWorldPoint } from "./viewport";

describe("视口映射", () => {
  it("世界与视口同尺寸时 1:1", () => {
    const vp = computeViewport(1600, 900, 1600, 900);
    expect(vp).toEqual({ scale: 1, offsetX: 0, offsetY: 0 });
  });

  it("手机横屏 844×390：上下贴边、左右留黑边", () => {
    const vp = computeViewport(1600, 900, 844, 390);
    expect(vp.scale).toBeCloseTo(390 / 900, 8);
    expect(vp.offsetY).toBe(0);
    expect(vp.offsetX).toBeCloseTo((844 - 1600 * (390 / 900)) / 2, 8);
  });

  it("更宽的视口只在左右留黑边", () => {
    const vp = computeViewport(1600, 900, 1920, 1080);
    expect(vp.scale).toBe(1.2);
    expect(vp.offsetX).toBe(0);
    expect(vp.offsetY).toBe(0);
  });

  it("竖屏视口在上下留黑边", () => {
    const vp = computeViewport(1600, 900, 800, 900);
    expect(vp.scale).toBe(0.5);
    expect(vp.offsetX).toBe(0);
    expect(vp.offsetY).toBe(225);
  });

  it("屏幕坐标能还原回世界坐标", () => {
    const vp = computeViewport(1600, 900, 844, 390);
    const point = screenToWorldPoint(
      vp.offsetX + 800 * vp.scale,
      vp.offsetY + 450 * vp.scale,
      vp,
    );
    expect(point.x).toBeCloseTo(800, 6);
    expect(point.y).toBeCloseTo(450, 6);
  });

  it("非法世界尺寸会报错", () => {
    expect(() => computeViewport(0, 900, 844, 390)).toThrow();
  });
});
