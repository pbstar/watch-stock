import type { Memento } from "vscode";
import { fetchTradingDays, validTradingDays } from "../sources/szse";

const STORAGE_KEY = "tradingCalendar";
const RETRY_INTERVAL = 60 * 60 * 1000;

interface Calendar {
  checked: string;
  months: Record<string, string>;
}

let calendar: Calendar | undefined;
let loadingMonth = "";
let retryAt = 0;

function nextMonth(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 7);
}

function restore(storage: Memento, month: string): Calendar {
  const saved = storage.get<Calendar>(STORAGE_KEY);
  const months: Record<string, string> = {};
  for (const key of [month, nextMonth(month)]) {
    const days = saved?.months?.[key];
    if (validTradingDays(key, days)) months[key] = days;
  }
  return { checked: months[month] ? saved?.checked ?? "" : "", months };
}

// date 是北京时间的 YYYY-MM-DD。首次无缓存时等日历返回再启动监控，
// 请求失败则按周一至周五运行，后续重试不打断监控。
export function isTradingDay(date: string): boolean {
  const month = date.slice(0, 7);
  const days = calendar?.months[month];
  if (days) return days[Number(date.slice(8)) - 1] === "1";
  if (loadingMonth === month && !retryAt) return false;
  const weekday = new Date(date).getUTCDay();
  return weekday !== 0 && weekday !== 6;
}

async function loadMonth(month: string): Promise<string | undefined> {
  try {
    return await fetchTradingDays(month);
  } catch (error) {
    console.warn(`[watch-stock] 交易日历更新失败 ${month}:`, error);
    return undefined;
  }
}

// 本月日历先行生效，月末七天再预取次月，未发布时保留已有缓存。
async function updateCalendar(
  storage: Memento,
  date: string,
  month: string,
): Promise<void> {
  const days = await loadMonth(month);
  if (!days) {
    retryAt = Date.now() + RETRY_INTERVAL;
    return;
  }
  const next = nextMonth(month);
  const cached = calendar?.months[next];
  const months = { [month]: days };
  if (cached) months[next] = cached;
  calendar = { checked: date, months };
  retryAt = 0;
  if (days.length - Number(date.slice(8)) < 7) {
    const following = await loadMonth(next);
    if (following) months[next] = following;
  }
  await storage.update(STORAGE_KEY, calendar);
}

// 复用行情定时器，每天成功更新一次，失败时一小时后重试。
export async function refreshTradingCalendar(
  storage: Memento,
  date: string,
): Promise<void> {
  const month = date.slice(0, 7);
  calendar ??= restore(storage, month);
  if (loadingMonth || calendar.checked === date || Date.now() < retryAt) return;

  loadingMonth = month;
  try {
    await updateCalendar(storage, date, month);
  } catch (error) {
    console.warn("[watch-stock] 交易日历保存失败:", error);
  } finally {
    loadingMonth = "";
  }
}
