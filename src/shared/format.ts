// 扩展端与 webview 共用的格式化工具，环境无关（不依赖 vscode / DOM / node 类型）

// ── 量级分档 ──

export function formatMoney(value: number | null | undefined, suffix = ""): string {
  if (value == null || !Number.isFinite(value) || value === 0) return "-";
  const amount = Math.abs(value);
  if (amount >= 1e12) return (value / 1e12).toFixed(2) + "万亿";
  if (amount >= 1e8) return (value / 1e8).toFixed(1) + "亿";
  if (amount >= 1e4) return (value / 1e4).toFixed(0) + "万";
  return value.toFixed(0) + suffix;
}

// 金额（封单等），最低档带"元"后缀
export const formatAmount = (v: number | null | undefined): string =>
  formatMoney(v, "元");

// 成交量（手）比金额多保留一位小数，让分时图上的分钟波动可辨。
export function formatVolume(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value) || value === 0) return "-";
  if (Math.abs(value) >= 1e8) return (value / 1e8).toFixed(2) + "亿";
  if (Math.abs(value) >= 1e4) return (value / 1e4).toFixed(1) + "万";
  return value.toFixed(0);
}

// ── 数值与文本 ──

// 固定小数位显示，空值与非法值一律显示 "-"
export function fmtNum(n: number | string | null | undefined, d = 2): string {
  const v = Number(n);
  return n == null || n === "" || isNaN(v) ? "-" : v.toFixed(d);
}

// 价格小数位：ETF/基金 3 位，其余 2 位
export const decOf = (isETF: boolean): number => (isETF ? 3 : 2);

// 涨跌方向样式类
export function dirClass(changePercent: string | number): string {
  const v = Number(changePercent);
  return v > 0 ? "up" : v < 0 ? "dn" : "";
}

// 正数补正号，负数自带减号
export function signed(value: string | number, suffix = ""): string {
  return (Number(value) > 0 ? "+" : "") + value + suffix;
}

// HTML 转义：行内容来自接口，拼进 innerHTML 前必须过一遍
export function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
