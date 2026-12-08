import { describe, expect, it } from "vitest";
import { parseStartLevel } from "./startLevel";

describe("起始关卡解析", () => {
  it("正常数字转成 0 基索引", () => {
    expect(parseStartLevel("1")).toBe(0);
    expect(parseStartLevel("2")).toBe(1);
    expect(parseStartLevel("3.9")).toBe(2);
  });

  it("缺失或非法值回退到第 1 关", () => {
    expect(parseStartLevel(null)).toBe(0);
    expect(parseStartLevel("abc")).toBe(0);
    expect(parseStartLevel("0")).toBe(0);
    expect(parseStartLevel("-5")).toBe(0);
  });
});
