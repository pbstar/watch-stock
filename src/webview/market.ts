// 大盘：五个指数单行 + 手风琴详情 + 涨跌分布
import type { MarketBreadth, RowItem } from "../shared/protocol";
import { dirClass, esc, signed } from "../shared/format";
import type { OpenRow } from "./list";
import type { MarketData } from "./viewState";

// 分档方向的着色类：平盘用弱化色，与涨跌区分开
const DIR_CLASS = { up: "up", dn: "dn", flat: "dim" } as const;

function itemHtml(item: RowItem, openCode: string | null): string {
  const cls = dirClass(item.changePercent);
  const marker = item.code === openCode ? "▾" : "▸";
  return `<div class="market-item" data-code="${esc(item.code)}">
    <span class="name">${esc(item.name)}</span>
    <span class="num ${cls}">${esc(item.current)}</span>
    <span class="num ${cls}">${esc(signed(item.changePercent, "%"))}</span>
    <span class="marker">${marker}</span>
  </div>`;
}

// 标题行带中位涨幅，七个分档在下一行紧凑排列，不画长条
function breadthHtml(breadth: MarketBreadth): string {
  if (!breadth.buckets.length) return "";
  const medianCls = dirClass(parseFloat(breadth.median));
  const cells = breadth.buckets
    .map(
      (b) =>
        `<span class="breadth-item"><span class="dim">${esc(b.label)}</span><b class="${DIR_CLASS[b.dir]}">${b.count}</b></span>`,
    )
    .join("");
  return `<div class="breadth">
    <div class="breadth-head"><span>涨跌分布</span><span>中位涨幅 <b class="${medianCls}">${esc(breadth.median)}</b></span></div>
    <div class="breadth-items">${cells}</div>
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
  el.innerHTML = `<div class="market-indices">${indices}</div>
    ${breadthHtml(data.breadth)}`;
  // 详情区固定落位在五个指数整行之后；对应指数已不在列表时收起
  const anchor = data.items.some((item) => item.code === openCode)
    ? el.querySelector<HTMLElement>(".market-indices")
    : null;
  open?.block.attachAfter(anchor);
}
