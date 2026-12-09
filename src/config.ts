// VS Code 配置统一访问入口
import * as vscode from "vscode";
import { isValidStockCode, type StockSortType } from "./utils/stock";
import type { Alarm } from "./types";

const SECTION = "watch-stock";

// 配置项类型
export interface ConfigShape {
  stocks: string[];
  maxDisplayCount: number;
  showMiniName: boolean;
  stockMiniNames: Record<string, string>;
  showChangeValue: boolean;
  priceAlarms: Alarm[];
  enableLockTip: boolean;
  enableLargeTip: boolean;
  showLockCount: boolean;
  enableColorful: boolean;
  stockSortType: StockSortType;
}

const DEFAULTS: ConfigShape = {
  stocks: ["sh000001"],
  maxDisplayCount: 5,
  showMiniName: false,
  stockMiniNames: {},
  showChangeValue: false,
  priceAlarms: [],
  enableLockTip: false,
  enableLargeTip: false,
  showLockCount: false,
  enableColorful: false,
  stockSortType: "custom",
};

function raw(): vscode.WorkspaceConfiguration {
  return vscode.workspace.getConfiguration(SECTION);
}

function read<K extends keyof ConfigShape>(key: K): ConfigShape[K] {
  return raw().get<ConfigShape[K]>(key, DEFAULTS[key]);
}

// 过滤非法代码、去重并统一转小写：与行情源返回的代码、闹钟存储的代码保持一致
function sanitizeStocks(codes: string[]): string[] {
  const valid = codes.filter((c) => isValidStockCode(c));
  return [...new Set(valid.map((c) => c.toLowerCase()))];
}

// 已有工作区自选时继续写工作区；仅有默认值时沿用全局自选。
async function writeStocks(stocks: string[]): Promise<void> {
  const settings = raw();
  const overridden = settings.inspect<string[]>("stocks")?.workspaceValue !== undefined;
  const target = overridden
    ? vscode.ConfigurationTarget.Workspace
    : vscode.ConfigurationTarget.Global;
  await settings.update("stocks", stocks, target);
}

// 统一配置访问入口
export const config = {
  // 已校验过格式的股票代码列表
  getStocks(): string[] {
    return sanitizeStocks(read("stocks"));
  },
  // 手写配置可能带大写或非法代码，规范化后回写（读路径每 5 秒调一次，不适合写配置）
  async normalizeStocks(): Promise<void> {
    const stored = read("stocks");
    const valid = sanitizeStocks(stored);
    const changed =
      valid.length !== stored.length || valid.some((c, i) => c !== stored[i]);
    if (!changed) return;
    try {
      await writeStocks(valid);
    } catch (e) {
      console.error("[watch-stock] 股票列表规范化回写失败:", e);
    }
  },
  saveStocks: writeStocks,
  getMaxDisplayCount: () => read("maxDisplayCount"),
  getShowMiniName: () => read("showMiniName"),
  getStockMiniNames: () => read("stockMiniNames"),
  getShowChangeValue: () => read("showChangeValue"),
  getEnableLockTip: () => read("enableLockTip"),
  getEnableLargeTip: () => read("enableLargeTip"),
  getShowLockCount: () => read("showLockCount"),
  getEnableColorful: () => read("enableColorful"),
  getStockSortType: () => read("stockSortType"),
  getAlarms: () => read("priceAlarms"),
  async saveAlarms(alarms: Alarm[]): Promise<void> {
    await raw().update(
      "priceAlarms",
      alarms,
      vscode.ConfigurationTarget.Global,
    );
  },
};

// 是否需要刷新：忽略闹钟列表变化，避免 checkAlarms 刷新中写配置引起连锁刷新
export function affectsRefresh(e: vscode.ConfigurationChangeEvent): boolean {
  return (Object.keys(DEFAULTS) as (keyof ConfigShape)[])
    .filter((key) => key !== "priceAlarms")
    .some((key) => e.affectsConfiguration(`${SECTION}.${key}`));
}
