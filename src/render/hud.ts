import { SOLDIER_COST, WORKER_COST, type World } from "../core/world";

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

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

  private workerRect(): Rect {
    if (this.hasEnemy) {
      return { x: this.width - 2 * 166 - 24, y: this.height - 104, w: 156, h: 66 };
    }
    return { x: this.width - 214, y: this.height - 104, w: 190, h: 66 };
  }

  private soldierRect(): Rect {
    return { x: this.width - 166 - 24, y: this.height - 104, w: 156, h: 66 };
  }

  private resultRect(): Rect {
    const cardY = (this.height - 240) / 2 - 20;
    return { x: this.width / 2 - 90, y: cardY + 158, w: 180, h: 52 };
  }

  private get hasEnemy(): boolean {
    return this.worldRef?.enemyNest != null;
  }

  private worldRef: World | null = null;

  hitTest(
    x: number,
    y: number,
    world: World,
    hasNext: boolean,
  ): "worker" | "soldier" | "restart" | "next" | null {
    this.worldRef = world;
    if (world.over) {
      if (this.inside(x, y, this.resultRect())) {
        return hasNext && world.over.win ? "next" : "restart";
      }
      return null;
    }
    if (this.inside(x, y, this.workerRect())) {
      return "worker";
    }
    if (world.enemyNest && this.inside(x, y, this.soldierRect())) {
      return "soldier";
    }
    return null;
  }

  private inside(x: number, y: number, r: Rect): boolean {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  draw(ctx: CanvasRenderingContext2D, world: World, hasNext: boolean): void {
    this.worldRef = world;
    this.drawTop(ctx, world);
    this.drawResources(ctx, world);
    this.drawWorkerButton(ctx, world);
    if (world.enemyNest) {
      this.drawSoldierButton(ctx, world);
    }
    this.drawHint(ctx, world);
    if (world.over) {
      this.drawResult(ctx, world, hasNext);
    }
  }

  private drawTop(ctx: CanvasRenderingContext2D, world: World): void {
    const remain = Math.max(0, world.timeLimit - world.time);
    const mm = String(Math.floor(remain / 60)).padStart(2, "0");
    const ss = String(Math.floor(remain % 60)).padStart(2, "0");

    ctx.textAlign = "center";
    ctx.fillStyle = remain < 20 ? "#ff9d7a" : "rgba(239,234,255,.92)";
    ctx.font = '600 24px "SF Mono", Menlo, monospace';
    ctx.fillText(`${mm}:${ss}`, this.width / 2, 38);

    if (world.enemyNest) {
      this.drawHpBar(
        ctx,
        24,
        28,
        300,
        world.playerNest.hp / world.playerNest.maxHp,
        "#ff9d3d",
        "我方蚁巢",
        "left",
      );
      this.drawHpBar(
        ctx,
        this.width - 324,
        28,
        300,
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
    const x = 20;
    const y = this.height - 104;
    const w = 250;
    const h = 84;

    ctx.fillStyle = "rgba(18,13,38,.82)";
    ctx.strokeStyle = "rgba(120,100,210,.35)";
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#ffd48a";
    ctx.font = '700 26px "SF Mono", Menlo, monospace';
    ctx.fillText(`${Math.floor(world.food)}`, x + 62, y + 38);

    ctx.fillStyle = "rgba(255,212,138,.85)";
    ctx.beginPath();
    ctx.arc(x + 34, y + 30, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(200,190,230,.75)";
    ctx.font = '13px "PingFang SC", sans-serif';
    ctx.fillText("食物", x + 140, y + 30);

    ctx.fillStyle = "rgba(200,190,230,.75)";
    ctx.font = '13px "PingFang SC", sans-serif';
    const soldiers = world.countKind("player", "soldier");
    ctx.fillText(
      `工蚁 ${world.workerCount}  兵蚁 ${soldiers}`,
      x + 24,
      y + 66,
    );
  }

  private drawWorkerButton(ctx: CanvasRenderingContext2D, world: World): void {
    const r = this.workerRect();
    const affordable = world.food >= WORKER_COST && !world.over;
    this.drawButton(ctx, r, "孵工蚁", WORKER_COST, affordable);
  }

  private drawSoldierButton(ctx: CanvasRenderingContext2D, world: World): void {
    const r = this.soldierRect();
    const affordable = world.food >= SOLDIER_COST && !world.over;
    this.drawButton(ctx, r, "孵兵蚁", SOLDIER_COST, affordable);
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
    ctx.font = '600 17px "PingFang SC", sans-serif';
    ctx.fillText(label, r.x + r.w / 2, r.y + 28);
    ctx.font = '600 13px "SF Mono", Menlo, monospace';
    ctx.fillText(`${cost} 食物`, r.x + r.w / 2, r.y + 50);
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
      this.hintText(ctx, "画一条到敌方蚁巢的线，士兵才会出击", "沿线推进的士兵会从侧后攻击敌人");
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
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(239,234,255,.85)";
    ctx.font = '600 19px "PingFang SC", sans-serif';
    ctx.fillText(title, this.width / 2, this.height - 132);
    if (sub) {
      ctx.fillStyle = "rgba(239,234,255,.45)";
      ctx.font = '13px "PingFang SC", sans-serif';
      ctx.fillText(sub, this.width / 2, this.height - 108);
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

    const r = this.resultRect();
    ctx.fillStyle = "rgba(255,157,61,.95)";
    roundRect(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fill();
    ctx.fillStyle = "#2b1602";
    ctx.font = '600 16px "PingFang SC", sans-serif';
    ctx.fillText(over.win && hasNext ? "下一关" : "再来一次", this.width / 2, r.y + 33);
  }
}
