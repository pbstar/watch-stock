// 面板列表行构造：把行情与榜单条目转成 webview 直接渲染的行
import { formatAmount, formatMoney, signed } from "../shared/format";
import { isLockState } from "../utils/stock";
import type { MoneyFlowItem, Stock } from "../types";
import type { FlowRowItem, RowItem } from "../shared/protocol";

// 逐字段取值而非展开源对象：Stock 还带五档、成交额等面板用不到的字段
export function quoteRow(base: Omit<RowItem, "tail">, tail = ""): RowItem {
  return {
    code: base.code,
    name: base.name,
    current: base.current,
    changePercent: base.changePercent,
    changeValue: base.changeValue,
    tail,
  };
}

// 自选/指数行情行：面板空间充足，始终显示全称，封单仅涨跌停时显示
export function toRow(stock: Stock): RowItem {
  const locked = isLockState(stock.priceType) && (stock.lockAmount ?? 0) > 0;
  return quoteRow(
    stock,
    locked ? `封 ${formatAmount(stock.lockAmount ?? 0)}` : "",
  );
}

// 全球行情行：没有详细指标与分时，不提供点击展开；行尾展示昨日涨跌
export function toGlobalRow(stock: Stock, prevChange?: number): RowItem {
  const tail =
    prevChange === undefined ? "" : `昨 ${signed(prevChange.toFixed(2), "%")}`;
  return { ...quoteRow(stock, tail), expandable: false };
}

// 资金榜行：净额按进出方向着色，末列补占成交额比，弥补榜单看不出强弱
export function toFlowRow(item: MoneyFlowItem): FlowRowItem {
  return {
    code: item.code,
    name: item.name,
    current: item.current,
    changePercent: item.changePercent,
    netAmount: (item.netAmount > 0 ? "+" : "") + formatMoney(item.netAmount),
    netDir: item.netAmount >= 0 ? "up" : "dn",
    netRatio: `占 ${item.netRatio}%`,
  };
}
