// 深交所月度交易日历，日期和交易标记按自然日一一对应。
import { get } from "../utils/http";

const CALENDAR_URL =
  "https://www.szse.cn/api/report/exchange/onepersistenthour/monthList?month=";

// 未发布的月份可能没有交易日，不能用它覆盖已有日历。
export function validTradingDays(month: string, days: unknown): days is string {
  if (typeof days !== "string" || !days.includes("1") || /[^01]/.test(days)) {
    return false;
  }
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  if (days.length !== lastDay) return false;
  const first = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay();
  for (let i = 0; i < days.length; i++) {
    const weekday = (first + i) % 7;
    if (days[i] === "1" && (weekday === 0 || weekday === 6)) return false;
  }
  return true;
}

export async function fetchTradingDays(month: string): Promise<string> {
  const raw = await get(CALENDAR_URL + month, {
    Referer: "https://www.szse.cn/",
  });
  const rows = JSON.parse(raw)?.data;
  if (!Array.isArray(rows)) throw new Error("交易日历格式异常");

  let days = "";
  for (const [i, row] of rows.entries()) {
    const date = `${month}-${String(i + 1).padStart(2, "0")}`;
    const flag = typeof row?.jybz === "number" ? String(row.jybz) : row?.jybz;
    if (row?.jyrq !== date || (flag !== "0" && flag !== "1")) {
      throw new Error(`交易日历日期或标记异常 ${date}`);
    }
    days += flag;
  }
  if (!validTradingDays(month, days)) throw new Error("交易日历不完整");
  return days;
}
