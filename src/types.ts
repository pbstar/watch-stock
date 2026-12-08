// 全局类型定义
import type { MinutePoint } from "./shared/protocol";
import type { StatusBarManager } from "./ui/statusBar";
import type { StockViewProvider } from "./ui/stockView";

export type PriceType = "up" | "down" | "none" | "err";

// 应用状态
export interface AppState {
  statusBar: StatusBarManager;
  stockView: StockViewProvider;
  refreshTimer: NodeJS.Timeout | null;
}

export type AlarmCondition = "above" | "below";

// 状态栏列表/闹钟检查/封单计算共用的轻量行情结构
export interface Stock {
  name: string;
  code: string;
  current: string;
  changeValue: string;
  changePercent: string;
  amount: number;
  isETF: boolean;
  dateTime: string;
  buy1Volume?: number;
  sell1Volume?: number;
  buy1Price?: number;
  sell1Price?: number;
  marketCap?: number;
  // 以下 calculateLockInfo 后注入
  priceType?: PriceType;
  lockAmount?: number;
}

// 股票面板展开详情的完整行情（腾讯源）
export interface StockQuote {
  name: string;
  code: string;
  current: string;
  close: string;
  open: string;
  volume: number;
  changeValue: string;
  changePercent: string;
  high: string;
  low: string;
  amount: number;
  turnoverRatio: string;
  pe: number;
  totalMarket: number;
  volumeRatio: string;
  isETF: boolean;
  dateTime: string;
}

// 涨跌排行条目（新浪行情中心，全市场按涨跌幅取头部）
export interface RankItem {
  code: string; // 带市场前缀，如 sh600519
  name: string;
  current: string;
  changeValue: string;
  changePercent: string;
}

// 资金榜条目（新浪资金流向，全市场按净流入额取头部）
export interface MoneyFlowItem {
  code: string; // 带市场前缀，如 sh600519
  name: string;
  current: string;
  changePercent: string;
  netAmount: number; // 净流入额（元），负数为净流出
  netRatio: string; // 净额占成交额比（%）
}

// 分时数据点定义在消息协议中，两端共用
export type { MinutePoint };

// 单日分时：按完整交易时间槽填充，供图表与同刻对比使用
export interface MinuteDay {
  date: string;
  points: MinutePoint[];
}

export interface Alarm {
  id: string;
  stockCode: string;
  targetPrice: number;
  condition: AlarmCondition;
}

export interface LockInfo {
  priceType: PriceType;
  lockAmount: number;
}

// 代码 + 名称的配置项：行业板块与全球经济数据共用
export interface CodeNameConfig {
  code: string;
  name: string;
}

// 全球经济数据的前一日涨跌（%）
export interface GlobalPrevChange {
  code: string;
  changePercent: number;
}

// sendMsg 选项
export interface SendMsgOptions {
  type?: "info" | "warning" | "error"; // 消息类型
}
