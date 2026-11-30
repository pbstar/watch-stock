// 板块对照：自适应多列平铺，每格为 主题 + A 股 / 美股涨跌幅
import type { SectorItem, UsSession } from "../shared/protocol";
import { dirClass, esc, signed } from "../shared/format";

// 表头按时段标注美股状态，收盘时段展示最近一次常规收盘数据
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

export function renderSector(
  el: HTMLElement,
  items: SectorItem[],
  usSession: UsSession,
): void {
  if (!items.length) {
    el.innerHTML = '<div class="empty">暂无数据</div>';
    return;
  }
  const cells = items
    .map(
      (item) =>
        `<div class="sector-cell"><span class="name">${esc(item.name)}</span>${pct(item.cn, "cn")}${pct(item.us, "us")}</div>`,
    )
    .join("");
  el.innerHTML =
    `<div class="sector-note">美股 · ${US_SESSION_LABEL[usSession]} · 6股市值加权</div>` +
    `<div class="sector-grid">${cells}</div>`;
}
