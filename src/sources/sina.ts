// 新浪数据源：批量行情、涨跌榜、资金榜、股票搜索（只负责取数与解析，不含缓存）
import { get, getGbk } from "../utils/http";
import { getUsSession } from "../utils/time";
import { isFund, isValidStockCode, safeNumber } from "../utils/stock";
import { decOf } from "../shared/format";
import type { CodeNameConfig, MoneyFlowItem, RankItem, Stock } from "../types";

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

// 新浪响应按变量名解析为 code → 数据串，避免依赖返回顺序
export function parseSinaLines(text: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of text.split("\n")) {
    const m = line.match(/var hq_str_([^=]+)="([^"]*)"/);
    if (m?.[2]) map.set(m[1], m[2]);
  }
  return map;
}

// 第 4 列为带年份的北京时间。保留连休前的收盘价，排除长期停更的历史报价。
function recentUsQuote(timestamp: string, now: number): boolean {
  const quoted = Date.parse(timestamp.replace(" ", "T") + "+08:00");
  const age = now - quoted;
  return age >= -5 * 60_000 && age <= 7 * 86_400_000;
}

// gb_ 行字段：0 名称、1 常规价、2/4 涨跌%与涨跌额、12 市值、21-23 扩展时段（盘前/盘后/夜盘）价与涨跌、24 扩展时段时间、25 常规收盘时间、26 昨收
function parseUsQuote(
  code: string,
  data: string,
  now: number,
  extendedSession: boolean,
): Stock | null {
  const parts = data.split(",");
  if (parts.length < 23 || !recentUsQuote(parts[3], now)) return null;
  const name = parts[0].trim();
  const marketCap = Number(parts[12]);
  if (!name || !Number.isFinite(marketCap) || marketCap <= 0) return null;
  // 扩展价缺失时退回最近常规收盘。
  const extended = Number(parts[21]);
  const useExtended = extendedSession && Number.isFinite(extended) && extended > 0;
  const current = useExtended ? extended : Number(parts[1]);
  if (!Number.isFinite(current) || current <= 0) return null;
  const percent = parts[useExtended ? 22 : 2].trim();
  if (!percent || !Number.isFinite(Number(percent))) return null;
  return {
    name,
    code,
    current: current.toFixed(2),
    changeValue: safeNumber(useExtended ? parts[23] : parts[4]).toFixed(2),
    changePercent: Number(percent).toFixed(2),
    amount: 0,
    isETF: true,
    dateTime: useExtended ? (parts[24] ?? "") : (parts[25] ?? ""),
    marketCap,
  };
}

// 批量行情（codes 需为小写标准代码，与接口返回的变量名一致）
export async function fetchQuote(codes: string[]): Promise<Stock[]> {
  const url = `https://hq.sinajs.cn/list=${codes.join(",")}`;
  const rawMap = parseSinaLines(await getGbk(url));
  // 同一批成分股共用时点，避免跨交易时段时混用两种价格。
  const now = new Date();
  const session = codes.some((code) => code.startsWith("gb_")) ? getUsSession(now) : "closed";
  const extended = session === "pre" || session === "post" || session === "overnight";
  return codes
    .map((code) => {
      const data = rawMap.get(code);
      if (!data) return null;
      return code.startsWith("gb_")
        ? parseUsQuote(code, data, now.getTime(), extended)
        : parseQuote(code, data);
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
    // 接口为「个股 + 基金」口径：剔除基金，以及没有名称（布尔 false）的脏行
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

// 新浪搜索候选：保留接口顺序，同一代码只展示一次。
export async function searchStocks(keyword: string): Promise<CodeNameConfig[]> {
  const url = `https://suggest3.sinajs.cn/suggest/type=11,12,13,14,15,21,22,23,24,25,31,32,33,34,35&key=${encodeURIComponent(keyword)}`;
  const data = await getGbk(url);
  const match = data.match(/var suggestvalue="([^"]+)"/);
  const candidates = new Map<string, CodeNameConfig>();
  for (const item of (match?.[1] ?? "").split(";")) {
    const [alias, , , symbol, displayName] = item.split(",");
    const code = symbol?.trim().toLowerCase();
    if (!code || !isValidStockCode(code) || candidates.has(code)) continue;
    candidates.set(code, { code, name: displayName?.trim() || alias.trim() || code });
  }
  return [...candidates.values()];
}
