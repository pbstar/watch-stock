// webview 入口：tab 切换、消息分发与面板状态
import type {
  FlowRowItem,
  RankDir,
  RowItem,
  Tab,
  ToHost,
  ToView,
} from "../shared/protocol";
import { DetailBlock } from "./detail";
import { bar, content, render } from "./render";
import {
  createViewState,
  type ListData,
  type PersistentState,
  type SectorSort,
} from "./viewState";

// 排行写入视图：dir 决定行类型，借联合索引一次赋值
type RankWrite = Record<RankDir, ListData<RowItem | FlowRowItem>>;

declare function acquireVsCodeApi(): {
  postMessage(msg: ToHost): void;
  getState(): PersistentState | undefined;
  setState(state: PersistentState): void;
};

const vscode = acquireVsCodeApi();
const state = createViewState(vscode.getState()?.tab ?? "mine");

// 收起展开行：切标签或切换涨跌榜都收起，行状态不跨列表保留
function collapse(): void {
  state.open = null;
  vscode.postMessage({ type: "expand", code: null });
}

bar.addEventListener("click", (e) => {
  const target = e.target as HTMLElement;
  if (target.closest(".refresh")) {
    vscode.postMessage({ type: "refresh" });
    return;
  }
  // 板块排序纯前端完成，数据已全部在手，无需向扩展端取数
  const sort = target.closest<HTMLElement>(".sector-sort")?.dataset.sort as
    | SectorSort
    | undefined;
  if (sort) {
    if (sort !== state.sectorSort) {
      state.sectorSort = sort;
      render(state);
    }
    return;
  }
  // 榜单切换：先切到该榜上次的数据，再由扩展端单独刷新这一份
  const dir = target.closest<HTMLElement>(".subtab")?.dataset.dir as
    | RankDir
    | undefined;
  if (dir) {
    if (dir === state.rankDir) return;
    state.rankDir = dir;
    collapse();
    // 先展示该榜上次的数据与时间，扩展端取回新数据后再覆盖
    render(state);
    vscode.postMessage({ type: "rank", dir });
    return;
  }
  const tab = target.closest<HTMLElement>(".tab")?.dataset.tab as Tab | undefined;
  if (!tab || tab === state.tab) return;
  state.tab = tab;
  vscode.setState({ tab });
  state.rankDir = "up";
  collapse();
  vscode.postMessage({ type: "tab", tab, dir: state.rankDir });
  render(state);
});

content.addEventListener("click", (e) => {
  // 板块为平铺网格，全球行情行不支持展开
  if (state.tab === "sector" || state.tab === "global") return;
  const item = (e.target as HTMLElement).closest<HTMLElement>(
    ".row, .market-item",
  );
  if (!item) return;
  const code = item.dataset.code === state.open?.code ? null : item.dataset.code!;
  state.open = code ? { code, block: new DetailBlock() } : null;
  vscode.postMessage({ type: "expand", code });
  render(state);
});

window.addEventListener("message", (e: MessageEvent<ToView>) => {
  const msg = e.data;
  switch (msg.type) {
    case "mine":
      state.data.mine = { items: msg.items, time: msg.time };
      break;
    case "market":
      state.data.market = {
        items: msg.items,
        time: msg.time,
        breadth: msg.breadth,
      };
      break;
    case "global":
      state.data.global = {
        indices: msg.indices,
        commodities: msg.commodities,
        time: msg.time,
      };
      break;
    case "sector":
      state.data.sector = {
        items: msg.items,
        time: msg.time,
        usSession: msg.usSession,
        cnSession: msg.cnSession,
      };
      break;
    case "rank":
      (state.data.rank as RankWrite)[msg.dir] = {
        items: msg.items,
        time: msg.time,
      };
      break;
    case "colorful":
      document.body.classList.toggle("colorful", msg.value);
      break;
    case "detail": {
      const open = state.open;
      if (!open || msg.code !== open.code) return;
      open.block.update({ quote: msg.quote, minute: msg.minute });
      return;
    }
  }
  render(state);
});

vscode.postMessage({ type: "tab", tab: state.tab, dir: state.rankDir });
