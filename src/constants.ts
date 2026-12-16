// 行情常量：大盘指数、行业板块与全球经济数据代码
import sectors from "./sectors.json";
import type { CodeNameConfig } from "./types";

// 大盘五个指数：名称用于面板短名
export const MARKET_INDICES: CodeNameConfig[] = [
  { code: "sh000001", name: "上证" },
  { code: "sz399001", name: "深证" },
  { code: "sz399006", name: "创业" },
  { code: "sh000680", name: "科创" },
  { code: "bj899050", name: "北证" },
];

// 板块对照：A 股用行业 ETF 代理，美股取 5~7 只代表股按市值平方根加权
export interface SectorPairConfig {
  name: string;
  cn: string;
  us: string[];
}

export const SECTOR_PAIRS: SectorPairConfig[] = sectors;

// 全球行情：股指与商品各占一列，顺序即面板展示顺序
export const GLOBAL_INDICES: CodeNameConfig[] = [
  { code: "znb_INDU", name: "道琼斯" },
  { code: "znb_CCMP", name: "纳斯达克" },
  { code: "int_hangseng", name: "恒生指数" },
  { code: "znb_NKY", name: "日经" },
  { code: "znb_KOSPI", name: "首尔综合" },
  { code: "znb_TWJQ", name: "台湾加权" },
  { code: "znb_FTSE", name: "伦敦富时" },
];

export const GLOBAL_COMMODITIES: CodeNameConfig[] = [
  { code: "hf_OIL", name: "布伦原油" },
  { code: "hf_CL", name: "纽约原油" },
  { code: "hf_GC", name: "纽约黄金" },
  { code: "hf_SI", name: "纽约白银" },
  { code: "hf_HG", name: "美铜" },
  { code: "hf_NG", name: "美天然气" },
  { code: "hf_VX", name: "恐慌指数" },
];

// 排行各榜条数（涨跌榜、资金榜各取这么多个）
export const RANK_SIZE = 20;

// 资金榜取数条数：接口返回含基金与无名称的脏行，需放大取数后过滤再截断到 RANK_SIZE
export const FLOW_FETCH_SIZE = 30;

// 行情类接口缓存有效期：略短于 5 秒刷新周期，保证每个周期都取新值，又能在周期内切换标签时直接命中缓存
export const QUOTE_CACHE_TTL = 3000;

// 分时与涨跌榜变化慢于逐笔行情，与刷新周期解耦
export const MINUTE_CACHE_TTL = 30000;
export const RANK_CACHE_TTL = 30000;

// 资金流是日内累计数据，变化最慢
export const FLOW_CACHE_TTL = 60000;

// 全市场涨跌分布：一次快照约 1.5MB，只在「大盘」可见时取，60 秒一次
export const BREADTH_CACHE_TTL = 60000;
