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

// 板块对照：A 股用行业 ETF 代理，美股取 4~6 只代表公司按市值加权，按 A 股涨跌幅降序展示
export interface SectorPairConfig {
  name: string;
  cn: string;
  us: string[];
}

export const SECTOR_PAIRS: SectorPairConfig[] = [
  {
    name: "人工智能",
    cn: "sh515980",
    us: ["gb_nvda", "gb_msft", "gb_googl", "gb_meta", "gb_amzn", "gb_pltr"],
  },
  {
    name: "半导体",
    cn: "sh512480",
    us: ["gb_nvda", "gb_amd", "gb_avgo", "gb_tsm", "gb_mu", "gb_qcom"],
  },
  {
    name: "通信",
    cn: "sh515880",
    us: ["gb_avgo", "gb_csco", "gb_anet", "gb_cien", "gb_lite", "gb_cohr"],
  },
  {
    name: "数据中心",
    cn: "sh515400",
    us: ["gb_smci", "gb_anet", "gb_vrt", "gb_nvda", "gb_eqix"],
  },
  {
    name: "软件",
    cn: "sh515230",
    us: ["gb_msft", "gb_orcl", "gb_crm", "gb_adbe", "gb_now", "gb_intu"],
  },
  {
    name: "机器人",
    cn: "sh562500",
    us: ["gb_isrg", "gb_rok", "gb_ter", "gb_sym", "gb_zbra", "gb_path"],
  },
  {
    name: "自动驾驶",
    cn: "sh516520",
    us: ["gb_tsla", "gb_nvda", "gb_mbly", "gb_aptv", "gb_qcom", "gb_gm"],
  },
  {
    name: "商业航天",
    cn: "sz159206",
    us: ["gb_irdm", "gb_rklb", "gb_asts", "gb_lmt"],
  },
  {
    name: "银行",
    cn: "sh512800",
    us: ["gb_jpm", "gb_bac", "gb_wfc", "gb_c", "gb_gs", "gb_ms"],
  },
  {
    name: "证券",
    cn: "sh512880",
    us: ["gb_gs", "gb_ms", "gb_schw", "gb_ibkr", "gb_cme", "gb_ice"],
  },
  {
    name: "消费",
    cn: "sz159928",
    us: ["gb_pg", "gb_ko", "gb_pep", "gb_cost", "gb_wmt", "gb_mdlz"],
  },
  {
    name: "医药",
    cn: "sh512010",
    us: ["gb_lly", "gb_unh", "gb_jnj", "gb_abbv", "gb_mrk", "gb_pfe"],
  },
  {
    name: "传媒",
    cn: "sh512980",
    us: ["gb_meta", "gb_googl", "gb_nflx", "gb_dis", "gb_cmcsa", "gb_spot"],
  },
  {
    name: "游戏",
    cn: "sz159869",
    us: ["gb_msft", "gb_sony", "gb_ttwo", "gb_rblx", "gb_app", "gb_dkng"],
  },
  {
    name: "军工",
    cn: "sh512660",
    us: ["gb_lmt", "gb_rtx", "gb_noc", "gb_gd", "gb_ba", "gb_lhx"],
  },
  {
    name: "电力",
    cn: "sz159611",
    us: ["gb_nee", "gb_duk", "gb_so", "gb_aep", "gb_exc", "gb_xel"],
  },
  {
    name: "电网",
    cn: "sz159326",
    us: ["gb_etn", "gb_vrt", "gb_pwr", "gb_gev", "gb_hubb", "gb_nvt"],
  },
  {
    name: "新能源",
    cn: "sh516160",
    us: ["gb_tsla", "gb_enph", "gb_fslr", "gb_nee", "gb_plug", "gb_be"],
  },
  {
    name: "光伏",
    cn: "sh515790",
    us: ["gb_fslr", "gb_enph", "gb_sedg", "gb_run", "gb_arry", "gb_nee"],
  },
  {
    name: "电池",
    cn: "sz159755",
    us: ["gb_mvst", "gb_qs", "gb_envx", "gb_alb", "gb_sqm", "gb_tsla"],
  },
  {
    name: "能源",
    cn: "sz159930",
    us: ["gb_xom", "gb_cvx", "gb_cop", "gb_eog", "gb_eqt", "gb_slb"],
  },
  {
    name: "有色金属",
    cn: "sh512400",
    us: ["gb_fcx", "gb_scco", "gb_nem", "gb_aa", "gb_teck", "gb_vale"],
  },
  {
    name: "黄金",
    cn: "sh518880",
    us: ["gb_nem", "gb_gold", "gb_aem", "gb_wpm", "gb_kgc", "gb_fnv"],
  },
  {
    name: "稀土",
    cn: "sh516150",
    us: ["gb_mp", "gb_uuuu", "gb_usar", "gb_alb", "gb_sqm"],
  },
  {
    name: "房地产",
    cn: "sh512200",
    us: ["gb_dhi", "gb_len", "gb_nvr", "gb_phm", "gb_tol", "gb_mas"],
  },
  {
    name: "农业",
    cn: "sz159825",
    us: ["gb_de", "gb_ctva", "gb_ntr", "gb_adm", "gb_tsn", "gb_cf"],
  },
];

// 全球行情：股指与商品各占一列，顺序即面板展示顺序
export const GLOBAL_INDICES: CodeNameConfig[] = [
  { code: "int_dji", name: "道琼斯" },
  { code: "int_nasdaq", name: "纳斯达克" },
  { code: "int_hangseng", name: "恒生指数" },
  { code: "int_nikkei", name: "日经 225" },
  { code: "int_ftse", name: "伦敦富时" },
  { code: "znb_TWJQ", name: "台湾加权" },
  { code: "znb_KOSPI", name: "首尔综合" },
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
