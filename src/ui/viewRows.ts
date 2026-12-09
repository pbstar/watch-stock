// 面板列表行构造：把行情与榜单条目转成 webview 直接渲染的行
import { formatAmount, formatMoney, signed } from "../shared/format";
import { isLockState } from "../utils/stock";
import type { MoneyFlowItem, Stock } from "../types";
import type { FlowRowItem, GlobalRowItem, RowItem } from "../shared/protocol";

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

// 自选/大盘行情行：名称可被大盘短名覆盖，封单仅涨跌停时显示
export function toRow(stock: Stock, name = stock.name): RowItem {
  const locked = isLockState(stock.priceType) && (stock.lockAmount ?? 0) > 0;
  return quoteRow(
    { ...stock, name },
    locked ? `封 ${formatAmount(stock.lockAmount ?? 0)}` : "",
  );
}

// 全球行情行：缺少行情时保留占位，名称以配置为准；只有商品展示昨日涨跌
export function toGlobalRow(
  name: string,
  stock: Stock | undefined,
  prevChange?: number,
): GlobalRowItem {
  return {
    name,
    current: stock?.current ?? "-",
    changePercent: stock?.changePercent ?? "",
    prev:
      prevChange === undefined
        ? ""
        : `昨 ${signed(prevChange.toFixed(2), "%")}`,
  };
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
