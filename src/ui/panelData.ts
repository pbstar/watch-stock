// 面板取数编排：只处理面板单独取数的列表，自选行情由主循环统一推送
import {
  FLOW_FETCH_SIZE,
  INDEX_CODES,
  RANK_SIZE,
  SECTOR_PAIRS,
} from "../constants";
import {
  getGlobalList,
  getGlobalPrevChanges,
  getMoneyFlowList,
  getRankList,
  getStockList,
  getStockMinute,
  getStockQuoteList,
  getUsStockList,
} from "../services/marketApi";
import {
  formatDateKey,
  formatStamp,
  getUsSession,
  isTradingTime,
} from "../utils/time";
import { quoteRow, toFlowRow, toGlobalRow, toRow } from "./viewRows";
import type { ListKey, RankDir, ToView } from "../shared/protocol";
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

// 大盘指数与全球行情同一套刷新；昨日涨跌按天缓存，当天不再重复请求
async function loadIndex(): Promise<ListPayload> {
  const [domestic, global, prev] = await Promise.all([
    getStockList(INDEX_CODES),
    getGlobalList(),
    getGlobalPrevChanges(),
  ]);
  const prevMap = new Map(prev.data.map((r) => [r.code, r.changePercent]));
  const items = [
    ...domestic.data.map(toRow),
    ...global.data.map((s) => toGlobalRow(s, prevMap.get(s.code))),
  ];
  return {
    msg: { type: "index", items, time: formatStamp(domestic.fetchedAt) },
    // 全球行情不支持展开，只有 A 股指数进入可展开代码集合
    codes: domestic.data.map((r) => r.code),
    fetchedAt: domestic.fetchedAt,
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
  if (key === "index") return loadIndex();
  if (key === "sector") return loadSector();
  return loadRank(key);
}

// 昨额与同期额比：都以今日最后一个有效分钟为“此时”，避免集合竞价与早盘分钟数过少造成失真
function sameTimeStats(days: MinuteDay[]): {
  prevSameAmount: number | null;
  sameAmountRatio: string;
} {
  const today = days[0];
  // 盘前首行仍是上一交易日，此时没有“今日同时刻”可比
  if (!today || today.date !== formatDateKey(new Date())) {
    return { prevSameAmount: null, sameAmountRatio: "-" };
  }
  const last = [...today.points]
    .reverse()
    .find((p) => (p.amount ?? 0) > 0);
  const todayAmount = last?.amount;
  if (!last || todayAmount == null) {
    return { prevSameAmount: null, sameAmountRatio: "-" };
  }

  const clock = last.time.slice(11);
  const amountAt = (day: MinuteDay): number | null =>
    day.points.find((p) => p.time.slice(11) === clock)?.amount ?? null;

  const prevSameAmount = days[1] ? amountAt(days[1]) : null;
  const samples = days
    .slice(1)
    .map(amountAt)
    .filter((v): v is number => v != null && v > 0);
  const avg = samples.length
    ? samples.reduce((sum, v) => sum + v, 0) / samples.length
    : 0;
  return {
    prevSameAmount,
    sameAmountRatio: avg > 0 ? (todayAmount / avg).toFixed(2) : "-",
  };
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
  return {
    type: "detail",
    code,
    quote: quote ? { ...quote, ...sameTimeStats(minute.data) } : null,
    minute: chartDay?.points ?? [],
  };
}
