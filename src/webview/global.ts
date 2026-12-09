// 全球：股指与商品分两列展示，每项只有名称、现价、涨跌幅，商品带昨日涨跌
import type { GlobalRowItem } from "../shared/protocol";
import { dirClass, esc, signed } from "../shared/format";
import { EMPTY_HTML } from "./cells";
import type { GlobalData } from "./viewState";

function rowHtml(item: GlobalRowItem, showPrev: boolean): string {
  const cls = dirClass(item.changePercent);
  const pct = item.changePercent ? signed(item.changePercent, "%") : "-";
  // 股指没有「昨」数据，不保留空列，避免行尾拖出一段空白
  const prev = showPrev
    ? `\n    <span class="dim prev">${esc(item.prev)}</span>`
    : "";
  return `<div class="global-row${showPrev ? " commodity" : ""}">
    <span class="name">${esc(item.name)}</span>
    <span class="num ${cls}">${esc(item.current)}</span>
    <span class="num ${cls}">${esc(pct)}</span>${prev}
  </div>`;
}

function groupHtml(
  title: string,
  items: GlobalRowItem[],
  showPrev: boolean,
): string {
  return `<div class="global-group">
    <div class="global-title">${title}</div>
    ${items.map((item) => rowHtml(item, showPrev)).join("")}
  </div>`;
}

export function renderGlobal(el: HTMLElement, data: GlobalData): void {
  if (!data.indices.length && !data.commodities.length) {
    el.innerHTML = EMPTY_HTML;
    return;
  }
  el.innerHTML = `<div class="global-grid">
    ${groupHtml("全球股指", data.indices, false)}
    ${groupHtml("商品", data.commodities, true)}
  </div>`;
}
