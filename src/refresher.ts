// 行情数据刷新与定时器调度
import { config, getIsVisible } from "./config";
import { getStockList, clearMarketCache } from "./services/marketApi";
import {
  calculateLockInfo,
  checkLockTip,
  clearLockTipCache,
} from "./managers/lockManager";
import { checkLargeTip, clearLargeTipCache } from "./managers/largeManager";
import { checkAlarms } from "./managers/alarmManager";
import {
  formatDateKey,
  getUsSession,
  isTradingTime,
  isMorningAuctionTime,
  isAfternoonAuctionTime,
  isStableTradeTime,
} from "./utils/time";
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
  const tradeDate = formatDateKey(now);
  if (tradeDate === lastTradeDate) return;
  lastTradeDate = tradeDate;
  clearMarketCache();
  clearLockTipCache();
  clearLargeTipCache();
}

// 异动监控：封单任何时候都判，大单只在稳定交易时段判（集合竞价的价格跳动没有买卖含义）
function checkAbnormalTips(stockInfos: Stock[], now: Date): void {
  if (config.getEnableLockTip()) checkLockTip(stockInfos);
  if (config.getEnableLargeTip() && isStableTradeTime(now)) {
    checkLargeTip(stockInfos);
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
  // 数据源由 getStockList 按当前时段选择，集合竞价会自动切到腾讯简版；
  // fetchedAt 是数据真实的取数成功时刻，面板顶栏按它显示
  const result =
    stocks.length > 0
      ? await getStockList(stocks)
      : { data: [] as Stock[], fetchedAt: null };
  const stockInfos = result.data;

  for (const stock of stockInfos) {
    Object.assign(stock, calculateLockInfo(stock));
  }
  sortStockInfos(stockInfos, config.getStockSortType());

  if (stockInfos.length > 0) {
    await checkAlarms(stockInfos);
  }
  if (isAuto && !isMorningAuctionTime(now) && !isAfternoonAuctionTime(now)) {
    checkAbnormalTips(stockInfos, now);
  }

  state.stockView.onMainTick(stockInfos, now, result.fetchedAt);
  if (getIsVisible(state, now)) {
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
export function startRefreshTimer(state: AppState): void {
  void refreshData(state);
  state.refreshTimer = setInterval(() => {
    const now = new Date();
    if (!isTradingTime(now)) {
      if (config.getAutoHideByMarket() && state.userForced === null) {
        state.statusBar.setHidden();
      }
      // 美股盘前 / 盘中 / 盘后仍在交易，可见的板块页跟随刷新
      if (getUsSession(now) !== "closed") state.stockView.onOffHoursTick(now);
      return;
    }
    // 状态栏隐藏、股票面板不可见且无监控需求时，跳过本次数据拉取
    if (
      !getIsVisible(state, now) &&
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
