// 行情常量：大盘指数、行业板块与全球经济数据代码
import type { CodeNameConfig } from "./types";

// 大盘指数代码
export const INDEX_CODES: string[] = [
  "sh000001",
  "sz399001",
  "sz399006",
  "sh000688",
  "bj899050",
];

// 板块对照：同一主题的 A 股行业 ETF 与美股行业 ETF，顺序即面板展示顺序。
// 除标准行业外，部分主题用最近的行业 ETF 代理（如 CPO 取通信 ETF、核电取电力 ETF、
// 天然气取能源 ETF、数据中心取大数据 ETF，美股同理），取的是 ETF 涨跌幅，并非官方指数。
export interface SectorPairConfig {
  name: string;
  cn: string;
  // 美股代码直接用新浪 gb_ 格式，板块对照固定只走新浪行情接口
  us: string;
}

export const SECTOR_PAIRS: SectorPairConfig[] = [
  { name: "人工智能", cn: "sh515980", us: "gb_aiq" },
  { name: "半导体", cn: "sh512480", us: "gb_smh" },
  { name: "CPO", cn: "sh515880", us: "gb_xsd" },
  { name: "数据中心", cn: "sh515400", us: "gb_dtcr" },
  { name: "软件", cn: "sh515230", us: "gb_igv" },
  { name: "机器人", cn: "sh562500", us: "gb_botz" },
  { name: "自动驾驶", cn: "sh516520", us: "gb_idrv" },
  { name: "商业航天", cn: "sz159206", us: "gb_ufo" },
  { name: "银行", cn: "sh512800", us: "gb_kbe" },
  { name: "证券", cn: "sh512880", us: "gb_iai" },
  { name: "消费", cn: "sz159928", us: "gb_xlp" },
  { name: "医药", cn: "sh512010", us: "gb_xlv" },
  { name: "传媒", cn: "sh512980", us: "gb_xlc" },
  { name: "游戏", cn: "sz159869", us: "gb_espo" },
  { name: "军工", cn: "sh512660", us: "gb_ita" },
  { name: "核电", cn: "sz159611", us: "gb_nlr" },
  { name: "电网", cn: "sz159326", us: "gb_grid" },
  { name: "新能源", cn: "sh516160", us: "gb_icln" },
  { name: "光伏", cn: "sh515790", us: "gb_tan" },
  { name: "锂电池", cn: "sz159755", us: "gb_lit" },
  { name: "石油", cn: "sh561360", us: "gb_xle" },
  { name: "天然气", cn: "sz159930", us: "gb_fcg" },
  { name: "有色金属", cn: "sh512400", us: "gb_copx" },
  { name: "黄金", cn: "sh518880", us: "gb_gld" },
  { name: "稀土", cn: "sh516150", us: "gb_remx" },
  { name: "房地产", cn: "sh512200", us: "gb_xlre" },
  { name: "农业", cn: "sz159825", us: "gb_moo" },
];

// 全球经济数据（新浪外盘期货），顺序即面板展示顺序
export const GLOBAL_ITEMS: CodeNameConfig[] = [
  { code: "hf_OIL", name: "布伦特原油" },
  { code: "hf_CL", name: "纽约原油" },
  { code: "hf_GC", name: "纽约黄金" },
  { code: "hf_SI", name: "纽约白银" },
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

// 美股板块在 A 股时段只走盘前 / 最近收盘价，变化很慢，降低取数频率
export const US_QUOTE_CACHE_TTL = 30000;

// 资金流是日内累计数据，变化最慢
export const FLOW_CACHE_TTL = 60000;
