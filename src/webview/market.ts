// 大盘与全球行情共用紧凑分组布局。
import type { MarketBreadth, RowItem } from "../shared/protocol";
import { dirClass, esc, signed } from "../shared/format";
import { EMPTY_HTML, numCell } from "./cells";
import type { OpenRow } from "./list";
import type { MarketData } from "./viewState";

// 分档方向的着色类：平盘用弱化色，与涨跌区分开
const DIR_CLASS = { up: "up", dn: "dn", flat: "dim" } as const;

function itemHtml(item: RowItem, openCode: string | null): string {
  const cls = dirClass(item.changePercent);
  const marker = item.code === openCode ? "▾" : "▸";
  return `<div class="market-item" data-code="${esc(item.code)}">
    <span class="dim">${marker}</span>
    <span class="name">${esc(item.name)}</span>
    ${numCell(item.current, cls)}
    ${numCell(signed(item.changePercent, "%"), cls)}
  </div>`;
}

function statRow(label: string, value: string, cls = ""): string {
  return `<div class="market-stat"><span>${esc(label)}</span>${numCell(value, cls)}</div>`;
}

function breadthHtml({ buckets, mean, median, total }: MarketBreadth): string {
  if (!total || !buckets.length) return "";
  const counts = { up: 0, flat: 0, dn: 0 };
  for (const bucket of buckets) counts[bucket.dir] += bucket.count;
  return `<div class="global-group">
    <div class="global-title">个股概况</div>
    ${statRow("上涨家数", String(counts.up), "up")}
    ${statRow("平盘家数", String(counts.flat))}
    ${statRow("下跌家数", String(counts.dn), "dn")}
    ${statRow("上涨占比", (counts.up / total * 100).toFixed(1) + "%")}
    ${statRow("平均涨幅", mean, dirClass(parseFloat(mean)))}
    ${statRow("中位涨幅", median, dirClass(parseFloat(median)))}
  </div>
  <div class="global-group">
    <div class="global-title">涨跌分布（只）</div>
    ${buckets.map((b) => statRow(b.label, String(b.count), DIR_CLASS[b.dir])).join("")}
  </div>`;
}

export function renderMarket(
  el: HTMLElement,
  data: MarketData,
  open: OpenRow | null,
): void {
  const openCode = open?.code ?? null;
  const indices = data.items
    .map((item) => itemHtml(item, openCode))
    .join("");
  const breadth = breadthHtml(data.breadth);
  el.innerHTML = indices || breadth
    ? `<div class="global-grid">
        <div class="global-group">
          <div class="global-title">主要指数</div>
          ${indices || EMPTY_HTML}
        </div>
        ${breadth}
      </div>`
    : EMPTY_HTML;
  const anchor = data.items.some((item) => item.code === openCode)
    ? el.querySelector<HTMLElement>(".global-grid")
    : null;
  open?.block.attachAfter(anchor);
}
