// 行情数据刷新与定时器调度
import type { Memento } from "vscode";
import { config } from "./config";
import { getStockList, clearMarketCache } from "./services/marketApi";
import {
  calculateLockInfo,
  checkLockTip,
  clearLockTipCache,
} from "./managers/lockManager";
import { checkLargeTip, clearLargeTipCache } from "./managers/largeManager";
import { checkAlarms } from "./managers/alarmManager";
import {
  cnDateKey,
  isTradingTime,
  isMorningAuctionTime,
  isAfternoonAuctionTime,
  isStableTradeTime,
} from "./utils/time";
import { refreshTradingCalendar } from "./utils/tradingCalendar";
import { sortStockInfos } from "./utils/stock";
import type { AppState, Stock } from "./types";

// 刷新间隔 5 秒
const REFRESH_INTERVAL = 5000;
// 配置变更刷新防抖：一次操作连续写多个配置项只刷新一次
const SCHEDULE_DELAY = 200;

let scheduleTimer: ReturnType<typeof setTimeout> | null = null;

// 上次刷新日期（YYYY-MM-DD），用于跨交易日清理监控缓存
let lastTradeDate = "";

// 刷新链路入口：兜底所有异常，避免 unhandled rejection、避免单次失败中断后续轮询
export async function refreshData(
  state: AppState,
  now?: Date,
  isAuto?: boolean,
): Promise<void> {
  try {
    await doRefreshData(state, now ?? new Date(), isAuto);
  } catch (e) {
    console.error("[watch-stock] 刷新行情数据失败:", e);
  }
}

// 跨交易日时清空封单/大单监控缓存与接口缓存，避免隔日首帧用昨日快照误报异动
function clearDailyCaches(now: Date): void {
  const tradeDate = cnDateKey(now);
  if (tradeDate === lastTradeDate) return;
  lastTradeDate = tradeDate;
  clearMarketCache();
  clearLockTipCache();
  clearLargeTipCache();
}

// 休市时仍可手动查看行情，避免用收盘价触发提醒。
async function checkAlerts(stocks: Stock[], isAuto?: boolean): Promise<void> {
  const now = new Date();
  if (!stocks.length || !isTradingTime(now)) return;
  await checkAlarms(stocks);
  if (!isAuto || isMorningAuctionTime(now) || isAfternoonAuctionTime(now)) return;
  if (config.getEnableLockTip()) checkLockTip(stocks);
  if (config.getEnableLargeTip() && isStableTradeTime(now)) {
    checkLargeTip(stocks);
  }
}

// 拉取数据 -> 计算封单 -> 触发闹钟 -> 推送股票面板 -> 渲染状态栏
async function doRefreshData(
  state: AppState,
  now: Date,
  isAuto?: boolean,
): Promise<void> {
  clearDailyCaches(now);

  const stocks = config.getStocks();
  // 数据源按时段自动选择（集合竞价切腾讯简版），顶栏时间取真实取数时刻
  const result = await getStockList(stocks);
  const stockInfos = result.data;

  for (const stock of stockInfos) {
    Object.assign(stock, calculateLockInfo(stock));
  }
  sortStockInfos(stockInfos, config.getStockSortType());

  await checkAlerts(stockInfos, isAuto);

  state.stockView.onMainTick(stockInfos, now, result.fetchedAt);
  if (state.statusBar.visible) {
    state.statusBar.render(stocks, stockInfos);
  } else {
    state.statusBar.setHidden();
  }
}

// 判断是否有监控需求（闹钟/封单/大单），有则即使状态栏隐藏也要拉数据
function hasMonitoringNeeds(): boolean {
  return (
    config.getAlarms().length > 0 ||
    config.getEnableLockTip() ||
    config.getEnableLargeTip()
  );
}

// 防抖刷新，配置变更等非紧急场景使用
export function scheduleRefresh(state: AppState): void {
  if (scheduleTimer) clearTimeout(scheduleTimer);
  scheduleTimer = setTimeout(() => {
    scheduleTimer = null;
    void refreshData(state);
  }, SCHEDULE_DELAY);
}

// 立即刷新一次并启动定时器
export function startRefreshTimer(state: AppState, storage: Memento): void {
  void refreshTradingCalendar(storage, cnDateKey(new Date()));
  void refreshData(state);
  state.refreshTimer = setInterval(() => {
    const now = new Date();
    void refreshTradingCalendar(storage, cnDateKey(now));
    if (!isTradingTime(now)) {
      state.stockView.onOffHoursTick(now);
      return;
    }
    // 状态栏隐藏、股票面板不可见且无监控需求时，跳过本次数据拉取
    if (
      !state.statusBar.visible &&
      !state.stockView.visible &&
      !hasMonitoringNeeds()
    ) {
      state.statusBar.setHidden();
      return;
    }
    void refreshData(state, now, true);
  }, REFRESH_INTERVAL);
}

// 停止定时器（含防抖定时器）
export function stopRefreshTimer(state: AppState): void {
  if (state.refreshTimer) {
    clearInterval(state.refreshTimer);
    state.refreshTimer = null;
  }
  if (scheduleTimer) {
    clearTimeout(scheduleTimer);
    scheduleTimer = null;
  }
}
