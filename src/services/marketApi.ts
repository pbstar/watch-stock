// 行情接口统一入口：路由数据源 + 接口级缓存 + 主动刷新与失效
import {
  BREADTH_CACHE_TTL,
  FLOW_CACHE_TTL,
  GLOBAL_COMMODITIES,
  GLOBAL_INDICES,
  MINUTE_CACHE_TTL,
  QUOTE_CACHE_TTL,
  RANK_CACHE_TTL,
} from "../constants";
import {
  cachedFetch,
  invalidateWhere,
  resetCache,
} from "../utils/cache";
import type { CacheResult } from "../utils/cache";
import { formatDateKey, isMorningAuctionTime } from "../utils/time";
import * as sina from "../sources/sina";
import * as sinaBreadth from "../sources/sinaBreadth";
import * as sinaGlobal from "../sources/sinaGlobal";
import * as tencent from "../sources/tencent";
import type { MarketBreadth } from "../shared/protocol";
import type {
  GlobalPrevChange,
  MinuteDay,
  MoneyFlowItem,
  RankItem,
  Stock,
  StockQuote,
} from "../types";

// 批量行情源：sina 含五档封单，tencent 简版在集合竞价等新浪缺数据时段兜底
type QuoteSource = "sina" | "tencent";

// 股票缓存 key 形如 <源>:<类型>:<代码...>，invalidateQuote 按同一格式反解代码
const STOCK_KEY_RE = /^(sina|tencent):(quote|full|minute):(.+)$/;

// 代码归一化：小写、去重、保持调用顺序
function uniqueCodes(codes: string[]): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const code of codes) {
    const lower = code.toLowerCase();
    if (!lower || seen.has(lower)) continue;
    seen.add(lower);
    list.push(lower);
  }
  return list;
}

// 按请求顺序对齐结果，源未返回的代码（如无效代码）直接丢弃
function orderBy<T extends { code: string }>(rows: T[], codes: string[]): T[] {
  const map = new Map(rows.map((r) => [r.code, r]));
  return codes
    .map((c) => map.get(c))
    .filter((r): r is T => r !== undefined);
}

// 批量行情公共流程：key 取排序后的代码集合，返回按调用方顺序还原
async function fetchRows<T extends { code: string }>(
  keyPrefix: string,
  codes: string[],
  load: (list: string[]) => Promise<T[]>,
  cacheEmpty = true,
): Promise<CacheResult<T>> {
  const list = uniqueCodes(codes);
  if (!list.length) return { data: [], fetchedAt: null };
  const { data, fetchedAt } = await cachedFetch<T>({
    key: `${keyPrefix}:${[...list].sort().join(",")}`,
    ttl: QUOTE_CACHE_TTL,
    cacheEmpty,
    load: () => load(list),
  });
  return { data: orderBy(data, list), fetchedAt };
}

// 批量行情（自选/指数/板块）：早盘集合竞价新浪无数据，切腾讯简版
export async function getStockList(
  codes: string[],
): Promise<CacheResult<Stock>> {
  const source: QuoteSource = isMorningAuctionTime(new Date())
    ? "tencent"
    : "sina";
  return fetchRows(`${source}:quote`, codes, (list) =>
    source === "sina" ? sina.fetchQuote(list) : tencent.fetchSimpleQuotes(list),
  );
}

// 详细行情列表（面板展开行）
export async function getStockQuoteList(
  codes: string[],
): Promise<CacheResult<StockQuote>> {
  return fetchRows("tencent:full", codes, (list) =>
    tencent.fetchFullQuotes(list),
  );
}

// 美股行情（板块对照用）：盘中、盘前、盘后、夜盘都取实时价，与行情同步刷新
export async function getUsStockList(
  codes: string[],
): Promise<CacheResult<Stock>> {
  return fetchRows("sina:us", codes, (list) => sina.fetchQuote(list), false);
}

// 全球经济数据：与指数行情共用刷新节奏，空结果不缓存，下一轮自动重试
export async function getGlobalList(): Promise<CacheResult<Stock>> {
  const items = [...GLOBAL_INDICES, ...GLOBAL_COMMODITIES];
  return cachedFetch<Stock>({
    key: `sina:global:${items.map((i) => i.code).join(",")}`,
    ttl: QUOTE_CACHE_TTL,
    cacheEmpty: false,
    load: () => sinaGlobal.fetchGlobalQuotes(items),
  });
}

// 商品前一日涨跌：日线一天只变一次，按日期缓存
export async function getGlobalPrevChanges(): Promise<
  CacheResult<GlobalPrevChange>
> {
  return cachedFetch<GlobalPrevChange>({
    key: `sina:global:prev:${formatDateKey(new Date())}`,
    ttl: 24 * 60 * 60 * 1000,
    cacheEmpty: false,
    load: () => sinaGlobal.fetchGlobalPrevChanges(GLOBAL_COMMODITIES),
  });
}

// 全市场涨跌分布：缓存层以数组为单位，单对象用长度为 1 的数组承载
export async function getMarketBreadth(): Promise<{
  breadth: MarketBreadth | null;
  fetchedAt: number | null;
}> {
  const { data, fetchedAt } = await cachedFetch<MarketBreadth>({
    key: "sina:breadth:hs_a",
    ttl: BREADTH_CACHE_TTL,
    cacheEmpty: false,
    load: async () => {
      const breadth = await sinaBreadth.fetchMarketBreadth();
      return breadth.total > 0 ? [breadth] : [];
    },
  });
  return { breadth: data[0] ?? null, fetchedAt };
}

// 涨跌排行：沪深京 A 股全市场按涨跌幅取头部
export async function getRankList(
  asc: boolean,
  num: number,
): Promise<CacheResult<RankItem>> {
  return cachedFetch<RankItem>({
    key: `sina:rank:${asc ? "asc" : "desc"}:${num}`,
    ttl: RANK_CACHE_TTL,
    cacheEmpty: false,
    load: () => sina.fetchRank(asc, num),
  });
}

// 资金榜：全市场按净流入额取头部
export async function getMoneyFlowList(
  asc: boolean,
  num: number,
): Promise<CacheResult<MoneyFlowItem>> {
  return cachedFetch<MoneyFlowItem>({
    key: `sina:flow:${asc ? "asc" : "desc"}:${num}`,
    ttl: FLOW_CACHE_TTL,
    cacheEmpty: false,
    load: () => sina.fetchMoneyFlow(asc, num),
  });
}

// 分时数据：今日 + 前 4 个交易日，供图表与同期额比共用
export async function getStockMinute(
  code: string,
): Promise<CacheResult<MinuteDay>> {
  const key = code.toLowerCase();
  return cachedFetch<MinuteDay>({
    key: `tencent:minute:${key}`,
    ttl: MINUTE_CACHE_TTL,
    load: () => tencent.fetchMinute(key),
  });
}

// 名称 -> 标准代码
export async function searchStockCode(
  keyword: string,
): Promise<string | null> {
  const trimmed = keyword?.trim();
  if (!trimmed) return null;

  return sina.searchCode(trimmed);
}

// 清空全部接口缓存（手动刷新、跨交易日、扩展释放），下一次读取重新取数
export function clearMarketCache(): void {
  resetCache();
}

// 失效指定股票的行情/详情/分时缓存（移除股票后不再保留其数据）
export function invalidateQuote(codes: string[]): void {
  const targets = new Set(codes.map((c) => c.toLowerCase()));
  invalidateWhere((key) => {
    const m = key.match(STOCK_KEY_RE);
    return !!m && m[3].split(",").some((c) => targets.has(c));
  });
}
