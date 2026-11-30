// 新浪数据源：批量行情、涨跌榜、资金榜、股票搜索（只负责取数与解析，不含缓存）
import { get, getGbk } from "../utils/http";
import { formatDateKey, getUsSession } from "../utils/time";
import { isFund, safeNumber } from "../utils/stock";
import { decOf } from "../shared/format";
import type {
  CodeNameConfig,
  GlobalPrevChange,
  MoneyFlowItem,
  RankItem,
  Stock,
} from "../types";

// 解析单条行情（含五档封单），无效行返回 null
function parseQuote(code: string, data: string): Stock | null {
  const parts = data.split(",");
  if (parts.length < 32) return null;

  const name = parts[0]?.trim() || "";
  const close = safeNumber(parts[2]);
  let current = safeNumber(parts[3]);
  const amount = safeNumber(parts[9]);

  if (!name || close <= 0 || !parts[30] || !parts[31]) return null;

  // 开盘前当前价为0，使用昨收价
  if (current <= 0) current = close;

  const changeValue = current - close;
  const changePercent = ((changeValue / close) * 100).toFixed(2);
  const isETF = isFund(code, name, current);
  const dec = decOf(isETF);

  return {
    name,
    code,
    current: current.toFixed(dec),
    changeValue: changeValue.toFixed(dec),
    changePercent,
    amount,
    isETF,
    dateTime: `${parts[30]} ${parts[31]}`,
    buy1Volume: Math.round(safeNumber(parts[10]) / 100),
    sell1Volume: Math.round(safeNumber(parts[20]) / 100),
    buy1Price: safeNumber(parts[6]),
    sell1Price: safeNumber(parts[7]),
  };
}

// 美股 gb_ 行：0 名称、1 常规现价、2 常规涨跌幅、12 总市值；21-23 盘前/盘后价与涨跌，
// 24 扩展时段、25 常规时段、26 昨收。盘前盘后取扩展字段，其余取常规字段。
function parseUsQuote(code: string, data: string): Stock | null {
  const parts = data.split(",");
  const name = parts[0]?.trim() || "";
  const session = getUsSession();
  const inExtendedSession = session === "pre" || session === "post";
  // 扩展价缺失时退回最近常规收盘，避免个别标的空行
  const useExtended = inExtendedSession && safeNumber(parts[21]) > 0;
  const current = safeNumber(useExtended ? parts[21] : parts[1]);
  if (!name || current <= 0) return null;

  return {
    name,
    code,
    current: current.toFixed(2),
    changeValue: safeNumber(useExtended ? parts[23] : parts[4]).toFixed(2),
    changePercent: safeNumber(useExtended ? parts[22] : parts[2]).toFixed(2),
    amount: 0,
    isETF: true,
    dateTime: useExtended ? (parts[24] ?? "") : (parts[25] ?? ""),
    marketCap: safeNumber(parts[12]),
  };
}

// 批量行情（codes 需为小写标准代码，与接口返回的变量名一致）
export async function fetchQuote(codes: string[]): Promise<Stock[]> {
  const url = `https://hq.sinajs.cn/list=${codes.join(",")}`;
  const text = await getGbk(url);
  const codeSet = new Set(codes);
  return text
    .split("\n")
    .map((line) => {
      const m = line.match(/var hq_str_([^=]+)="([^"]+)"/);
      const code = m?.[1]?.toLowerCase();
      if (code && m?.[2] && codeSet.has(code)) {
        return code.startsWith("gb_")
          ? parseUsQuote(code, m[2])
          : parseQuote(code, m[2]);
      }
      return null;
    })
    .filter((v): v is Stock => v !== null);
}

// 新浪行情中心原始字段（Simple 版，数值均为字符串）
interface RankRaw {
  symbol?: string;
  name?: string;
  trade?: string;
  pricechange?: string;
  changepercent?: string;
}

// 涨跌排行：沪深京 A 股全市场按涨跌幅取头部，asc=false 涨幅榜、true 跌幅榜
export async function fetchRank(asc: boolean, num: number): Promise<RankItem[]> {
  const url =
    "https://vip.stock.finance.sina.com.cn/quotes_service/api/json_v2.php" +
    "/Market_Center.getHQNodeDataSimple" +
    `?page=1&num=${num}&sort=changepercent&asc=${asc ? 1 : 0}&node=hs_a&symbol=`;
  const list: RankRaw[] = JSON.parse(await get(url));
  if (!Array.isArray(list)) return [];
  return list
    .filter((d) => d?.symbol && d?.name)
    .map((d) => ({
      code: String(d.symbol).toLowerCase(),
      name: String(d.name),
      current: safeNumber(d.trade).toFixed(2),
      changeValue: safeNumber(d.pricechange).toFixed(2),
      changePercent: safeNumber(d.changepercent).toFixed(2),
    }));
}

// 新浪资金流向原始字段（数值均为字符串）
interface MoneyFlowRaw {
  symbol?: string;
  name?: string | boolean; // 部分行没有名称，接口返回布尔 false
  trade?: string;
  changeratio?: string;
  netamount?: string;
  ratioamount?: string;
}

// 资金榜：全市场按净流入额取头部，asc=false 流入榜、true 流出榜
export async function fetchMoneyFlow(
  asc: boolean,
  num: number,
): Promise<MoneyFlowItem[]> {
  const url =
    "https://vip.stock.finance.sina.com.cn/quotes_service/api/json_v2.php" +
    "/MoneyFlow.ssl_bkzj_ssggzj" +
    `?page=1&num=${num}&sort=netamount&asc=${asc ? 1 : 0}`;
  const list: MoneyFlowRaw[] = JSON.parse(await get(url));
  if (!Array.isArray(list)) return [];

  const rows: MoneyFlowItem[] = [];
  for (const d of list) {
    // 接口是「全市场个股 + 基金」口径，货基与国债 ETF 体量极大、常年占据榜单两端，
    // 按基金特征剔除；另有少量行没有名称（返回布尔 false），一并跳过
    if (typeof d?.name !== "string" || !d.name || !d.symbol) continue;
    if (isFund(d.symbol, d.name, safeNumber(d.trade))) continue;
    rows.push({
      code: d.symbol.toLowerCase(),
      name: d.name,
      current: safeNumber(d.trade).toFixed(2),
      // changeratio 是小数比值（0.1 即 10%），与行情中心的百分数字段不同
      changePercent: (safeNumber(d.changeratio) * 100).toFixed(2),
      netAmount: safeNumber(d.netamount),
      netRatio: (safeNumber(d.ratioamount) * 100).toFixed(1),
    });
  }
  return rows;
}

// 名称 -> 标准代码（新浪建议接口），无匹配返回 null
export async function searchCode(keyword: string): Promise<string | null> {
  const url = `https://suggest3.sinajs.cn/suggest/type=11,12,13,14,15,21,22,23,24,25,31,32,33,34,35&key=${encodeURIComponent(keyword)}`;
  const data = await getGbk(url);
  const match = data.match(/var suggestvalue="([^"]+)"/);
  if (!match?.[1]) return null;

  const items = match[1].split(";").filter((i) => i.trim());
  for (const item of items) {
    const [, , , fullCode] = item.split(",");
    if (fullCode?.match(/^(sh|sz|bj)\d{6}$/)) return fullCode;
  }
  return null;
}

// ── 全球经济数据 ──

// 外盘期货解析后的行情字段
interface GlobalRaw {
  current: number;
  changeValue: number;
  changePercent: number;
  dateTime: string;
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

// 外盘期货批量行情：一次取回，按配置顺序返回
export async function fetchGlobalQuotes(
  items: CodeNameConfig[],
): Promise<Stock[]> {
  const url = `https://hq.sinajs.cn/list=${items.map((i) => i.code).join(",")}`;
  const text = await getGbk(url);

  // 按变量名取原始行，避免依赖返回顺序
  const rawMap = new Map<string, string[]>();
  for (const line of text.split("\n")) {
    const match = line.match(/var hq_str_([^=]+)="([^"]*)"/);
    if (match) rawMap.set(match[1], match[2].split(","));
  }

  const rows: Stock[] = [];
  for (const item of items) {
    const fields = rawMap.get(item.code);
    if (!fields) continue;
    const parsed = parseHfQuote(fields);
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
