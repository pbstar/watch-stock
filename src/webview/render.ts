// 按当前标签渲染面板：内容区交给列表或网格，展开行的详情块由列表负责落位
import type { ViewState } from "./viewState";
import { flowCells, quoteCells } from "./cells";
import { renderGlobal } from "./global";
import { renderList } from "./list";
import { renderMarket } from "./market";
import { renderSector, sectorNoteText } from "./sector";

// 面板固定的 DOM 节点，导入时一次取好（脚本在 body 末尾加载，此时节点已就绪）
export const bar = document.querySelector<HTMLElement>(".bar")!;
export const content = document.querySelector<HTMLElement>("#content")!;
export const time = document.querySelector<HTMLElement>("#time")!;
export const note = document.querySelector<HTMLElement>("#sector-note")!;

// 顶栏时间只取当前列表自己的刷新时刻，与状态栏及其他列表无关
function currentTime(state: ViewState): string {
  if (state.tab === "mine") return state.data.mine.time;
  if (state.tab === "market") return state.data.market.time;
  if (state.tab === "sector") return state.data.sector.time;
  if (state.tab === "global") return state.data.global.time;
  return state.data.rank[state.rankDir].time;
}

export function render(state: ViewState): void {
  document.querySelectorAll<HTMLElement>(".tab").forEach((el) => {
    el.classList.toggle("active", el.dataset.tab === state.tab);
  });
  document.querySelectorAll<HTMLElement>(".subtab").forEach((el) => {
    el.classList.toggle("active", el.dataset.dir === state.rankDir);
  });
  document.querySelectorAll<HTMLElement>(".sector-sort").forEach((el) => {
    el.classList.toggle("active", el.dataset.sort === state.sectorSort);
  });
  // 榜单切换与板块排序只在对应标签下露出
  document.body.classList.toggle("ranking", state.tab === "rank");
  document.body.classList.toggle("sector", state.tab === "sector");
  time.textContent = currentTime(state);
  if (state.tab === "sector") {
    const { items, cnSession, usSession } = state.data.sector;
    note.textContent = sectorNoteText(cnSession, usSession);
    renderSector(content, items, state.sectorSort);
    return;
  }
  if (state.tab === "rank") {
    renderRank(state);
    return;
  }
  if (state.tab === "market") {
    renderMarket(content, state.data.market, state.open);
    return;
  }
  if (state.tab === "global") {
    renderGlobal(content, state.data.global);
    return;
  }
  renderList(content, state.data.mine.items, state.open, quoteCells);
}

// 排行子榜两套列：涨跌榜是行情行，资金榜是资金行，行内都可展开
function renderRank(state: ViewState): void {
  if (state.rankDir === "up" || state.rankDir === "down") {
    renderList(
      content,
      state.data.rank[state.rankDir].items,
      state.open,
      quoteCells,
    );
  } else {
    renderList(
      content,
      state.data.rank[state.rankDir].items,
      state.open,
      flowCells,
    );
  }
}
