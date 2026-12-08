/**
 * 程序化音效：不需要任何音频资源。
 * 浏览器用 AudioContext，微信小游戏用 wx.createWebAudioContext。
 */

export type SoundName =
  | "spawn"
  | "hit"
  | "death"
  | "nest"
  | "win"
  | "lose"
  | "click";

export interface AudioSink {
  /** 必须在用户手势里调用（浏览器自动播放策略） */
  init(): void;
  play(name: SoundName): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
}

interface OscillatorLike {
  type: string;
  frequency: {
    setValueAtTime(value: number, time: number): void;
    exponentialRampToValueAtTime(value: number, time: number): void;
  };
  connect(node: unknown): unknown;
  start(time: number): void;
  stop(time: number): void;
}

interface GainLike {
  gain: {
    setValueAtTime(value: number, time: number): void;
    exponentialRampToValueAtTime(value: number, time: number): void;
  };
  connect(node: unknown): unknown;
}

export interface AudioContextLike {
  currentTime: number;
  state?: string;
  resume?(): Promise<void>;
  createOscillator(): OscillatorLike;
  createGain(): GainLike;
  destination: unknown;
}

export function createSfx(
  getContext: () => AudioContextLike | null,
): AudioSink {
  let ctx: AudioContextLike | null = null;
  let muted = false;
  let lastHit = 0;
  let lastDeath = 0;
  let lastNest = 0;

  const tone = (
    freq: number,
    dur: number,
    type: string,
    gain: number,
    slideTo?: number,
    delay = 0,
  ): void => {
    const c = ctx;
    if (!c) {
      return;
    }
    try {
      const t = c.currentTime + delay;
      const osc = c.createOscillator();
      const amp = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      }
      amp.gain.setValueAtTime(gain, t);
      amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(amp);
      amp.connect(c.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // 某些环境不支持振荡器，静默失败
    }
  };

  const play = (name: SoundName): void => {
    if (!ctx || muted) {
      return;
    }
    const now = Date.now();
    switch (name) {
      case "spawn":
        tone(520, 0.06, "triangle", 0.04, 700);
        break;
      case "click":
        tone(640, 0.04, "triangle", 0.03);
        break;
      case "hit":
        if (now - lastHit < 55) {
          return;
        }
        lastHit = now;
        tone(200 + Math.random() * 100, 0.03, "square", 0.012);
        break;
      case "death":
        if (now - lastDeath < 80) {
          return;
        }
        lastDeath = now;
        tone(150, 0.1, "sawtooth", 0.025, 70);
        break;
      case "nest":
        if (now - lastNest < 220) {
          return;
        }
        lastNest = now;
        tone(90, 0.18, "sine", 0.07, 45);
        break;
      case "win":
        tone(523, 0.16, "triangle", 0.05, undefined, 0);
        tone(659, 0.16, "triangle", 0.05, undefined, 0.13);
        tone(784, 0.22, "triangle", 0.05, undefined, 0.26);
        break;
      case "lose":
        tone(392, 0.2, "sine", 0.05, undefined, 0);
        tone(330, 0.2, "sine", 0.05, undefined, 0.18);
        tone(262, 0.28, "sine", 0.05, undefined, 0.36);
        break;
    }
  };

  return {
    init() {
      try {
        if (!ctx) {
          ctx = getContext();
        }
        if (ctx?.state === "suspended") {
          void ctx.resume?.();
        }
      } catch {
        // 浏览器可能因自动播放策略抛错，静默降级
        ctx = null;
      }
    },
    play,
    setMuted(value: boolean) {
      muted = value;
    },
    isMuted() {
      return muted;
    },
  };
}
