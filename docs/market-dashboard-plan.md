# 看盘面板 2.8 方案：新增大盘、原指数改全球

> 状态：待评审，暂未改代码。本文只描述方案与改动点，评审通过后再实施。

## 1. 目标

1. 标签顺序调整为：**自选 → 大盘 → 板块 → 全球 → 排行**
   - 新增「大盘」，放在「自选」与「板块」之间
   - 原「指数」挪到「板块」之后，并更名
2. 新「大盘」标签：
   - 展示上证、深证、创业、科创、北证五个指数的涨跌
   - 展示全市场按涨幅区间分布的标的数量
   - 补充市场概览：成交额、中位数涨跌幅
3. 原「指数」标签：
   - 移除上深创科北五个指数（迁到「大盘」）
   - 更名为更贴切的名称，建议 **「全球」**
   - 在原有原油/黄金/白银/恐慌指数基础上，补充全球股指与更多商品

## 2. 现状梳理

- 面板标签定义在 [viewHtml.ts](../src/ui/viewHtml.ts:25)，当前为 `自选 / 指数 / 板块 / 排行`。
- 标签类型 `Tab` 与列表键 `ListKey` 定义在 [protocol.ts](../src/shared/protocol.ts:3)，当前为 `"mine" | "index" | "sector" | "rank"`。
- 「指数」取数在 [panelData.ts](../src/ui/panelData.ts:40) `loadIndex()`：
  - 五个 A 股指数走 `getStockList(INDEX_CODES)`
  - 全球商品走 `getGlobalList()`，昨日涨跌走 `getGlobalPrevChanges()`
- 各列表自带取数时刻，切标签时只刷新当前列表；排行/资金榜按缓存 TTL 控制刷新周期。

## 3. 新标签结构

| 顺序 | 标签 | 内容 |
| --- | --- | --- |
| 1 | 自选 | 不变 |
| 2 | 大盘（新） | 五大指数 + 涨跌分布 + 市场概览 |
| 3 | 板块 | 不变 |
| 4 | 全球（原「指数」） | 全球股指、商品 |
| 5 | 排行 | 不变 |

标签栏示意：

```
自选  大盘  板块  全球  排行                   20:01:12  ↻
```

## 4. 大盘标签设计

### 4.1 页面布局

```
上证 3639.59 +1.08% ▸   深证 10768.18 +1.59% ▸   创业 2335.84 +1.51% ▸   科创 1542.65 +3.70% ▸   北证 825.70 +3.75% ▸

（点击任一项：该项 ▸ 变 ▾，详情区展开在整行下方；点另一项则收起原详情、展开新详情）

全市场成交额 1.57万亿（昨 1.59万亿）   中位涨幅 +1.86%

涨跌分布
≥7% 393  3~7% 2862  0~3% 1979  平 36  0~-3% 246  -3~-7% 37  ≤-7% 29
```

- 五个指数统一使用短名：上证、深证、创业、科创、北证；其中「科创」取科创综指 `sh000680`（全科创板），替代原科创 50。
- 五个指数横向单行排列，每项只显示名称、现价、涨跌幅，右侧放展开图标（`▸` / `▾`）。
- 手风琴式展开：同一时刻只展开一个，点击已展开项收起，点击其他项自动收起原详情并展开新项。
- 详情区（指标 + 分时图）固定展开在五个指数整行下方，不挤占单行布局；取数沿用现有腾讯详情与分时。
- 涨跌分布标题独占一行，七个分桶在下一行紧凑排列，不画长条；彩色模式下按涨跌给数量着色，面板过窄时允许横向滚动、不换行。
- 概览与分布同屏展示，不再单独切子标签。

### 4.2 分桶口径

按 `changepercent` 分为 7 档：

| 档位 | 标签 |
| --- | --- |
| ≥ 7% | `≥7%` |
| 3% ~ 7% | `3~7%` |
| 0% ~ 3% | `0~3%` |
| 0 | `平` |
| -3% ~ 0% | `0~-3%` |
| -7% ~ -3% | `-3~-7%` |
| ≤ -7% | `≤-7%` |

- 剔除现价 ≤ 0 的无效行；停牌或未成交按「平」计入。
- 按 7 档实现；若后续需要更细，可再拆出 5~7、1~3 等档位。

### 4.3 数据来源（已实测）

新浪行情中心全市场快照：

```
https://vip.stock.finance.sina.com.cn/quotes_service/api/json_v2.php
  /Market_Center.getHQNodeDataSimple
  ?page=1&num=6000&sort=symbol&asc=1&node=hs_a&symbol=
```

实测结果：

- 一次返回 **5582 条** A 股（含北交所），字段含 `symbol / name / trade / settlement / changepercent / amount`。
- 响应约 **1.5MB**，耗时约 **1.3 秒**，在现有 10 秒请求超时内。
- `node=hs_a` 只含股票，不含 ETF，符合涨跌分布口径。
- 不需要逐页请求；一次取回后本地聚合。

腾讯侧暂未找到稳定可用的同类「涨跌分布」接口，本次仍以新浪为准。

### 4.4 成交额与昨日对比

腾讯指数日线 `newfqkline`（`param=<code>,day,,,3,qfq`）的日线数组第 9 位为成交额（万元），实测可取到今日与上一交易日：

| 指数 | 今日 | 上一交易日 |
| --- | --- | --- |
| 上证 `sh000001` | 7431 亿 | 7332 亿 |
| 深证 `sz399001` | 8146 亿 | 8411 亿 |
| 北证 `bj899050` | 110 亿 | 109 亿 |
| 合计 | 1.57 万亿 | 1.59 万亿 |

- 今日成交额直接取大盘指数行情里的 `amount`（上证 + 深证 + 北证 50），复用已有行情请求，**不新增接口**。
- 昨日成交额需要腾讯日线接口，每个指数一个请求，共 **3 个请求/天**；按交易日缓存，当天只取一次。
- 展示为 `全市场成交额 1.57万亿（昨 1.59万亿）`，需要时可在后面补 `较昨 -0.9%`。
- 指数成交额含 B 股，与快照 A 股口径相差约 0.04%，不影响展示。
- 盘前今日成交额为空时显示 `-`，昨日取最近一根已完成日线。
- 三个日线请求响应很小，且只在「大盘」可见时发生。

### 4.5 统计项

| 指标 | 计算方式 |
| --- | --- |
| 全市场成交额 | 今日取指数行情 `amount` 求和；昨日取腾讯日线，按交易日缓存 |
| 中位涨跌幅 | 全部涨跌幅排序后取中位数，保留 2 位小数 |
| 分布 | 按 4.2 分桶计数 |

### 4.6 刷新与缓存

- 五大指数：复用现有行情链路，跟随主循环 5 秒刷新。
- 涨跌分布：新增 `BREADTH_CACHE_TTL = 60_000`，60 秒内命中缓存。
  - 只有「大盘」标签可见时才会取全量快照，其他标签不产生这份流量。
  - 手动刷新按钮会清空缓存并强制重取。
  - 1.5MB / 60 秒仅在盯大盘时产生；如果觉得流量偏大，可改为 120 秒或「打开时取一次 + 手动刷新」（见「待确认」）。
- 顶栏时间统一取五个指数与涨跌分布中较早的取数时刻（通常为分布快照时间），不再单独显示分布时间；分布取数失败时沿用上一次成功时刻，不用当前时间兜底。
- 成交额：今日随五个指数行情刷新，无额外请求；昨日 3 个日线请求按交易日缓存，当天只取一次。
- 分布取数失败时保留上一次成功数据，不用空结果覆盖；指数部分照常刷新。

## 5. 全球标签设计

### 5.1 名称

标签名确定为 **「全球」**。

### 5.2 页面布局

两列分组，各 7 项：

```
全球股指                              商品
道琼斯      46247.29  +0.65%          布伦特原油   90.46  -0.32%  昨 +1.34%
纳斯达克    22484.07  +0.44%          纽约原油     81.98  -0.37%  昨 +1.29%
恒生指数    22552.78  +0.90%          纽约黄金   3783.20  -0.37%  昨 -0.58%
日经 225    44946.64  -0.90%          纽约白银     45.12  -0.52%  昨 -0.52%
伦敦富时     9284.83  +0.77%          美铜        562.01  +1.33%  昨 —
台湾加权    38370.61  -1.56%          美国天然气    3.58  +3.02%  昨 —
首尔综合     5268.09  -1.13%          恐慌指数     21.60  +3.35%  昨 -4.30%
```

- 每项只显示名称、现价、涨跌幅；商品行尾带「昨 x%」，股指留空。
- 不显示代码列与涨跌额列，也不提供点击展开。
- 面板过窄时退化为上下两组单列，每项字段不变。

### 5.3 内容清单

左列全球股指、右列商品：

| 分组 | 名称 | 新浪代码 | 小数位 |
| --- | --- | --- | --- |
| 股指 | 道琼斯 | `int_dji` | 2 |
| 股指 | 纳斯达克 | `int_nasdaq` | 2 |
| 股指 | 恒生指数 | `int_hangseng` | 2 |
| 股指 | 日经 225 | `int_nikkei` | 2 |
| 股指 | 伦敦富时 | `int_ftse` | 2 |
| 股指 | 台湾加权 | `znb_TWJQ` | 2 |
| 股指 | 首尔综合 | `znb_KOSPI` | 2 |
| 商品 | 布伦特原油 | `hf_OIL` | 2 |
| 商品 | 纽约原油 | `hf_CL` | 2 |
| 商品 | 纽约黄金 | `hf_GC` | 2 |
| 商品 | 纽约白银 | `hf_SI` | 2 |
| 商品 | 美铜 | `hf_HG` | 2 |
| 商品 | 美国天然气 | `hf_NG` | 2 |
| 商品 | 恐慌指数 | `hf_VX` | 2 |

说明：

- 以上代码均已实测可用；`int_dax`、`int_cac`、`int_ks11` 等返回空，台韩改用 `znb_` 前缀。
- 全球股指没有现成的「昨日涨跌」字段，行尾留空；商品继续沿用现有日线接口显示「昨 x%」。
- 共 14 行，若嫌长可先去掉「伦敦富时」，保留 13 行。

### 5.4 解析格式

- 全球股指 `int_`：`名称, 现价, 涨跌额, 涨跌幅`
- 台韩等 `znb_`：`[0] 名称、[1] 现价、[2] 涨跌额、[3] 涨跌幅`
- 商品 `hf_`：沿用现有 `[0] 现价、[6] 时间、[7] 昨收、[12] 日期、[13] 名称`

三类代码可在同一次 `hq.sinajs.cn/list=...` 请求中批量取回，按前缀分派解析。

## 6. 代码改动清单

### 6.1 协议与状态

- [protocol.ts](../src/shared/protocol.ts)
  - `Tab`：`"index"` → `"global"`，新增 `"market"`
  - `ListKey`：同上
  - `ToView`：`type: "index"` → `type: "global"`；新增 `type: "market"`
  - 新增 `GlobalRowItem` / `MarketBreadth` / `BreadthBucket` 类型
- [viewState.ts](../src/webview/viewState.ts)
  - `PanelData.index` → `global`，新增 `market`

建议的消息结构：

```ts
interface BreadthBucket {
  label: string;
  count: number;
  dir: "up" | "dn" | "flat";
}

interface MarketBreadth {
  total: number;
  median: string;   // 已带符号，如 +1.86%
  buckets: BreadthBucket[];
}

interface MarketTurnover {
  amount: string;     // 今日，如 1.57万亿
  prevAmount: string; // 昨日，如 1.59万亿
}

interface GlobalRowItem {
  name: string;
  current: string;
  changePercent: string;
  prev: string; // 「昨 x%」，股指为空
}

type ToView =
  | { type: "market"; items: RowItem[]; breadth: MarketBreadth; turnover: MarketTurnover; time: string }
  | { type: "global"; indices: GlobalRowItem[]; commodities: GlobalRowItem[]; time: string }
  | ...;
```

### 6.2 数据源

- 新增 `src/sources/sinaBreadth.ts`
  - `fetchMarketBreadth()`：请求全市场快照，聚合成 `MarketBreadth`
  - 分桶、中位数都在此完成
- 新增 `src/sources/sinaGlobal.ts`（建议）
  - 把现有 `fetchGlobalQuotes` / `fetchGlobalPrevChanges` / `hf_` 解析从 [sina.ts](../src/sources/sina.ts:183) 迁出
  - 扩展 `int_`、`znb_` 解析与小数位配置
  - 迁移理由：`sina.ts` 已 275 行，继续叠加会超过 300 行；拆分后 A 股与全球两条线边界更清晰
- [tencent.ts](../src/sources/tencent.ts)
  - 新增 `fetchPrevIndexAmounts(codes)`：每只指数一个请求，取今日之前最后一根已完成日线的成交额（第 9 位，万元）
- [constants.ts](../src/constants.ts)
  - `INDEX_CODES` 改为带短名的配置（`code / name`），供「大盘」使用
  - 科创一项用 `sh000680`（科创综指），短名「科创」；其余为上证 `sh000001`、深证 `sz399001`、创业 `sz399006`、北证 `bj899050`
  - `GLOBAL_ITEMS` 扩展为含 `code / name / decimals` 的配置
- [marketApi.ts](../src/services/marketApi.ts)
  - 新增 `getMarketBreadth()`，缓存 key `sina:breadth:hs_a`，TTL 60 秒
  - 新增 `getPrevIndexAmounts()`，缓存 key 带交易日，TTL 24 小时
  - `getGlobalList` / `getGlobalPrevChanges` 改从 `sinaGlobal` 导入
- [panelData.ts](../src/ui/panelData.ts)
  - `loadIndex()` 拆为：
    - `loadMarket()`：五大指数 + `getMarketBreadth()` + `getPrevIndexAmounts()`；今日成交额由指数行情 `amount` 求和，`time` 取指数、分布与昨日成交额中较早的取数时刻
    - `loadGlobal()`：全球行情 + 昨日涨跌
  - `loadList()` 路由改为 `market` / `global`

### 6.3 视图层

- [viewHtml.ts](../src/ui/viewHtml.ts)：标签 DOM 顺序与文案更新
- 新增 `src/webview/market.ts`
  - `renderMarket(el, data, open)`：
    - 指数区按单行五列自定义渲染（名称 / 现价 / 涨跌幅 / `▸` `▾`），不复用纵向 `renderList`
    - 点击项复用现有 `state.open` 做手风琴切换，详情块 `DetailBlock` 挂在五个指数整行之后
    - 分布区渲染两行计数网格
- 新增 `src/webview/global.ts`
  - `renderGlobal(el, data)`：左右两列分组渲染（全球股指 / 商品），每列 7 项
  - 每项只输出名称、现价、涨跌幅，商品补「昨 x%」；不复用纵向 `renderList`
- [viewRows.ts](../src/ui/viewRows.ts)
  - `toGlobalRow` 改为返回 `GlobalRowItem`，去掉 code / changeValue / expandable
- [render.ts](../src/webview/render.ts)
  - `currentTime` 增加 `market` / `global`
  - `render` 分发到 `renderMarket` / `renderGlobal`
- [main.ts](../src/webview/main.ts)
  - 消息处理增加 `market`，`index` 改为 `global`
  - 内容区点击命中 `.market-item` 时，走与 `.row` 相同的展开切换逻辑；全球行不可展开，不参与点击
- [style.css](../src/webview/style.css)
  - 新增 `.market-indices` / `.market-item` / `.breadth-*` / `.global-*` 样式
  - 五个指数用五列 grid 单行排列，名称过长省略；展开图标贴右
  - 全球页两列 grid，每列 7 行，窄面板退化为上下两组单列
  - 涨跌分布标题一行，七个分桶在下一行横向排列，每格为「档位 + 数量」，数量右对齐；窄面板横向滚动

### 6.4 刷新编排

- [stockView.ts](../src/ui/stockView.ts)
  - `intervalOf`：`market` 返回 `0`（每轮都推送指数；分布由接口缓存控制为 60 秒）
  - `loadMarket` 的 `codes` 为五个指数代码，保证展开行可拉详情
  - 切到「大盘」时立即取一次；隐藏时不再请求

### 6.5 文档与版本

- [README.md](../README.md)
  - 核心功能与使用步骤中的标签说明更新为 `自选 / 大盘 / 板块 / 全球 / 排行`
- [CHANGELOG.md](../CHANGELOG.md)
  - 新增 2.8.0 条目，按项目现有风格用一条功能项概括「大盘 + 指数更名全球」，只写最终结果，不列中间态
- [package.json](../package.json)
  - 版本号升至 `2.8.0`

## 7. 兼容与边界

- **集合竞价**：9:15~9:25 全市场快照大多为平盘，分布会集中在「平」，属正常现象；指数行情继续走腾讯简版兜底。
- **收盘后**：A 股主循环停止，大盘保持收盘数据；手动刷新仍可重取。
- **接口失败**：分布失败保留上一次成功结果；指数/全球行情沿用现有空结果处理。
- **全量快照流量**：仅「大盘」可见时请求，60 秒一次；这是本方案唯一的明显新增开销，需要在评审时确认。
- **北交所**：全市场快照含北交所，涨跌分布包含；成交额由北证 50 日线计入。
- **盘前成交额**：今日行情 `amount` 为 0 时显示 `-`，昨日取最近一根已完成日线。

## 8. 验证计划

按项目约定，实施后只做静态检查与代码 review，不主动启动调试宿主：

1. `npm run typecheck`
2. 通读 diff，重点检查：
   - 旧 `"index"` 引用是否清理干净
   - `market` 消息在扩展端/webview 两端字段是否一致
   - 分桶边界（3%、7%、0）是否与标签一致
   - 展开详情是否落在五个指数整行下方，切换指数时是否只保留一个详情区
   - 全球页是否只显示名称、现价、涨跌幅，商品带「昨」，不出现代码与涨跌额
3. 如需实际运行，再单独征得同意后启动 F5 调试。

