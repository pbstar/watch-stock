// 板块对照：定宽多列平铺，每格为 主题 + A 股 / 美股涨跌幅
import type { CnSession, SectorItem, UsSession } from "../shared/protocol";
import { dirClass, esc, signed } from "../shared/format";

// 表头按时段标注 A 股 / 美股状态；美股收盘时段展示最近一次常规收盘数据
const CN_SESSION_LABEL: Record<CnSession, string> = {
  open: "盘中",
  closed: "收盘",
};

const US_SESSION_LABEL: Record<UsSession, string> = {
  pre: "盘前",
  open: "盘中",
  post: "盘后",
  closed: "收盘",
};

// 涨跌幅单元格：前缀标注市场，缺数据一侧显示占位符
function pct(value: string, market: "cn" | "us"): string {
  return value
    ? `<span class="num ${market} ${dirClass(value)}">${esc(signed(value, "%"))}</span>`
    : `<span class="num ${market} dim">-</span>`;
}

// 按 A 股涨跌幅降序排列，缺数据的主题排到最后
function byCnChange(a: SectorItem, b: SectorItem): number {
  if (!a.cn) return 1;
  if (!b.cn) return -1;
  return Number(b.cn) - Number(a.cn);
}

export function renderSector(
  el: HTMLElement,
  items: SectorItem[],
  cnSession: CnSession,
  usSession: UsSession,
): void {
  if (!items.length) {
    el.innerHTML = '<div class="empty">暂无数据</div>';
    return;
  }
  const cells = [...items]
    .sort(byCnChange)
    .map(
      (item) =>
        `<div class="sector-cell"><span class="name">${esc(item.name)}</span>${pct(item.cn, "cn")}${pct(item.us, "us")}</div>`,
    )
    .join("");
  el.innerHTML =
    `<div class="sector-note">A股 · ${CN_SESSION_LABEL[cnSession]}　美股 · ${US_SESSION_LABEL[usSession]}</div>` +
    `<div class="sector-grid">${cells}</div>`;
}
