import type { Team, UnitKind } from "../core/world";

export interface AntSprite {
  image: unknown;
  width: number;
  height: number;
}

type CanvasFactory = (width: number, height: number) => unknown;

interface Palette {
  body: string;
  light: string;
  dark: string;
  accent?: string;
}

export const ANT_SIZE: Record<UnitKind, [number, number]> = {
  worker: [20, 11],
  soldier: [30, 17],
  spitter: [24, 13],
  tank: [34, 20],
};

const PALETTES: Record<Team, Record<UnitKind, Palette>> = {
  player: {
    worker: { body: "#ffb865", light: "#ffd9a8", dark: "#9a5312" },
    soldier: { body: "#ff8a2a", light: "#ffc27a", dark: "#7a3606" },
    spitter: {
      body: "#ffb35c",
      light: "#ffd6a0",
      dark: "#8a4a12",
      accent: "#bff26a",
    },
    tank: { body: "#cdbba6", light: "#efe2d0", dark: "#6f5f50" },
  },
  enemy: {
    worker: { body: "#6fb4ff", light: "#bfe0ff", dark: "#24568f" },
    soldier: { body: "#3d8bff", light: "#a9d4ff", dark: "#173f73" },
    spitter: {
      body: "#6fc6ff",
      light: "#cfefff",
      dark: "#1f5a8f",
      accent: "#86e6ff",
    },
    tank: { body: "#aec2d6", light: "#dfeaf5", dark: "#4a5c70" },
  },
};

interface Spec {
  abX: number;
  abRX: number;
  abRY: number;
  thoraxX: number;
  thoraxRX: number;
  thoraxRY: number;
  headX: number;
  headR: number;
  legWidth: number;
  legSpread: number;
  antenna: number;
  mandibles: boolean;
}

const WORKER_SPEC: Spec = {
  abX: -4.4,
  abRX: 4.2,
  abRY: 3.1,
  thoraxX: 2.0,
  thoraxRX: 2.4,
  thoraxRY: 2.1,
  headX: 6.6,
  headR: 2.4,
  legWidth: 0.8,
  legSpread: 1,
  antenna: 0.9,
  mandibles: false,
};

const SPITTER_SPEC: Spec = {
  abX: -4.8,
  abRX: 4.8,
  abRY: 3.5,
  thoraxX: 2.2,
  thoraxRX: 2.6,
  thoraxRY: 2.3,
  headX: 7.0,
  headR: 2.5,
  legWidth: 0.85,
  legSpread: 1.04,
  antenna: 0.95,
  mandibles: false,
};

const TANK_SPEC: Spec = {
  abX: -6.4,
  abRX: 6.2,
  abRY: 4.6,
  thoraxX: 3.0,
  thoraxRX: 3.4,
  thoraxRY: 3.0,
  headX: 9.0,
  headR: 3.0,
  legWidth: 1.35,
  legSpread: 1.22,
  antenna: 0.9,
  mandibles: false,
};

const SOLDIER_SPEC: Spec = {
  abX: -5.4,
  abRX: 5.4,
  abRY: 4.0,
  thoraxX: 2.4,
  thoraxRX: 3.0,
  thoraxRY: 2.7,
  headX: 8.0,
  headR: 3.3,
  legWidth: 1.1,
  legSpread: 1.16,
  antenna: 1,
  mandibles: true,
};

/** 预渲染一只蚂蚁：工蚁小、浅、无颚；兵蚁大、深、有颚。 */
export function createAntSprite(
  createCanvas: CanvasFactory,
  team: Team,
  kind: UnitKind,
): AntSprite {
  const [width, height] = ANT_SIZE[kind];
  const canvas = createCanvas(width * 4, height * 4) as HTMLCanvasElement;
  const g = canvas.getContext("2d");
  if (!g) {
    return { image: canvas, width, height };
  }

  g.translate(width * 2, height * 2);
  g.scale(4, 4);

  const p = PALETTES[team][kind];
  const s =
    kind === "soldier"
      ? SOLDIER_SPEC
      : kind === "spitter"
        ? SPITTER_SPEC
        : kind === "tank"
          ? TANK_SPEC
          : WORKER_SPEC;

  // 腿
  g.strokeStyle = p.dark;
  g.lineWidth = s.legWidth;
  g.lineCap = "round";
  g.lineJoin = "round";
  const legs: Array<Array<[number, number]>> = [
    [[4.0, 1.3], [6.4, 2.4], [7.0, 4.9]],
    [[2.4, 1.6], [4.2, 3.3], [3.7, 5.5]],
    [[0.9, 1.6], [0.3, 3.5], [1.9, 5.5]],
  ];
  for (const side of [1, -1]) {
    for (const leg of legs) {
      g.beginPath();
      g.moveTo(leg[0]![0], leg[0]![1] * side * s.legSpread);
      g.lineTo(leg[1]![0], leg[1]![1] * side * s.legSpread);
      g.lineTo(leg[2]![0], leg[2]![1] * side * s.legSpread);
      g.stroke();
    }
  }

  // 腹部
  const ab = g.createRadialGradient(
    s.abX - 2,
    -1.5,
    0.5,
    s.abX,
    0,
    s.abRX + 1,
  );
  ab.addColorStop(0, p.light);
  ab.addColorStop(1, p.body);
  g.beginPath();
  g.ellipse(s.abX, 0, s.abRX, s.abRY, 0, 0, Math.PI * 2);
  g.fillStyle = ab;
  g.fill();
  g.strokeStyle = p.dark;
  g.lineWidth = 0.7;
  g.stroke();

  // 喷酸蚁的酸囊
  if (kind === "spitter") {
    g.fillStyle = p.accent ?? "#bff26a";
    g.strokeStyle = p.dark;
    g.lineWidth = 0.6;
    g.beginPath();
    g.ellipse(s.abX + 0.6, 0, s.abRX * 0.52, s.abRY * 0.62, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = "rgba(255,255,255,.55)";
    g.beginPath();
    g.arc(s.abX - 0.6, -1.0, 1.0, 0, Math.PI * 2);
    g.fill();
  }

  // 甲壳蚁的背甲
  if (kind === "tank") {
    g.strokeStyle = "rgba(255,255,255,.4)";
    g.lineWidth = 0.9;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.ellipse(
        s.abX - 3.0 + i * 3.0,
        0,
        1.4,
        s.abRY - 1.2,
        0,
        -1.0,
        1.0,
      );
      g.stroke();
    }
  }

  // 腹节纹
  g.strokeStyle = "rgba(0,0,0,.16)";
  g.lineWidth = 0.55;
  for (const dx of [-2.1, 0.5]) {
    g.beginPath();
    g.ellipse(
      s.abX + dx,
      0,
      0.9,
      s.abRY - 0.9,
      0,
      -Math.PI / 2 + 0.2,
      Math.PI / 2 - 0.2,
    );
    g.stroke();
  }

  // 腹柄节
  g.beginPath();
  g.ellipse(s.abX + s.abRX - 0.4, 0, 1.5, 1.3, 0, 0, Math.PI * 2);
  g.fillStyle = p.body;
  g.fill();
  g.stroke();

  // 胸节
  g.beginPath();
  g.ellipse(s.thoraxX, 0, s.thoraxRX, s.thoraxRY, 0, 0, Math.PI * 2);
  g.fillStyle = p.body;
  g.fill();
  g.stroke();

  // 兵蚁的胸甲
  if (kind === "soldier") {
    g.strokeStyle = "rgba(255,255,255,.35)";
    g.lineWidth = 0.6;
    g.beginPath();
    g.ellipse(s.thoraxX, 0, s.thoraxRX - 0.7, s.thoraxRY - 0.7, 0, -1.2, 1.2);
    g.stroke();
  }

  // 头
  g.beginPath();
  g.ellipse(s.headX, 0, s.headR, s.headR * 0.95, 0, 0, Math.PI * 2);
  g.fillStyle = p.body;
  g.fill();
  g.stroke();

  // 复眼
  g.fillStyle = "#1b1208";
  g.beginPath();
  g.arc(s.headX + 1.0, -s.headR * 0.45, s.headR * 0.3, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(s.headX + 1.0, s.headR * 0.45, s.headR * 0.3, 0, Math.PI * 2);
  g.fill();

  // 兵蚁的大颚
  if (s.mandibles) {
    g.fillStyle = p.light;
    g.strokeStyle = p.dark;
    g.lineWidth = 0.6;
    for (const side of [1, -1]) {
      g.beginPath();
      g.moveTo(s.headX + 2.0, 0.8 * side);
      g.quadraticCurveTo(s.headX + 4.4, 0.1 * side, s.headX + 4.2, 2.4 * side);
      g.quadraticCurveTo(s.headX + 2.6, 1.4 * side, s.headX + 2.0, 0.8 * side);
      g.closePath();
      g.fill();
      g.stroke();
    }
  }

  // 触角
  g.strokeStyle = p.dark;
  g.lineWidth = 0.7;
  for (const side of [1, -1]) {
    g.beginPath();
    g.moveTo(s.headX + 1.5, 0.9 * side);
    g.quadraticCurveTo(
      s.headX + 4.0 * s.antenna,
      2.2 * side,
      s.headX + 5.2 * s.antenna,
      3.8 * side,
    );
    g.stroke();
  }

  // 腹部高光
  g.fillStyle = "rgba(255,255,255,.3)";
  g.beginPath();
  g.ellipse(
    s.abX - 2.2,
    -s.abRY * 0.55,
    s.abRX * 0.4,
    s.abRY * 0.25,
    -0.4,
    0,
    Math.PI * 2,
  );
  g.fill();

  return { image: canvas, width, height };
}
