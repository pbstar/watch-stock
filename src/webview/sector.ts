// 板块对照：定宽多列平铺，每格为 主题 + A 股 / 美股涨跌幅
import type { CnSession, SectorItem, UsSession } from "../shared/protocol";
import { dirClass, esc, signed } from "../shared/format";
import { EMPTY_HTML, numCell } from "./cells";
import type { SectorSort } from "./viewState";

// 交易时段文案：A 股只有盘中 / 收盘，美股另有盘前 / 盘后 / 夜盘；美股休市时段展示最近一次常规收盘数据
const SESSION_LABEL: Record<CnSession | UsSession, string> = {
  open: "盘中",
  closed: "收盘",
  pre: "盘前",
  post: "盘后",
  overnight: "夜盘",
};

// 涨跌幅单元格：缺数据一侧显示占位符，市场标签由 CSS ::before 标注
function pct(value: string, market: "cn" | "us"): string {
  return numCell(
    value ? signed(value, "%") : "-",
    value ? `${market} ${dirClass(value)}` : `${market} dim`,
  );
}

// 按指定涨跌幅降序，缺数据的主题排到最后
function byChange(
  pick: (item: SectorItem) => string,
): (a: SectorItem, b: SectorItem) => number {
  return (a, b) => {
    const av = pick(a);
    const bv = pick(b);
    if (!av) return 1;
    if (!bv) return -1;
    return Number(bv) - Number(av);
  };
}

const SORTERS = {
  cn: byChange((item) => item.cn),
  us: byChange((item) => item.us),
};

// 表头时段文案：A 股只有盘中 / 收盘，美股另有盘前 / 盘后 / 夜盘
export function sectorNoteText(
  cnSession: CnSession,
  usSession: UsSession,
): string {
  return `A股 · ${SESSION_LABEL[cnSession]}　美股 · ${SESSION_LABEL[usSession]}`;
}

export function renderSector(
  el: HTMLElement,
  items: SectorItem[],
  sort: SectorSort,
): void {
  if (!items.length) {
    el.innerHTML = EMPTY_HTML;
    return;
  }
  const ordered = sort === "custom" ? items : [...items].sort(SORTERS[sort]);
  const cells = ordered
    .map(
      (item) =>
        `<div class="sector-cell"><span class="name">${esc(item.name)}</span>${pct(item.cn, "cn")}${pct(item.us, "us")}</div>`,
    )
    .join("");
  el.innerHTML = `<div class="sector-grid">${cells}</div>`;
}
