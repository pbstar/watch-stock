// 面板界面状态：只有 tab 跨面板重建保留，展开行与排行方向每次重来
import type {
  CnSession,
  FlowRowItem,
  GlobalRowItem,
  MarketBreadth,
  RankDir,
  RowItem,
  SectorItem,
  Tab,
  UsSession,
} from "../shared/protocol";
import type { OpenRow } from "./list";

// 写进面板状态的字段，webview 重建时由 VS Code 原样送回
export interface PersistentState {
  tab: Tab;
}

// 每个列表自成一份：数据与自己的刷新时刻一同更新，互不影响
export interface ListData<T> {
  items: T[];
  time: string;
}

// 板块列表额外携带 A 股 / 美股当前时段，表头据此标注盘中 / 收盘与盘前 / 盘中 / 盘后 / 夜盘
export interface SectorData extends ListData<SectorItem> {
  usSession: UsSession;
  cnSession: CnSession;
}

// 大盘列表额外携带涨跌分布，与指数行情同一份刷新
export interface MarketData extends ListData<RowItem> {
  breadth: MarketBreadth;
}

// 全球行情分两列展示，股指与商品各自成组
export interface GlobalData {
  indices: GlobalRowItem[];
  commodities: GlobalRowItem[];
  time: string;
}

export interface PanelData {
  mine: ListData<RowItem>;
  market: MarketData;
  sector: SectorData;
  global: GlobalData;
  rank: {
    up: ListData<RowItem>;
    down: ListData<RowItem>;
    inflow: ListData<FlowRowItem>;
    outflow: ListData<FlowRowItem>;
  };
}

// 板块排序方式：主题默认顺序 / 按 A 股涨跌幅 / 按美股涨跌幅
export type SectorSort = "custom" | "cn" | "us";

export interface ViewState {
  tab: Tab;
  rankDir: RankDir;
  // 板块排序方式，切换标签后保留
  sectorSort: SectorSort;
  data: PanelData;
  // 展开行与它的详情块同生共死，不会出现展开行还在、块已丢的中间态
  open: OpenRow | null;
}

function emptyList<T>(): ListData<T> {
  return { items: [], time: "" };
}

export function createViewState(tab: Tab): ViewState {
  return {
    tab,
    // 排行方向与板块排序不持久化，重开面板恢复默认
    rankDir: "up",
    sectorSort: "custom",
    data: {
      mine: emptyList(),
      market: {
        ...emptyList<RowItem>(),
        breadth: { total: 0, mean: "-", median: "-", buckets: [] },
      },
      sector: { ...emptyList<SectorItem>(), usSession: "closed", cnSession: "closed" },
      global: { indices: [], commodities: [], time: "" },
      rank: {
        up: emptyList(),
        down: emptyList(),
        inflow: emptyList(),
        outflow: emptyList(),
      },
    },
    open: null,
  };
}
