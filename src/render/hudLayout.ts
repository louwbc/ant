import {
  SOLDIER_COST,
  SPITTER_COST,
  TANK_COST,
  WORKER_COST,
  type UnitKind,
} from "../core/world";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface UnitButtonDef {
  kind: UnitKind;
  label: string;
  cost: number;
  rect: Rect;
}

const ALL_UNITS: Array<{ kind: UnitKind; label: string; cost: number }> = [
  { kind: "worker", label: "孵工蚁", cost: WORKER_COST },
  { kind: "soldier", label: "孵兵蚁", cost: SOLDIER_COST },
  { kind: "spitter", label: "孵喷酸蚁", cost: SPITTER_COST },
  { kind: "tank", label: "孵甲壳蚁", cost: TANK_COST },
];

export function isCompactHud(width: number): boolean {
  return width < 1000;
}

export function unitButtonLayout(
  width: number,
  height: number,
  hasEnemy: boolean,
): UnitButtonDef[] {
  const defs = hasEnemy ? ALL_UNITS : ALL_UNITS.slice(0, 1);

  if (isCompactHud(width)) {
    const gap = 8;
    const w = defs.length === 1 ? 150 : 118;
    const h = 54;
    const rows = Math.ceil(defs.length / 2);
    const totalW = defs.length === 1 ? w : 2 * w + gap;
    const totalH = rows * h + (rows - 1) * gap;
    const startX = width - totalW - 16;
    const startY = height - totalH - 16;
    return defs.map((d, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      return {
        ...d,
        rect: {
          x: startX + col * (w + gap),
          y: startY + row * (h + gap),
          w,
          h,
        },
      };
    });
  }

  const gap = 8;
  const w = 132;
  const total = defs.length * w + (defs.length - 1) * gap;
  let x = width - total - 24;
  const y = height - 104;
  return defs.map((d) => {
    const rect = { x, y, w, h: 66 };
    x += w + gap;
    return { ...d, rect };
  });
}

export function resourcePanelRect(width: number, height: number): Rect {
  if (isCompactHud(width)) {
    const w = Math.max(160, Math.min(220, width - 280));
    return { x: 16, y: height - 72 - 16, w, h: 72 };
  }
  return { x: 20, y: height - 100, w: 300, h: 84 };
}

export function resultButtonRect(width: number, height: number): Rect {
  const cardY = (height - 240) / 2 - 20;
  return { x: width / 2 - 90, y: cardY + 158, w: 180, h: 52 };
}

export function pauseButtonRect(width: number, _height: number): Rect {
  return { x: width - 56, y: 70, w: 40, h: 40 };
}

export interface PauseMenuLayout {
  card: Rect;
  resume: Rect;
  restart: Rect;
  mute: Rect;
}

export function pauseMenuLayout(width: number, height: number): PauseMenuLayout {
  const w = Math.min(320, width - 40);
  const h = 280;
  const x = (width - w) / 2;
  const y = (height - h) / 2;
  return {
    card: { x, y, w, h },
    resume: { x: x + 40, y: y + 90, w: w - 80, h: 48 },
    restart: { x: x + 40, y: y + 150, w: w - 80, h: 48 },
    mute: { x: x + 40, y: y + 210, w: w - 80, h: 48 },
  };
}
