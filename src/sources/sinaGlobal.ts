// 新浪全球行情：全球股指与商品（只负责取数与解析，不含缓存）
import { get, getGbk } from "../utils/http";
import { formatDateKey } from "../utils/time";
import { safeNumber } from "../utils/stock";
import { parseSinaLines } from "./sina";
import type { CodeNameConfig, GlobalPrevChange, Stock } from "../types";

// 解析后的全球行情字段
interface GlobalRaw {
  current: number;
  changeValue: number;
  changePercent: number;
  dateTime: string;
}

// int_ / znb_：0 名称、1 现价、2 涨跌额、3 涨跌幅
function parseIndexQuote(fields: string[]): GlobalRaw | null {
  const current = safeNumber(fields[1]);
  if (current <= 0) return null;
  return {
    current,
    changeValue: safeNumber(fields[2]),
    changePercent: safeNumber(fields[3]),
    dateTime: "",
  };
}

// 外盘期货 hf_：0 现价、6 时间、7 昨收、12 日期、13 名称
function parseHfQuote(fields: string[]): GlobalRaw | null {
  const current = safeNumber(fields[0]);
  const prevClose = safeNumber(fields[7]);
  if (!fields[13]?.trim() || current <= 0 || prevClose <= 0) return null;
  const changeValue = current - prevClose;
  return {
    current,
    changeValue,
    changePercent: (changeValue / prevClose) * 100,
    dateTime: `${fields[12] ?? ""} ${fields[6] ?? ""}`.trim(),
  };
}

// 全球行情批量取数：三类代码一次取回，按配置顺序返回，名称以配置为准
export async function fetchGlobalQuotes(
  items: CodeNameConfig[],
): Promise<Stock[]> {
  const url = `https://hq.sinajs.cn/list=${items.map((i) => i.code).join(",")}`;
  const rawMap = parseSinaLines(await getGbk(url));

  const rows: Stock[] = [];
  for (const item of items) {
    const data = rawMap.get(item.code);
    if (!data) continue;
    const fields = data.split(",");
    const parsed = item.code.startsWith("hf_")
      ? parseHfQuote(fields)
      : parseIndexQuote(fields);
    if (!parsed) continue;
    rows.push({
      name: item.name,
      code: item.code,
      current: parsed.current.toFixed(2),
      changeValue: parsed.changeValue.toFixed(2),
      changePercent: parsed.changePercent.toFixed(2),
      amount: 0,
      isETF: false,
      dateTime: parsed.dateTime,
    });
  }
  return rows;
}

// 日线原始行：只用到日期与收盘价
interface GlobalKLine {
  date: string;
  close: string;
}

// 最近两个完整交易日的涨跌：先剔除当天及以后的日线，再取尾部两根
function prevDayChange(rows: GlobalKLine[]): number | null {
  const today = formatDateKey(new Date());
  const closed =
    rows[rows.length - 1]?.date >= today ? rows.slice(0, -1) : rows;
  if (closed.length < 2) return null;
  const prev = safeNumber(closed[closed.length - 2].close);
  const last = safeNumber(closed[closed.length - 1].close);
  return prev > 0 && last > 0 ? ((last - prev) / prev) * 100 : null;
}

// 日线接口不支持限量，全量拉取后取尾部两根；一天只变一次，由上层按日期缓存
export async function fetchGlobalPrevChanges(
  items: CodeNameConfig[],
): Promise<GlobalPrevChange[]> {
  const rows = await Promise.all(
    items.map(async (item) => {
      try {
        const symbol = item.code.replace(/^hf_/i, "");
        const url =
          "https://stock2.finance.sina.com.cn/futures/api/openapi.php" +
          `/GlobalFuturesService.getGlobalFuturesDailyKLine?symbol=${symbol}`;
        const data = JSON.parse(await get(url));
        const change = prevDayChange(data?.result?.data ?? []);
        return change === null
          ? null
          : { code: item.code, changePercent: change };
      } catch {
        // 单个品种失败只缺这一行，不影响其他数据
        return null;
      }
    }),
  );
  return rows.filter((r): r is GlobalPrevChange => r !== null);
}
