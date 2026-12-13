// 行情常量：大盘指数、行业板块与全球经济数据代码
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

export const SECTOR_PAIRS: SectorPairConfig[] = [
  {
    name: "芯片",
    cn: "sz159995",
    us: ["gb_nvda", "gb_avgo", "gb_amd", "gb_qcom", "gb_mu", "gb_intc", "gb_arm"],
  },
  {
    name: "半导体设备",
    cn: "sz159516",
    us: ["gb_asml", "gb_amat", "gb_lrcx", "gb_klac", "gb_ter", "gb_cohu"],
  },
  {
    name: "软件",
    cn: "sz159852",
    us: ["gb_msft", "gb_orcl", "gb_crm", "gb_now", "gb_panw", "gb_crwd"],
  },
  {
    name: "有色金属",
    cn: "sh516650",
    us: ["gb_fcx", "gb_scco", "gb_nem", "gb_rio", "gb_aa", "gb_teck"],
  },
  {
    name: "卫星",
    cn: "sz159206",
    us: ["gb_rklb", "gb_asts", "gb_irdm", "gb_vsat", "gb_gsat"],
  },
  {
    name: "通信设备",
    cn: "sh515880",
    us: ["gb_avgo", "gb_anet", "gb_csco", "gb_lite", "gb_cohr", "gb_cien"],
  },
  {
    name: "金融科技",
    cn: "sz159851",
    us: ["gb_nu", "gb_pypl", "gb_hood", "gb_coin", "gb_sofi", "gb_fi"],
  },
  {
    name: "军工",
    cn: "sh512660",
    us: ["gb_lmt", "gb_rtx", "gb_noc", "gb_gd", "gb_ba", "gb_lhx"],
  },
  {
    name: "储能电池",
    cn: "sz159566",
    us: ["gb_tsla", "gb_flnc", "gb_enph", "gb_sedg", "gb_alb", "gb_stem"],
  },
  {
    name: "创新药",
    cn: "sh515120",
    us: ["gb_lly", "gb_abbv", "gb_mrk", "gb_pfe", "gb_nvo", "gb_amgn"],
  },
  {
    name: "证券",
    cn: "sh512880",
    us: ["gb_schw", "gb_ms", "gb_gs", "gb_ibkr", "gb_rjf", "gb_blk"],
  },
  {
    name: "房地产",
    cn: "sh512200",
    us: ["gb_dhi", "gb_len", "gb_pld", "gb_spg", "gb_o", "gb_amt"],
  },
  {
    name: "化工",
    cn: "sz159870",
    us: ["gb_shw", "gb_dow", "gb_lyb", "gb_ce", "gb_emn", "gb_ppg"],
  },
  {
    name: "消费",
    cn: "sz159928",
    us: ["gb_ko", "gb_pg", "gb_pep", "gb_cost", "gb_wmt", "gb_mcd", "gb_sbux"],
  },
  {
    name: "电网设备",
    cn: "sz159326",
    us: ["gb_gev", "gb_etn", "gb_pwr", "gb_powl", "gb_hubb", "gb_amsc"],
  },
  {
    name: "传媒",
    cn: "sh512980",
    us: ["gb_nflx", "gb_dis", "gb_wbd", "gb_para", "gb_skyd", "gb_tko"],
  },
  {
    name: "农业",
    cn: "sz159825",
    us: ["gb_de", "gb_ntr", "gb_ctva", "gb_adm", "gb_bg", "gb_cf"],
  },
  {
    name: "银行",
    cn: "sh512800",
    us: ["gb_jpm", "gb_bac", "gb_c", "gb_wfc", "gb_usb", "gb_pnc"],
  },
  {
    name: "机器人",
    cn: "sh562500",
    us: ["gb_isrg", "gb_sym", "gb_zbra", "gb_ter", "gb_rok", "gb_tsla", "gb_nvda"],
  },
  {
    name: "电力",
    cn: "sz159611",
    us: ["gb_ceg", "gb_vst", "gb_nee", "gb_so", "gb_duk", "gb_pcg"],
  },
  {
    name: "煤炭",
    cn: "sh515220",
    us: ["gb_btu", "gb_cnr", "gb_ceix", "gb_amr", "gb_hcc"],
  },
  {
    name: "旅游",
    cn: "sz159766",
    us: ["gb_bkng", "gb_abnb", "gb_mar", "gb_hlt", "gb_expe", "gb_tcom"],
  },
];

// 全球行情：股指与商品各占一列，顺序即面板展示顺序
export const GLOBAL_INDICES: CodeNameConfig[] = [
  { code: "int_dji", name: "道琼斯" },
  { code: "int_nasdaq", name: "纳斯达克" },
  { code: "int_hangseng", name: "恒生指数" },
  { code: "int_nikkei", name: "日经" },
  { code: "znb_KOSPI", name: "首尔综合" },
  { code: "znb_TWJQ", name: "台湾加权" },
  { code: "int_ftse", name: "伦敦富时" },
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
