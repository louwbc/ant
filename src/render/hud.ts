import { type UnitKind, type World } from "../core/world";
import {
  isCompactHud,
  pauseButtonRect,
  pauseMenuLayout,
  resourcePanelRect,
  resultButtonRect,
  unitButtonLayout,
  type Rect,
} from "./hudLayout";

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

export class Hud {
  constructor(
    private readonly width: number,
    private readonly height: number,
  ) {}

  private get compact(): boolean {
    return isCompactHud(this.width);
  }

  hitTest(
    x: number,
    y: number,
    world: World,
    hasNext: boolean,
    paused = false,
  ): UnitKind | "restart" | "next" | "pause" | "resume" | "mute" | null {
    if (paused) {
      const menu = pauseMenuLayout(this.width, this.height);
      if (this.inside(x, y, menu.resume)) {
        return "resume";
      }
      if (this.inside(x, y, menu.restart)) {
        return "restart";
      }
      if (this.inside(x, y, menu.mute)) {
        return "mute";
      }
      return null;
    }
    if (world.over) {
      if (this.inside(x, y, resultButtonRect(this.width, this.height))) {
        return hasNext && world.over.win ? "next" : "restart";
      }
      return null;
    }
    if (this.inside(x, y, pauseButtonRect(this.width, this.height))) {
      return "pause";
    }
    for (const def of unitButtonLayout(this.width, this.height, world.enemyNest !== null)) {
      if (this.inside(x, y, def.rect)) {
        return def.kind;
      }
    }
    return null;
  }

  private inside(x: number, y: number, r: Rect): boolean {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  draw(
    ctx: CanvasRenderingContext2D,
    world: World,
    hasNext: boolean,
    revealResult: boolean,
    paused = false,
    muted = false,
  ): void {
    this.drawTop(ctx, world);
    this.drawWaveWarning(ctx, world);
    this.drawResources(ctx, world);
    for (const def of unitButtonLayout(this.width, this.height, world.enemyNest !== null)) {
      const affordable = world.food >= def.cost && !world.over;
      this.drawButton(ctx, def.rect, def.label, def.cost, affordable);
    }
    if (!paused) {
      this.drawHint(ctx, world);
      if (!world.over) {
        this.drawPauseButton(ctx);
      }
    } else {
      this.drawPauseMenu(ctx, muted);
    }
    if (world.over && revealResult) {
      this.drawResult(ctx, world, hasNext);
    }
  }

  private drawWaveWarning(ctx: CanvasRenderingContext2D, world: World): void {
    const warning = world.incomingWave;
    if (!warning) {
      return;
    }
    const text = `敌军来袭 · ${warning.count}`;
    ctx.textAlign = "center";
    ctx.font = '600 14px "PingFang SC", sans-serif';
    const w = 132;
    const x = this.width / 2 - w / 2;
    const y = 88;
    ctx.fillStyle = "rgba(160,40,40,.9)";
    roundRect(ctx, x, y, w, 28, 14);
    ctx.fill();
    ctx.fillStyle = "#ffe0c2";
    ctx.fillText(text, this.width / 2, y + 19);
  }

  private drawPauseButton(ctx: CanvasRenderingContext2D): void {
    const r = pauseButtonRect(this.width, this.height);
    ctx.fillStyle = "rgba(18,13,38,.8)";
    ctx.strokeStyle = "rgba(120,100,210,.45)";
    ctx.lineWidth = 1;
    roundRect(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(239,234,255,.85)";
    const barW = 4;
    const barH = 16;
    const cy = r.y + r.h / 2;
    ctx.fillRect(r.x + r.w / 2 - 8, cy - barH / 2, barW, barH);
    ctx.fillRect(r.x + r.w / 2 + 4, cy - barH / 2, barW, barH);
  }

  private drawPauseMenu(ctx: CanvasRenderingContext2D, muted: boolean): void {
    ctx.fillStyle = "rgba(4,3,10,.72)";
    ctx.fillRect(0, 0, this.width, this.height);

    const menu = pauseMenuLayout(this.width, this.height);
    const card = menu.card;
    ctx.fillStyle = "rgba(18,13,38,.96)";
    ctx.strokeStyle = "rgba(120,100,210,.4)";
    ctx.lineWidth = 1;
    roundRect(ctx, card.x, card.y, card.w, card.h, 20);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd08a";
    ctx.font = '800 30px "PingFang SC", sans-serif';
    ctx.fillText("暂停", this.width / 2, card.y + 52);
    ctx.fillStyle = "rgba(200,190,230,.6)";
    ctx.font = '13px "PingFang SC", sans-serif';
    ctx.fillText("蚂蚁们会等你回来", this.width / 2, card.y + 76);

    this.drawMenuButton(ctx, menu.resume, "继续");
    this.drawMenuButton(ctx, menu.restart, "重开本关");
    this.drawMenuButton(ctx, menu.mute, muted ? "音效：关" : "音效：开");
  }

  private drawMenuButton(
    ctx: CanvasRenderingContext2D,
    r: Rect,
    label: string,
  ): void {
    ctx.fillStyle = "rgba(255,157,61,.95)";
    roundRect(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fill();
    ctx.fillStyle = "#2b1602";
    ctx.font = '600 17px "PingFang SC", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(label, r.x + r.w / 2, r.y + 30);
  }

  private drawTop(ctx: CanvasRenderingContext2D, world: World): void {
    const remain = Math.max(0, world.timeLimit - world.time);
    const mm = String(Math.floor(remain / 60)).padStart(2, "0");
    const ss = String(Math.floor(remain % 60)).padStart(2, "0");

    ctx.textAlign = "center";
    ctx.fillStyle = remain < 20 ? "#ff9d7a" : "rgba(239,234,255,.92)";
    ctx.font = this.compact
      ? '600 22px "SF Mono", Menlo, monospace'
      : '600 24px "SF Mono", Menlo, monospace';
    ctx.fillText(`${mm}:${ss}`, this.width / 2, 38);

    if (world.enemyNest) {
      const barW = Math.min(300, (this.width - 140) / 2);
      this.drawHpBar(
        ctx,
        24,
        28,
        barW,
        world.playerNest.hp / world.playerNest.maxHp,
        "#ff9d3d",
        "我方蚁巢",
        "left",
      );
      this.drawHpBar(
        ctx,
        this.width - 24 - barW,
        28,
        barW,
        world.enemyNest.hp / world.enemyNest.maxHp,
        "#4fa8ff",
        "敌方蚁巢",
        "right",
      );
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(239,234,255,.6)";
      ctx.font = '13px "PingFang SC", sans-serif';
      ctx.fillText("摧毁敌方蚁巢", this.width / 2, 72);
      return;
    }

    const ratio = Math.min(1, world.collected / world.target);
    const barW = 380;
    const barX = this.width / 2 - barW / 2;
    ctx.fillStyle = "rgba(239,234,255,.9)";
    ctx.font = '600 15px "PingFang SC", sans-serif';
    ctx.fillText(`采集 ${world.collected} / ${world.target}`, this.width / 2, 72);
    ctx.fillStyle = "rgba(255,255,255,.12)";
    roundRect(ctx, barX, 86, barW, 12, 6);
    ctx.fill();
    if (ratio > 0) {
      ctx.fillStyle = "#7ef2cf";
      roundRect(ctx, barX, 86, barW * ratio, 12, 6);
      ctx.fill();
    }
  }

  private drawHpBar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    ratio: number,
    color: string,
    label: string,
    align: "left" | "right",
  ): void {
    ctx.fillStyle = "rgba(255,255,255,.1)";
    roundRect(ctx, x, y, w, 14, 7);
    ctx.fill();
    const fill = Math.max(0, Math.min(1, ratio));
    if (fill > 0) {
      ctx.fillStyle = color;
      roundRect(ctx, x, y, w * fill, 14, 7);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(239,234,255,.65)";
    ctx.font = '12px "PingFang SC", sans-serif';
    ctx.textAlign = align;
    ctx.fillText(label, align === "left" ? x : x + w, y + 30);
  }

  private drawResources(ctx: CanvasRenderingContext2D, world: World): void {
    const compact = this.compact;
    const { x, y, w, h } = resourcePanelRect(this.width, this.height);

    ctx.fillStyle = "rgba(18,13,38,.82)";
    ctx.strokeStyle = "rgba(120,100,210,.35)";
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#ffd48a";
    ctx.font = compact
      ? '700 22px "SF Mono", Menlo, monospace'
      : '700 26px "SF Mono", Menlo, monospace';
    ctx.fillText(`${Math.floor(world.food)}`, x + 56, y + 32);

    ctx.fillStyle = "rgba(255,212,138,.85)";
    ctx.beginPath();
    ctx.arc(x + 30, y + 25, compact ? 8 : 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(200,190,230,.75)";
    ctx.font = compact
      ? '12px "PingFang SC", sans-serif'
      : '13px "PingFang SC", sans-serif';
    ctx.fillText("食物", x + (compact ? 112 : 140), y + 26);

    ctx.font = compact
      ? '11px "PingFang SC", sans-serif'
      : '13px "PingFang SC", sans-serif';
    ctx.fillText(
      `工${world.workerCount}  兵${world.countKind("player", "soldier")}  酸${world.countKind("player", "spitter")}  甲${world.countKind("player", "tank")}`,
      x + 20,
      y + (compact ? 56 : 66),
    );
  }

  private drawButton(
    ctx: CanvasRenderingContext2D,
    r: Rect,
    label: string,
    cost: number,
    affordable: boolean,
  ): void {
    ctx.fillStyle = affordable
      ? "rgba(255,157,61,.95)"
      : "rgba(90,80,120,.5)";
    roundRect(ctx, r.x, r.y, r.w, r.h, 14);
    ctx.fill();

    ctx.textAlign = "center";
    ctx.fillStyle = affordable ? "#2b1602" : "rgba(239,234,255,.45)";
    ctx.font = this.compact
      ? '600 15px "PingFang SC", sans-serif'
      : '600 17px "PingFang SC", sans-serif';
    ctx.fillText(
      label,
      r.x + r.w / 2,
      r.y + (this.compact ? 23 : 28),
    );
    ctx.font = this.compact
      ? '600 11px "SF Mono", Menlo, monospace'
      : '600 13px "SF Mono", Menlo, monospace';
    ctx.fillText(
      `${cost} 食物`,
      r.x + r.w / 2,
      r.y + (this.compact ? 41 : 50),
    );
  }

  private drawHint(ctx: CanvasRenderingContext2D, world: World): void {
    if (world.over || world.strokes.length > 0) {
      return;
    }

    if (world.collected === 0 && !world.enemyNest) {
      this.hintText(ctx, "画线到食物堆，工蚁会去采集", "食物够了就点右下角孵更多工蚁");
      return;
    }

    if (world.enemyNest && world.countKind("player", "soldier") < 6) {
      this.hintText(ctx, "先补工蚁攒食物，再孵兵蚁", "攒够兵后画一条到敌方蚁巢的线");
      return;
    }

    if (world.enemyNest && world.enemyNest.hp > 0) {
      this.hintText(ctx, "画一条到敌方蚁巢的线，士兵才会出击", "金线进攻 · 蓝线召回 · 只打挡路敌人");
      return;
    }

    const idle = world.ants.every((ant) => ant.nodeId === null);
    if (idle && world.collected > 0) {
      this.hintText(ctx, "食物堆采空了，画线去下一处", "");
    }
  }

  private hintText(
    ctx: CanvasRenderingContext2D,
    title: string,
    sub: string,
  ): void {
    const titleY = this.compact ? this.height - 180 : this.height - 132;
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(239,234,255,.85)";
    ctx.font = '600 19px "PingFang SC", sans-serif';
    ctx.fillText(title, this.width / 2, titleY);
    if (sub) {
      ctx.fillStyle = "rgba(239,234,255,.45)";
      ctx.font = '13px "PingFang SC", sans-serif';
      ctx.fillText(sub, this.width / 2, titleY + 24);
    }
  }

  private drawResult(
    ctx: CanvasRenderingContext2D,
    world: World,
    hasNext: boolean,
  ): void {
    ctx.fillStyle = "rgba(4,3,10,.72)";
    ctx.fillRect(0, 0, this.width, this.height);

    const cardW = 380;
    const cardH = 240;
    const cardX = (this.width - cardW) / 2;
    const cardY = (this.height - cardH) / 2 - 20;

    ctx.fillStyle = "rgba(18,13,38,.96)";
    ctx.strokeStyle = "rgba(120,100,210,.4)";
    ctx.lineWidth = 1;
    roundRect(ctx, cardX, cardY, cardW, cardH, 20);
    ctx.fill();
    ctx.stroke();

    const over = world.over!;
    const title = over.win
      ? world.enemyNest
        ? "拆巢成功"
        : "采集完成"
      : over.reason === "nest"
        ? "蚁巢被毁"
        : "时间到";

    ctx.textAlign = "center";
    ctx.fillStyle = over.win ? "#ffd08a" : "#9fb2d0";
    ctx.font = '800 32px "PingFang SC", sans-serif';
    ctx.fillText(title, this.width / 2, cardY + 76);

    ctx.fillStyle = "rgba(200,190,230,.8)";
    ctx.font = '14px "PingFang SC", sans-serif';
    if (world.enemyNest) {
      ctx.fillText(
        `敌方巢血 ${Math.max(0, Math.round(world.enemyNest.hp))}`,
        this.width / 2,
        cardY + 108,
      );
    } else {
      ctx.fillText(
        `采集 ${world.collected} / ${world.target}`,
        this.width / 2,
        cardY + 108,
      );
    }

    const r = resultButtonRect(this.width, this.height);
    ctx.fillStyle = "rgba(255,157,61,.95)";
    roundRect(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fill();
    ctx.fillStyle = "#2b1602";
    ctx.font = '600 16px "PingFang SC", sans-serif';
    ctx.fillText(over.win && hasNext ? "下一关" : "再来一次", this.width / 2, r.y + 33);
  }
}
