// 扩展 ⇄ webview 消息协议，两端共用；保持环境无关，不依赖 vscode / DOM / node 类型

export type Tab = "mine" | "market" | "sector" | "global" | "rank";

// 排行方向：涨幅榜 / 跌幅榜 / 资金流入榜 / 资金流出榜
export type RankDir = "up" | "down" | "inflow" | "outflow";

// 美股交易时段：盘前 / 盘中 / 盘后 / 夜盘 / 收盘
export type UsSession = "pre" | "open" | "post" | "overnight" | "closed";

// A 股交易状态：盘中 / 收盘
export type CnSession = "open" | "closed";

// 面板内各自独立刷新的列表：四个标签页与排行下的四个子榜
export type ListKey = "mine" | "market" | "sector" | "global" | RankDir;

// 分时数据点（无数据时各字段为 null）
export interface MinutePoint {
  time: string;
  price: number | null;
  volume: number | null;
  amount: number | null;
}

// 列表行共有部分：代码、名称、现价、涨跌幅（涨跌幅同时决定整行涨跌配色）
export interface BaseRow {
  code: string;
  name: string;
  current: string;
  changePercent: string;
}

// 列表行（自选 / 大盘 / 涨跌榜），名称与行尾文案由扩展端处理好
export interface RowItem extends BaseRow {
  changeValue: string;
  // 行尾展示文案：自选为封单，大盘与涨跌榜为空
  tail: string;
}

// 全球行情行：只保留展示所需字段，股指没有昨日涨跌时 prev 为空
export interface GlobalRowItem {
  name: string;
  current: string;
  changePercent: string;
  prev: string;
}

// 涨跌分布分档：dir 决定彩色模式下的着色方向
export interface BreadthBucket {
  label: string;
  count: number;
  dir: "up" | "dn" | "flat";
}

// 全市场涨跌分布：mean 与 median 已带符号与百分号
export interface MarketBreadth {
  total: number;
  mean: string;
  median: string;
  buckets: BreadthBucket[];
}

// 资金榜行：尾部两列是净额与净额占比，与行情行不共用
export interface FlowRowItem extends BaseRow {
  netAmount: string; // 净额文案，带符号与量级单位
  netDir: "up" | "dn"; // 净额按流入/流出着色
  netRatio: string; // 净额占成交额比文案
}

// 板块对照项：同一主题的 A 股 / 美股涨跌幅，缺数据的市场为空串
export interface SectorItem {
  name: string;
  cn: string;
  us: string;
}

// 展开详情所需指标（StockQuote 的子集，扩展端直接传 StockQuote）
export interface DetailQuote {
  close: string;
  open: string;
  high: string;
  low: string;
  volume: number;
  amount: number;
  turnoverRatio: string;
  // 昨日同一时刻的累计成交额（元），无历史数据为 null
  prevSameAmount: number | null;
  // 同期额比：今日当前累计成交额 ÷ 前 4 日同一时刻累计成交额均值
  sameAmountRatio: string;
  totalMarket: number;
  isETF: boolean;
}

// 扩展 → webview：每条列表消息带该列表自己的取数时刻，只更新对应的那一份
export type ToView =
  | { type: "mine"; items: RowItem[]; time: string }
  | {
      type: "market";
      items: RowItem[];
      breadth: MarketBreadth;
      time: string;
    }
  | {
      type: "global";
      indices: GlobalRowItem[];
      commodities: GlobalRowItem[];
      time: string;
    }
  | {
      type: "sector";
      items: SectorItem[];
      time: string;
      usSession: UsSession;
      cnSession: CnSession;
    }
  | { type: "rank"; dir: "up"; items: RowItem[]; time: string }
  | { type: "rank"; dir: "down"; items: RowItem[]; time: string }
  | { type: "rank"; dir: "inflow"; items: FlowRowItem[]; time: string }
  | { type: "rank"; dir: "outflow"; items: FlowRowItem[]; time: string }
  | { type: "colorful"; value: boolean }
  | {
      type: "detail";
      code: string;
      quote: DetailQuote | null;
      minute: MinutePoint[];
    };

// webview → 扩展（tab 同时用于首次加载与切换标签，dir 随标签带回当前榜单方向）
export type ToHost =
  | { type: "tab"; tab: Tab; dir: RankDir }
  | { type: "rank"; dir: RankDir }
  | { type: "expand"; code: string | null }
  | { type: "refresh" };
