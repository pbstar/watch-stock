// 交易时间工具
import type { UsSession } from "../shared/protocol";
import { isTradingDay } from "./tradingCalendar";

// 一天中各关键时间点（距午夜分钟数）
const TIME_MORNING_AUCTION_START = 555; // 9:15  早盘集合竞价开始
const TIME_MORNING_AUCTION_END = 565; // 9:25  早盘集合竞价结束
const TIME_MORNING_START = 570; // 9:30  早盘开始
const TIME_MORNING_STABLE_START = 572; // 9:32  早盘稳定交易开始
const TIME_MORNING_STABLE_END = 689; // 11:29  早盘稳定交易结束
const TIME_MORNING_END = 690; // 11:30 早盘收盘
const TIME_AFTERNOON_START = 780; // 13:00 午盘开盘
const TIME_AFTERNOON_STABLE_START = 781; // 13:01  午盘稳定交易开始
const TIME_AFTERNOON_STABLE_END = 895; // 14:55  午盘稳定交易结束
const TIME_AFTERNOON_AUCTION_START = 897; // 14:57 午盘集合竞价开始
const TIME_AFTERNOON_END = 900; // 15:00 午盘收盘/午盘集合竞价结束

// 美东时段（距午夜分钟数）：盘前 4:00-9:30、盘中 9:30-16:00、盘后 16:00-20:00、夜盘 21:00-次日 4:00
// 每日 20:00-21:00 维护休市；周日晚 21:00 开市，周五 20:00 收市
const TIME_US_PREMARKET_START = 240;
const TIME_US_REGULAR_START = 570;
const TIME_US_REGULAR_END = 960;
const TIME_US_POSTMARKET_END = 1200;
const TIME_US_OVERNIGHT_START = 1260;

function sessionFormatter(timeZone: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

const CN_ZONE = "Asia/Shanghai";
const CN_TIME = sessionFormatter(CN_ZONE);
const US_TIME = sessionFormatter("America/New_York");
const CN_DATE = new Intl.DateTimeFormat("sv-SE", {
  timeZone: CN_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function marketClock(now: Date, formatter: Intl.DateTimeFormat) {
  const parts = formatter.formatToParts(now);
  const field = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value;
  return {
    weekday: field("weekday"),
    minutes: Number(field("hour")) * 60 + Number(field("minute")),
  };
}

// 休市日返回 -1，避免手动刷新时误选集合竞价行情源。
function cnTradingMinute(now: Date): number {
  return isTradingDay(cnDateKey(now)) ? marketClock(now, CN_TIME).minutes : -1;
}

export function cnDateKey(now: Date): string {
  return CN_DATE.format(now);
}

function inRange(minutes: number, start: number, end: number): boolean {
  return minutes >= start && minutes <= end;
}

// 北京时间 9:15-11:30 和 13:00-15:00
function inTradingHours(minutes: number): boolean {
  return (
    inRange(minutes, TIME_MORNING_AUCTION_START, TIME_MORNING_END) ||
    inRange(minutes, TIME_AFTERNOON_START, TIME_AFTERNOON_END)
  );
}

export function isTradingTime(now: Date): boolean {
  return inTradingHours(cnTradingMinute(now));
}

// 全球股指和商品保持原来的周一至周五刷新时段，不受 A 股节假日影响。
export function isGlobalRefreshTime(now: Date): boolean {
  const { weekday, minutes } = marketClock(now, CN_TIME);
  return weekday !== "Sat" && weekday !== "Sun" && inTradingHours(minutes);
}

// 稳定交易时间 9:32-11:29 13:01-14:55
export function isStableTradeTime(now: Date): boolean {
  const minutes = cnTradingMinute(now);
  return (
    inRange(minutes, TIME_MORNING_STABLE_START, TIME_MORNING_STABLE_END) ||
    inRange(minutes, TIME_AFTERNOON_STABLE_START, TIME_AFTERNOON_STABLE_END)
  );
}

// 早盘集合竞价 9:15-9:25
export function isMorningAuctionTime(now: Date): boolean {
  return inRange(
    cnTradingMinute(now),
    TIME_MORNING_AUCTION_START,
    TIME_MORNING_AUCTION_END,
  );
}

// 尾盘集合竞价 14:57-15:00
export function isAfternoonAuctionTime(now: Date): boolean {
  return inRange(
    cnTradingMinute(now),
    TIME_AFTERNOON_AUCTION_START,
    TIME_AFTERNOON_END,
  );
}

// 格式化分钟数为 HH:MM
function formatMinute(minutes: number): string {
  const h = String(Math.floor(minutes / 60)).padStart(2, "0");
  const m = String(minutes % 60).padStart(2, "0");
  return `${h}:${m}`;
}

// 本地时间 HH:MM:SS
export function formatClock(now: Date): string {
  const h = String(now.getHours()).padStart(2, "0");
  const m = String(now.getMinutes()).padStart(2, "0");
  const s = String(now.getSeconds()).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

// 取数成功时刻 → 时钟文案；无成功时刻（如失败）退回当前时间
export function formatStamp(
  fetchedAt: number | null,
  now: Date = new Date(),
): string {
  return formatClock(new Date(fetchedAt ?? now));
}

// 本地日期标识（YYYY-MM-DD）
export function formatDateKey(now: Date): string {
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${m}-${d}`;
}

// 生成 A 股完整交易时间槽（242 个）
export function buildTimeSlots(date: string): string[] {
  const slots: string[] = [];
  for (let t = TIME_MORNING_START; t <= TIME_MORNING_END; t++) {
    slots.push(`${date} ${formatMinute(t)}`);
  }
  for (let t = TIME_AFTERNOON_START; t <= TIME_AFTERNOON_END; t++) {
    slots.push(`${date} ${formatMinute(t)}`);
  }
  return slots;
}

// 美股当前时段：夜盘 21:00-次日 4:00，每日 20:00-21:00 维护休市；周五 20:00 收市，周六全天休市
export function getUsSession(now: Date = new Date()): UsSession {
  const { weekday, minutes } = marketClock(now, US_TIME);
  if (weekday === "Sat") return "closed";
  if (weekday === "Sun") {
    return minutes >= TIME_US_OVERNIGHT_START ? "overnight" : "closed";
  }
  if (minutes < TIME_US_PREMARKET_START) return "overnight";
  if (minutes < TIME_US_REGULAR_START) return "pre";
  if (minutes < TIME_US_REGULAR_END) return "open";
  if (minutes < TIME_US_POSTMARKET_END) return "post";
  if (minutes >= TIME_US_OVERNIGHT_START) return "overnight";
  return "closed";
}
