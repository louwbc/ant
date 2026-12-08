import { WORKER_COST, type World } from "../core/world";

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

  private spawnRect(): Rect {
    return { x: this.width - 214, y: this.height - 104, w: 190, h: 66 };
  }

  private restartRect(): Rect {
    const cardY = (this.height - 230) / 2 - 20;
    return { x: this.width / 2 - 90, y: cardY + 150, w: 180, h: 52 };
  }

  hitTest(x: number, y: number, world: World): "spawn" | "restart" | null {
    if (world.over) {
      const r = this.restartRect();
      return this.inside(x, y, r) ? "restart" : null;
    }
    const r = this.spawnRect();
    return this.inside(x, y, r) ? "spawn" : null;
  }

  private inside(x: number, y: number, r: Rect): boolean {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  draw(ctx: CanvasRenderingContext2D, world: World): void {
    this.drawTop(ctx, world);
    this.drawResources(ctx, world);
    this.drawSpawnButton(ctx, world);
    this.drawHint(ctx, world);
    if (world.over) {
      this.drawResult(ctx, world);
    }
  }

  private drawTop(ctx: CanvasRenderingContext2D, world: World): void {
    const cx = this.width / 2;
    const ratio = Math.min(1, world.collected / world.target);
    const barW = 380;
    const barH = 12;
    const barX = cx - barW / 2;
    const barY = 48;

    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(239,234,255,.9)";
    ctx.font = '600 15px "PingFang SC", sans-serif';
    ctx.fillText(`采集 ${world.collected} / ${world.target}`, cx, 34);

    ctx.fillStyle = "rgba(255,255,255,.12)";
    roundRect(ctx, barX, barY, barW, barH, 6);
    ctx.fill();

    if (ratio > 0) {
      ctx.fillStyle = "#7ef2cf";
      roundRect(ctx, barX, barY, barW * ratio, barH, 6);
      ctx.fill();
    }

    const remain = Math.max(0, world.timeLimit - world.time);
    const mm = String(Math.floor(remain / 60)).padStart(2, "0");
    const ss = String(Math.floor(remain % 60)).padStart(2, "0");
    ctx.textAlign = "right";
    ctx.fillStyle = remain < 15 ? "#ff9d7a" : "rgba(239,234,255,.9)";
    ctx.font = '600 22px "SF Mono", Menlo, monospace';
    ctx.fillText(`${mm}:${ss}`, this.width - 26, 42);
  }

  private drawResources(ctx: CanvasRenderingContext2D, world: World): void {
    const x = 20;
    const y = this.height - 104;
    const w = 230;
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
    ctx.fillText("食物", x + 132, y + 30);

    ctx.fillStyle = "rgba(200,190,230,.75)";
    ctx.fillText(`工蚁  ${world.workerCount}`, x + 24, y + 66);
  }

  private drawSpawnButton(ctx: CanvasRenderingContext2D, world: World): void {
    const r = this.spawnRect();
    const affordable = world.food >= WORKER_COST && !world.over;

    ctx.fillStyle = affordable
      ? "rgba(255,157,61,.95)"
      : "rgba(90,80,120,.5)";
    roundRect(ctx, r.x, r.y, r.w, r.h, 14);
    ctx.fill();

    ctx.textAlign = "center";
    ctx.fillStyle = affordable ? "#2b1602" : "rgba(239,234,255,.45)";
    ctx.font = '600 17px "PingFang SC", sans-serif';
    ctx.fillText("孵工蚁", r.x + r.w / 2, r.y + 28);
    ctx.font = '600 13px "SF Mono", Menlo, monospace';
    ctx.fillText(`${WORKER_COST} 食物`, r.x + r.w / 2, r.y + 50);
  }

  private drawHint(ctx: CanvasRenderingContext2D, world: World): void {
    if (world.over || world.strokes.length > 0) {
      return;
    }

    if (world.collected === 0) {
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(239,234,255,.85)";
      ctx.font = '600 20px "PingFang SC", sans-serif';
      ctx.fillText("画线到食物堆，工蚁会去采集", this.width / 2, this.height - 130);
      ctx.fillStyle = "rgba(239,234,255,.45)";
      ctx.font = '13px "PingFang SC", sans-serif';
      ctx.fillText("食物够了就点右下角孵更多工蚁", this.width / 2, this.height - 106);
      return;
    }

    const idle = world.ants.every((ant) => ant.nodeId === null);
    if (idle) {
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(255,208,138,.9)";
      ctx.font = '600 18px "PingFang SC", sans-serif';
      ctx.fillText("食物堆采空了，画线去下一处", this.width / 2, this.height - 128);
    }
  }

  private drawResult(ctx: CanvasRenderingContext2D, world: World): void {
    ctx.fillStyle = "rgba(4,3,10,.72)";
    ctx.fillRect(0, 0, this.width, this.height);

    const cardW = 380;
    const cardH = 230;
    const cardX = (this.width - cardW) / 2;
    const cardY = (this.height - cardH) / 2 - 20;

    ctx.fillStyle = "rgba(18,13,38,.96)";
    ctx.strokeStyle = "rgba(120,100,210,.4)";
    ctx.lineWidth = 1;
    roundRect(ctx, cardX, cardY, cardW, cardH, 20);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = world.over!.win ? "#ffd08a" : "#9fb2d0";
    ctx.font = '800 34px "PingFang SC", sans-serif';
    ctx.fillText(world.over!.win ? "采集完成" : "时间到", this.width / 2, cardY + 78);

    ctx.fillStyle = "rgba(200,190,230,.8)";
    ctx.font = '15px "PingFang SC", sans-serif';
    ctx.fillText(
      `采集 ${world.collected} / ${world.target}`,
      this.width / 2,
      cardY + 112,
    );

    const r = this.restartRect();
    ctx.fillStyle = "rgba(255,157,61,.95)";
    roundRect(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fill();
    ctx.fillStyle = "#2b1602";
    ctx.font = '600 16px "PingFang SC", sans-serif';
    ctx.fillText("再来一次", this.width / 2, r.y + 33);
  }
}
