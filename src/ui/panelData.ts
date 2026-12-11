// 面板取数编排：只处理面板单独取数的列表，自选行情由主循环统一推送
import {
  FLOW_FETCH_SIZE,
  GLOBAL_COMMODITIES,
  GLOBAL_INDICES,
  MARKET_INDICES,
  RANK_SIZE,
  SECTOR_PAIRS,
} from "../constants";
import {
  getGlobalList,
  getGlobalPrevChanges,
  getMarketBreadth,
  getMoneyFlowList,
  getRankList,
  getStockList,
  getStockMinute,
  getStockQuoteList,
  getUsStockList,
} from "../services/marketApi";
import {
  cnDateKey,
  formatStamp,
  getUsSession,
  isTradingTime,
} from "../utils/time";
import { quoteRow, toFlowRow, toGlobalRow, toRow } from "./viewRows";
import type {
  ListKey,
  MarketBreadth,
  RankDir,
  ToView,
} from "../shared/protocol";
import type { MinuteDay, Stock } from "../types";

type FetchKey = Exclude<ListKey, "mine">;

export interface ListPayload {
  // 待下发的列表消息，带本次取数时刻
  msg: ToView;
  // 本次列表实际包含的代码，供展开行判断是否还需要拉详情
  codes: string[];
  // 数据真实的取数成功时刻（毫秒）；命中缓存时早于本次调用
  fetchedAt: number | null;
}

// 分布取数失败时沿用上一次成功结果，避免面板闪回空态
let lastBreadth: { data: MarketBreadth; fetchedAt: number | null } | null =
  null;
const EMPTY_BREADTH: MarketBreadth = { total: 0, mean: "-", median: "-", buckets: [] };

// 大盘：五大指数 + 涨跌分布；分布失败时沿用上一次成功结果
async function loadMarket(): Promise<ListPayload> {
  const [quotes, breadth] = await Promise.all([
    getStockList(MARKET_INDICES.map((i) => i.code)),
    getMarketBreadth(),
  ]);
  if (breadth.breadth) {
    lastBreadth = { data: breadth.breadth, fetchedAt: breadth.fetchedAt };
  }

  const nameMap = new Map(MARKET_INDICES.map((i) => [i.code, i.name]));
  // 顶栏时间取指数与涨跌分布中较早的取数时刻
  const stamps = [quotes.fetchedAt, lastBreadth?.fetchedAt].filter(
    (t): t is number => t != null,
  );
  const fetchedAt = stamps.length ? Math.min(...stamps) : null;

  return {
    msg: {
      type: "market",
      items: quotes.data.map((s) => toRow(s, nameMap.get(s.code) ?? s.name)),
      breadth: lastBreadth?.data ?? EMPTY_BREADTH,
      time: formatStamp(fetchedAt),
    },
    codes: quotes.data.map((r) => r.code),
    fetchedAt,
  };
}

// 全球：股指与商品同一套刷新；昨日涨跌按天缓存，当天不再重复请求
async function loadGlobal(): Promise<ListPayload> {
  const [global, prev] = await Promise.all([
    getGlobalList(),
    getGlobalPrevChanges(),
  ]);
  const quoteMap = new Map(global.data.map((s) => [s.code, s]));
  const prevMap = new Map(prev.data.map((r) => [r.code, r.changePercent]));
  return {
    msg: {
      type: "global",
      indices: GLOBAL_INDICES.map((c) =>
        toGlobalRow(c.name, quoteMap.get(c.code)),
      ),
      commodities: GLOBAL_COMMODITIES.map((c) =>
        toGlobalRow(c.name, quoteMap.get(c.code), prevMap.get(c.code)),
      ),
      time: formatStamp(global.fetchedAt),
    },
    // 全球行情不支持展开，不进入可展开代码集合
    codes: [],
    fetchedAt: global.fetchedAt,
  };
}

// 美股主题涨跌幅：成分股按总市值加权，缺市值或行情的成分跳过
function weightedChange(codes: string[], quotes: Map<string, Stock>): string {
  let total = 0;
  let weight = 0;
  for (const code of codes) {
    const quote = quotes.get(code);
    const marketCap = quote?.marketCap ?? 0;
    if (!quote || marketCap <= 0) continue;
    total += Number(quote.changePercent) * marketCap;
    weight += marketCap;
  }
  return weight > 0 ? (total / weight).toFixed(2) : "";
}

// 板块对照：A 股取 ETF 行情，美股取成分股（数量不等）市值加权的涨跌幅，缺一侧仍保留主题
async function loadSector(): Promise<ListPayload> {
  const usCodes = [...new Set(SECTOR_PAIRS.flatMap((p) => p.us))];
  const [cn, us] = await Promise.all([
    getStockList(SECTOR_PAIRS.map((p) => p.cn)),
    getUsStockList(usCodes),
  ]);
  const cnMap = new Map(cn.data.map((r) => [r.code, r.changePercent]));
  const usMap = new Map(us.data.map((r) => [r.code, r]));
  const items = SECTOR_PAIRS.map((p) => ({
    name: p.name,
    cn: cnMap.get(p.cn) ?? "",
    us: weightedChange(p.us, usMap),
  }));
  // 顶栏时间取较新的一次取数：美股命中缓存时不会拖慢 A 股这边的时间
  const fetchedAt = Math.max(cn.fetchedAt ?? 0, us.fetchedAt ?? 0) || null;
  return {
    msg: {
      type: "sector",
      items,
      time: formatStamp(fetchedAt),
      usSession: getUsSession(),
      cnSession: isTradingTime(new Date()) ? "open" : "closed",
    },
    codes: [],
    fetchedAt,
  };
}

// 单份榜单：涨跌榜按涨跌幅取头部，资金榜按净流入额取头部
async function loadRank(dir: RankDir): Promise<ListPayload> {
  const asc = dir === "down" || dir === "outflow";
  if (dir === "up" || dir === "down") {
    const { data, fetchedAt } = await getRankList(asc, RANK_SIZE);
    const items = data.map((item) => quoteRow(item));
    return {
      msg: { type: "rank", dir, items, time: formatStamp(fetchedAt) },
      codes: items.map((r) => r.code),
      fetchedAt,
    };
  }
  const { data, fetchedAt } = await getMoneyFlowList(asc, FLOW_FETCH_SIZE);
  const items = data.slice(0, RANK_SIZE).map(toFlowRow);
  return {
    msg: { type: "rank", dir, items, time: formatStamp(fetchedAt) },
    codes: items.map((r) => r.code),
    fetchedAt,
  };
}

// 按列表取数：一次只取一个列表，各列表互不并发
export async function loadList(key: FetchKey): Promise<ListPayload> {
  if (key === "market") return loadMarket();
  if (key === "global") return loadGlobal();
  if (key === "sector") return loadSector();
  return loadRank(key);
}

// 用窗口末与窗口开始前的累计额之差计算区间成交额。
function windowAmount(day: MinuteDay, start: number, end: number): number | null {
  const before = start === 0 ? 0 : day.points[start - 1]?.amount;
  const last = day.points[end]?.amount;
  if (before == null || last == null || before < 0 || last < before) return null;
  return last - before;
}

function detailMinutes(day: MinuteDay | undefined, days: MinuteDay[]) {
  const minute = day?.points ?? [];
  let prevSameAmount: number | null = null;
  if (!day || day !== days[0] || day.date !== cnDateKey(new Date())) {
    return { minute, prevSameAmount };
  }

  const history = days.slice(1);
  const points = minute.map((point, i) => {
    if (point.amount == null) return point;
    if (point.amount > 0) prevSameAmount = history[0]?.points[i]?.amount ?? null;
    // 用相邻交易分钟组成居中窗口，下一分钟尚未到达时保留空点。
    const start = Math.max(0, i - 1);
    const end = i + 1;
    const amount = windowAmount(day, start, end);
    if (amount == null) return point;
    const samples = history
      .map((d) => windowAmount(d, start, end))
      .filter((v): v is number => v != null);
    if (samples.length === 0) return point;
    const mean = samples.reduce((sum, v) => sum + v, 0) / samples.length;
    return mean > 0 ? { ...point, realtimeAmountRatio: amount / mean } : point;
  });
  return { minute: points, prevSameAmount };
}

// 展开行详情：完整行情与分时各自走接口缓存
export async function loadDetail(code: string): Promise<ToView> {
  const [quotes, minute] = await Promise.all([
    getStockQuoteList([code]),
    getStockMinute(code),
  ]);
  const quote = quotes.data[0] ?? null;
  // 盘前今日尚无数据时，图表回退展示上一交易日
  const chartDay =
    minute.data.find((d) => d.points.some((p) => p.price != null)) ??
    minute.data[0];
  const detail = detailMinutes(chartDay, minute.data);
  return {
    type: "detail",
    code,
    quote: quote ? { ...quote, prevSameAmount: detail.prevSameAmount } : null,
    minute: detail.minute,
  };
}
