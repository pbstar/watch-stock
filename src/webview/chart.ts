// 左侧分时，右侧成交量与实时额比；各图共用交易分钟槽位。
import type { MinutePoint } from "../shared/protocol";
import { formatMoney, formatVolume, signed } from "../shared/format";

const PRICE_H = 100;
const WIDTH = 300;
const VOL_H = 42;
const RATIO_H = 42;

// 各图表容器当前的鼠标横坐标（未悬停为 undefined），用于重画后恢复游标与读数
const hoverX = new WeakMap<HTMLElement, number>();

interface ChartCtx {
  data: MinutePoint[];
  preClose: number;
  dec: number;
  width: number;
}

// 累计值 → 每分钟增量：成交量（手）与成交额（元）共用
function minuteDeltas(
  data: MinutePoint[],
  pick: (d: MinutePoint) => number | null,
): number[] {
  let prev = 0;
  return data.map((d) => {
    const cur = pick(d);
    if (cur == null) return 0;
    const v = Math.max(0, cur - prev);
    prev = cur;
    return v;
  });
}

function xOf(ctx: ChartCtx, i: number): number {
  return (i / Math.max(ctx.data.length - 1, 1)) * ctx.width;
}

// 分钟点上的分时均价（当日累计成交额 ÷ 累计成交量，手折股）；无量时为空
function avgOf(d: MinutePoint): number | null {
  if (d.volume == null || d.amount == null || d.volume <= 0) return null;
  const v = d.amount / (d.volume * 100);
  return v > 0 ? v : null;
}

// 均价是否与价格同量纲：取最后一个有效均价与最新价对比，指数会相差数量级
function avgComparable(data: MinutePoint[], prices: number[]): boolean {
  let avg: number | null = null;
  for (let i = data.length - 1; i >= 0; i--) {
    avg = avgOf(data[i]);
    if (avg != null) break;
  }
  const price = prices[prices.length - 1];
  return avg != null && avg > price * 0.2 && avg < price * 5;
}

// 折线路径（遇 null 断开），价格与均价共用
function linePath(
  ctx: ChartCtx,
  values: (number | null)[],
  yOf: (v: number) => number,
): string {
  let path = "";
  let pen = "M";
  values.forEach((v, i) => {
    if (v == null) {
      pen = "M";
      return;
    }
    path += `${pen}${xOf(ctx, i).toFixed(1)},${yOf(v).toFixed(1)}`;
    pen = "L";
  });
  return path;
}

// 短侧至少为长侧的 1/4，即昨收线上下各占至少 1/5 图高。
function makeYOf(preClose: number, prices: number[]): (p: number) => number {
  const rise = (Math.max(preClose, ...prices) - preClose) * 1.1;
  const fall = (preClose - Math.min(preClose, ...prices)) * 1.1;
  const above = Math.max(rise, fall / 4);
  const below = Math.max(fall, rise / 4);
  const span = Math.max(above + below, preClose * 0.01);
  // 横盘时把补足 1% 所需的空间平分到两端。
  const extra = (span - (above + below)) / 2;
  return (p) => ((above + extra - (p - preClose)) / span) * PRICE_H;
}

// 成交量柱：按分钟涨跌区分，颜色/透明度由样式类控制（CSP 禁止内联 style）
function volumeBars(ctx: ChartCtx, vols: number[]): string {
  const max = Math.max(...vols, 1);
  const barW = Math.max(1, (ctx.width / ctx.data.length) * 0.7);
  return ctx.data
    .map((d, i) => {
      if (!vols[i]) return "";
      const prev = ctx.data[i - 1]?.price ?? d.price ?? 0;
      const up = (d.price ?? 0) >= prev;
      const h = Math.max(1, (vols[i] / max) * VOL_H);
      const y = VOL_H - h;
      return `<rect class="${up ? "vol-up" : "vol-dn"}" x="${(xOf(ctx, i) - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}"/>`;
    })
    .join("");
}

// 悬停时刻的说明文本
function hoverText(
  ctx: ChartCtx,
  i: number,
  vols: number[],
  amounts: number[],
  withAvg: boolean,
): string {
  const d = ctx.data[i];
  const t = d.time.slice(-5);
  if (d.price == null) return `${t} -`;
  const pct = ((d.price - ctx.preClose) / ctx.preClose) * 100;
  const avg = withAvg ? avgOf(d) : null;
  const avgText = avg == null ? "" : ` 均${avg.toFixed(ctx.dec)}`;
  const ratio = d.realtimeAmountRatio == null ? "-" : `${d.realtimeAmountRatio.toFixed(2)}×`;
  return `${t} ${d.price.toFixed(ctx.dec)} ${signed(pct.toFixed(2), "%")}${avgText} 量${formatVolume(vols[i])} 额${formatMoney(amounts[i])} 实时额比${ratio}`;
}

function svg(label: string, height: number, body: string): string {
  return `<svg width="${WIDTH}" height="${height}" aria-label="${label}">${body}</svg>`;
}

function priceChart(
  ctx: ChartCtx,
  y: (v: number) => number,
  withAvg: boolean,
  up: boolean,
): string {
  const path = linePath(ctx, ctx.data.map((d) => d.price), y);
  const avg = withAvg ? linePath(ctx, ctx.data.map(avgOf), y) : "";
  const closeY = y(ctx.preClose);
  return svg("分时价格", PRICE_H, `
    <line class="pre-close" x2="${WIDTH}" y1="${closeY}" y2="${closeY}"/>
    <path class="${up ? "line-up" : "line-dn"}" d="${path}"/>
    <path class="avg-line" d="${avg}"/>
    <circle class="minute-dot" r="2" visibility="hidden"/>`);
}

function ratioChart(ctx: ChartCtx) {
  const values = ctx.data.map((p) => p.realtimeAmountRatio ?? null);
  const valid = values.filter((v): v is number => v != null);
  if (!valid.length) return { body: "", y: () => 0 };
  const low = Math.min(0.95, ...valid);
  const high = Math.max(1.05, ...valid);
  const y = (v: number) => 4 + ((high - v) / (high - low)) * (RATIO_H - 8);
  const body = svg("实时额比", RATIO_H, `
    <line class="pre-close" x2="${WIDTH}" y1="${y(1)}" y2="${y(1)}"/>
    <path class="ratio-line" d="${linePath(ctx, values, y)}"/>
    <circle class="minute-dot" r="2" visibility="hidden"/>`);
  return { body, y };
}

function column(body: string): string {
  return `<div class="chart-column">${body}<div class="cursor"></div></div>`;
}

export function renderChart(
  el: HTMLElement,
  data: MinutePoint[],
  preClose: number,
  dec: number,
  onHover: (text: string | null) => void,
): void {
  const prices = data.flatMap((d) => (d.price == null ? [] : [d.price]));
  if (!prices.length || !preClose) {
    el.innerHTML = '<div class="dim">暂无分时</div>';
    hoverX.delete(el);
    onHover(null);
    return;
  }
  const ctx: ChartCtx = { data, preClose, dec, width: WIDTH };
  drawCharts(el, ctx, prices, onHover);
}

function drawCharts(
  el: HTMLElement,
  ctx: ChartCtx,
  prices: number[],
  onHover: (text: string | null) => void,
): void {
  const { data, preClose } = ctx;
  const vols = minuteDeltas(data, (d) => d.volume);
  const amounts = minuteDeltas(data, (d) => d.amount);
  const withAvg = avgComparable(data, prices);
  const priceY = makeYOf(preClose, prices);
  const ratio = ratioChart(ctx);
  const right = svg("分钟成交量", VOL_H, volumeBars(ctx, vols)) + ratio.body;
  const price = priceChart(ctx, priceY, withAvg, prices[prices.length - 1] >= preClose);
  el.innerHTML = column(price) + column(right);
  const [priceDot, ratioDot] = el.querySelectorAll<SVGCircleElement>(".minute-dot");
  bindHover(el, ctx, (i) => {
    const point = i == null ? undefined : data[i];
    const x = i == null ? 0 : xOf(ctx, i);
    moveDot(priceDot, x, point?.price, priceY);
    moveDot(ratioDot, x, point?.realtimeAmountRatio, ratio.y);
    onHover(i == null ? null : hoverText(ctx, i, vols, amounts, withAvg));
  });
}

function moveDot(
  dot: SVGCircleElement | undefined,
  x: number,
  value: number | null | undefined,
  y: (v: number) => number,
): void {
  if (!dot) return;
  dot.setAttribute("visibility", value == null ? "hidden" : "visible");
  if (value == null) return;
  dot.setAttribute("cx", String(x));
  dot.setAttribute("cy", String(y(value)));
}

function bindHover(el: HTMLElement, ctx: ChartCtx, read: (i: number | null) => void): void {
  const cursors = el.querySelectorAll<HTMLElement>(".cursor");
  const show = (x: number) => {
    const last = ctx.data.length - 1;
    const i = Math.max(0, Math.min(last, Math.round(x / ctx.width * last)));
    for (const cursor of cursors) {
      cursor.style.left = `${xOf(ctx, i)}px`;
      cursor.style.display = "block";
    }
    read(i);
  };
  for (const col of el.querySelectorAll<HTMLElement>(".chart-column")) {
    col.onmousemove = (e) => {
      const x = e.clientX - col.getBoundingClientRect().left;
      hoverX.set(el, x);
      show(x);
    };
    col.onmouseleave = () => {
      hoverX.delete(el);
      for (const cursor of cursors) cursor.style.display = "none";
      read(null);
    };
  }
  const x = hoverX.get(el);
  if (x !== undefined) show(x);
}
