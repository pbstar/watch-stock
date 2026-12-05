// 列表单元格：行情行与资金行共用前 5 列，各自只写尾列
import type { BaseRow, FlowRowItem, RowItem } from "../shared/protocol";
import { dirClass, esc, signed } from "../shared/format";

// 列表与板块共用的空状态
export const EMPTY_HTML = '<div class="empty">暂无数据</div>';

// 数值单元格：统一右对齐；板块页的 A / 美 标签由样式贴列左
export function numCell(text: string, cls: string): string {
  return `<span class="num ${cls}">${esc(text)}</span>`;
}

// 标记、代码、名称、现价、涨跌幅
function baseCells(row: BaseRow, marker: string): string {
  const cls = dirClass(row.changePercent);
  return `<span class="dim">${marker}</span>
    <span class="dim">${esc(row.code)}</span>
    <span class="name">${esc(row.name)}</span>
    ${numCell(row.current, cls)}
    ${numCell(signed(row.changePercent, "%"), cls)}`;
}

// 行情行单元格：涨跌额 + 行尾文案（封单或昨日涨跌）
export function quoteCells(s: RowItem, marker: string): string {
  const cls = dirClass(s.changePercent);
  return `${baseCells(s, marker)}
    ${numCell(signed(s.changeValue), cls)}
    <span class="dim tail">${esc(s.tail)}</span>`;
}

// 资金行尾列：净额按进出方向着色，末列补净额占成交额比
export function flowCells(s: FlowRowItem, marker: string): string {
  return `${baseCells(s, marker)}
    ${numCell(s.netAmount, s.netDir)}
    <span class="dim tail">${esc(s.netRatio)}</span>`;
}
