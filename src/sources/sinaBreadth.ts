// 新浪全市场快照：一次取回沪深京 A 股，聚合涨跌分布与中位数
import { get } from "../utils/http";
import { safeNumber } from "../utils/stock";
import { signed } from "../shared/format";
import type { BreadthBucket, MarketBreadth } from "../shared/protocol";

// 行情中心原始字段（Simple 版，数值均为字符串）
interface SnapshotRow {
  symbol?: string;
  name?: string;
  trade?: string;
  changepercent?: string;
}

// 七档固定顺序，dir 决定彩色模式下的着色方向
const BUCKETS: ReadonlyArray<{ label: string; dir: BreadthBucket["dir"] }> = [
  { label: "≥7%", dir: "up" },
  { label: "3~7%", dir: "up" },
  { label: "0~3%", dir: "up" },
  { label: "平", dir: "flat" },
  { label: "0~-3%", dir: "dn" },
  { label: "-3~-7%", dir: "dn" },
  { label: "≤-7%", dir: "dn" },
];

// 分档边界：3% 与 7% 归入正向高档，-3% 与 -7% 归入负向低档
function bucketIndex(pct: number): number {
  if (pct >= 7) return 0;
  if (pct >= 3) return 1;
  if (pct > 0) return 2;
  if (pct === 0) return 3;
  if (pct > -3) return 4;
  if (pct > -7) return 5;
  return 6;
}

// 中位数：偶数取中间两个的均值，无数据返回 null
function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

// 全市场快照一次取回后本地聚合；停牌或未成交没有现价，按平盘计入
export async function fetchMarketBreadth(): Promise<MarketBreadth> {
  const url =
    "https://vip.stock.finance.sina.com.cn/quotes_service/api/json_v2.php" +
    "/Market_Center.getHQNodeDataSimple" +
    "?page=1&num=6000&sort=symbol&asc=1&node=hs_a&symbol=";
  const list: SnapshotRow[] = JSON.parse(await get(url));
  if (!Array.isArray(list)) return { total: 0, mean: "-", median: "-", buckets: [] };

  const values: number[] = [];
  let sum = 0;
  const counts = BUCKETS.map(() => 0);
  for (const row of list) {
    if (!row?.symbol || !row.name) continue;
    const pct =
      safeNumber(row.trade) > 0 ? safeNumber(row.changepercent) : 0;
    values.push(pct);
    sum += pct;
    counts[bucketIndex(pct)] += 1;
  }

  const med = median(values);
  return {
    total: values.length,
    mean: values.length ? signed((sum / values.length).toFixed(2), "%") : "-",
    median: med === null ? "-" : signed(med.toFixed(2), "%"),
    buckets: BUCKETS.map((b, i) => ({ ...b, count: counts[i] })),
  };
}
