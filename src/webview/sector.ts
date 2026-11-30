// 板块对照表：固定顺序平铺，逐行对比 A 股与美股涨跌幅
import type { SectorItem } from "../shared/protocol";
import { dirClass, esc, signed } from "../shared/format";

// 涨跌幅单元格：缺数据的一侧显示占位符，保留主题行便于对照
function pct(value: string): string {
  return value
    ? `<span class="num ${dirClass(value)}">${esc(signed(value, "%"))}</span>`
    : '<span class="num dim">-</span>';
}

export function renderSector(el: HTMLElement, items: SectorItem[]): void {
  if (!items.length) {
    el.innerHTML = '<div class="empty">暂无数据</div>';
    return;
  }
  const rows = items
    .map(
      (item) =>
        `<div class="sector-row"><span class="name">${esc(item.name)}</span>${pct(item.cn)}${pct(item.us)}</div>`,
    )
    .join("");
  el.innerHTML =
    '<div class="sector-head"><span>板块</span><span class="num">A股</span><span class="num">美股</span></div>' +
    rows;
}
