import type { Team, UnitKind } from "../core/world";

export interface AntSprite {
  image: unknown;
  width: number;
  height: number;
}

interface Palette {
  body: string;
  light: string;
  dark: string;
}

const PALETTES: Record<Team, Palette> = {
  player: { body: "#ff9d3d", light: "#ffd09a", dark: "#8a4a12" },
  enemy: { body: "#4fa8ff", light: "#b7dcff", dark: "#24568f" },
};

type CanvasFactory = (width: number, height: number) => unknown;

/** 预渲染一只蚂蚁：三节身体 + 六条腿 + 两根触角 */
export function createAntSprite(
  createCanvas: CanvasFactory,
  team: Team,
  kind: UnitKind,
): AntSprite {
  const canvas = createCanvas(104, 60) as HTMLCanvasElement;
  const g = canvas.getContext("2d");
  const width = kind === "soldier" ? 26 : 22;
  const height = kind === "soldier" ? 15 : 13;
  if (!g) {
    return { image: canvas, width, height };
  }

  g.translate(52, 30);
  g.scale(4, 4);

  const palette = PALETTES[team];
  const body = palette.body;
  const light = palette.light;
  const dark = palette.dark;

  // 腿
  g.strokeStyle = dark;
  g.lineWidth = 0.85;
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
      g.moveTo(leg[0]![0], leg[0]![1] * side);
      g.lineTo(leg[1]![0], leg[1]![1] * side);
      g.lineTo(leg[2]![0], leg[2]![1] * side);
      g.stroke();
    }
  }

  // 腹部
  const ab = g.createRadialGradient(-6.5, -1.5, 0.5, -4.8, 0, 6);
  ab.addColorStop(0, light);
  ab.addColorStop(1, body);
  g.beginPath();
  g.ellipse(-4.8, 0, 4.6, 3.5, 0, 0, Math.PI * 2);
  g.fillStyle = ab;
  g.fill();
  g.strokeStyle = dark;
  g.lineWidth = 0.7;
  g.stroke();

  // 腹节纹
  g.strokeStyle = "rgba(0,0,0,.16)";
  g.lineWidth = 0.55;
  for (const dx of [-2.1, 0.5]) {
    g.beginPath();
    g.ellipse(-4.8 + dx, 0, 0.9, 2.7, 0, -Math.PI / 2 + 0.2, Math.PI / 2 - 0.2);
    g.stroke();
  }

  // 腹柄节
  g.beginPath();
  g.ellipse(-0.6, 0, 1.4, 1.2, 0, 0, Math.PI * 2);
  g.fillStyle = body;
  g.fill();
  g.stroke();

  // 胸节
  g.beginPath();
  g.ellipse(2.2, 0, 2.7, 2.3, 0, 0, Math.PI * 2);
  g.fillStyle = body;
  g.fill();
  g.stroke();

  // 头
  g.beginPath();
  g.ellipse(7.4, 0, 2.9, 2.7, 0, 0, Math.PI * 2);
  g.fillStyle = body;
  g.fill();
  g.stroke();

  // 兵蚁的大颚
  if (kind === "soldier") {
    g.fillStyle = light;
    g.strokeStyle = dark;
    g.lineWidth = 0.5;
    for (const side of [1, -1]) {
      g.beginPath();
      g.moveTo(9.6, 0.7 * side);
      g.quadraticCurveTo(11.6, 0.2 * side, 11.4, 2.0 * side);
      g.quadraticCurveTo(10.2, 1.2 * side, 9.6, 0.7 * side);
      g.closePath();
      g.fill();
      g.stroke();
    }
  }

  // 复眼
  g.fillStyle = "#1b1208";
  g.beginPath();
  g.arc(8.2, -1.0, 0.7, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(8.2, 1.0, 0.7, 0, Math.PI * 2);
  g.fill();

  // 触角
  g.strokeStyle = dark;
  g.lineWidth = 0.7;
  for (const side of [1, -1]) {
    g.beginPath();
    g.moveTo(8.7, 0.9 * side);
    g.quadraticCurveTo(11.2, 2.2 * side, 12.3, 3.8 * side);
    g.stroke();
  }

  return { image: canvas, width, height };
}
