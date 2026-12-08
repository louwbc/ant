/** 从 URL 参数解析起始关卡（1 基），非法值回退到第 1 关 */
export function parseStartLevel(raw: string | null): number {
  const value = Number(raw ?? "1");
  if (!Number.isFinite(value) || value < 1) {
    return 0;
  }
  return Math.floor(value) - 1;
}
