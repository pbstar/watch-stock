// 腾讯数据源：简版行情、完整行情、分时（只负责取数与解析，不含缓存）
import { get, getGbk } from "../utils/http";
import { buildTimeSlots } from "../utils/time";
import { isFund, safeNumber } from "../utils/stock";
import { decOf } from "../shared/format";
import type { MinuteDay, MinutePoint, Stock, StockQuote } from "../types";

// 按变量名中的代码匹配（v_s_ 前缀可省略），避免返回行序与请求不一致时错位
function parseLines<T>(
  text: string,
  codes: string[],
  parser: (fields: string[], code: string) => T | null,
): T[] {
  const codeSet = new Set(codes.map((c) => c.toLowerCase()));
  return text
    .split(";")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const eqIdx = line.indexOf("=");
      if (eqIdx < 0) return null;
      const code = line
        .slice(0, eqIdx)
        .trim()
        .replace(/^v_(s_)?/i, "")
        .toLowerCase();
      let raw = line.slice(eqIdx + 1).trim();
      if (raw.startsWith('"') && raw.endsWith('"')) raw = raw.slice(1, -1);
      if (!code || !raw || !codeSet.has(code)) return null;
      return parser(raw.split("~"), code);
    })
    .filter((v): v is T => v !== null);
}

// 简版行情解析（无封单/时间字段），无效行返回 null
function parseSimple(fields: string[], code: string): Stock | null {
  const name = fields[1] ?? "";
  if (!name) return null;
  const isETF = isFund(code, name, safeNumber(fields[3]));
  const dec = decOf(isETF);

  return {
    name,
    code,
    current: safeNumber(fields[3]).toFixed(dec),
    changeValue: safeNumber(fields[4]).toFixed(dec),
    changePercent: safeNumber(fields[5]).toFixed(2),
    amount: safeNumber(fields[7]),
    isETF,
    dateTime: "",
  };
}

// 完整行情解析（含成交额、换手、市值、PE 等详细指标），无效行返回 null
function parseFull(fields: string[], code: string): StockQuote | null {
  const name = fields[1] ?? "";
  // 名称为空视为无效行（如接口对无效代码返回的空数据）
  if (!name) return null;
  const isETF = isFund(code, name, safeNumber(fields[3]));
  const dec = decOf(isETF);

  // 20260409114906 -> 2026-04-09 11:49
  const r = fields[30] ?? "";
  const dateTime =
    r.length === 14
      ? `${r.slice(0, 4)}-${r.slice(4, 6)}-${r.slice(6, 8)} ${r.slice(8, 10)}:${r.slice(10, 12)}`
      : "";

  return {
    name,
    code,
    current: safeNumber(fields[3]).toFixed(dec),
    close: safeNumber(fields[4]).toFixed(dec),
    open: safeNumber(fields[5]).toFixed(dec),
    volume: safeNumber(fields[6]),
    changeValue: safeNumber(fields[31]).toFixed(dec),
    changePercent: safeNumber(fields[32]).toFixed(2),
    high: safeNumber(fields[33]).toFixed(dec),
    low: safeNumber(fields[34]).toFixed(dec),
    amount: safeNumber(fields[37]) * 10000,
    turnoverRatio: safeNumber(fields[38]).toFixed(2),
    pe: safeNumber(fields[39]),
    totalMarket: safeNumber(fields[45]) * 100000000,
    volumeRatio: safeNumber(fields[49]).toFixed(2),
    isETF,
    dateTime,
  };
}

// 简版批量行情，集合竞价等新浪缺数据时段兜底
export async function fetchSimpleQuotes(codes: string[]): Promise<Stock[]> {
  const url = `https://qt.gtimg.cn/?q=${codes.map((c) => `s_${c}`).join(",")}`;
  return parseLines(await getGbk(url), codes, parseSimple);
}

// 完整批量行情
export async function fetchFullQuotes(codes: string[]): Promise<StockQuote[]> {
  const url = `https://qt.gtimg.cn/?q=${codes.join(",")}`;
  return parseLines(await getGbk(url), codes, parseFull);
}

// 单行分时：`HHMM 价格 累计成交量(手) 累计成交额(元)`
function parseMinuteRow(date: string, itemStr: string): MinutePoint | null {
  const item = itemStr.split(" ");
  if (item.length !== 4 || !item[0]) return null;
  const time = `${date} ${item[0].slice(0, 2)}:${item[0].slice(2, 4)}`;
  return {
    time,
    price: safeNumber(item[1]),
    volume: safeNumber(item[2]),
    amount: safeNumber(item[3]),
  };
}

// 分时数据：一次返回今日与前 4 个交易日，每日都按完整交易时间槽填充（今日盘前为空时仍可展示上一交易日）
export async function fetchMinute(code: string): Promise<MinuteDay[]> {
  const url = `https://web.ifzq.gtimg.cn/appstock/app/day/query?code=${code}`;
  const res = JSON.parse(await get(url));
  const rows: Array<{ date?: string; data?: string[] }> =
    // 今日 + 前 4 个交易日，足够图表与同期额比使用
    (res?.data?.[code]?.data ?? []).slice(0, 5);

  return rows.flatMap((row) => {
    const rawDate = row.date ?? "";
    if (rawDate.length !== 8) return [];
    const date = `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}`;
    const dataMap = new Map<string, MinutePoint>();
    for (const itemStr of row.data ?? []) {
      const point = parseMinuteRow(date, itemStr);
      if (point) dataMap.set(point.time, point);
    }
    // 只保留正式交易时段并补齐未成交分钟，使横轴始终是完整的一天
    const points = buildTimeSlots(date).map(
      (time) =>
        dataMap.get(time) ?? {
          time,
          price: null,
          volume: null,
          amount: null,
        },
    );
    return [{ date, points }];
  });
}
