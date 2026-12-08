import { describe, expect, it } from "vitest";
import { createSfx, type AudioContextLike } from "./sfx";

function fakeContext(): { ctx: AudioContextLike; created: () => number } {
  let count = 0;
  const ctx: AudioContextLike = {
    currentTime: 0,
    state: "running",
    resume: async () => {},
    createOscillator() {
      count++;
      return {
        type: "sine",
        frequency: {
          setValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect() {},
        start() {},
        stop() {},
      };
    },
    createGain() {
      return {
        gain: {
          setValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect() {},
      };
    },
    destination: {},
  };
  return { ctx, created: () => count };
}

describe("音效", () => {
  it("初始化后才能播放，静音后不再创建振荡器", () => {
    const { ctx, created } = fakeContext();
    const sfx = createSfx(() => ctx);

    sfx.play("spawn");
    expect(created()).toBe(0);

    sfx.init();
    sfx.play("spawn");
    expect(created()).toBe(1);

    sfx.setMuted(true);
    expect(sfx.isMuted()).toBe(true);
    sfx.play("spawn");
    expect(created()).toBe(1);

    sfx.setMuted(false);
    sfx.play("spawn");
    expect(created()).toBe(2);
  });

  it("音频上下文创建失败时静默降级", () => {
    const sfx = createSfx(() => {
      throw new Error("blocked");
    });
    expect(() => sfx.init()).not.toThrow();
    expect(() => sfx.play("win")).not.toThrow();
  });
});
