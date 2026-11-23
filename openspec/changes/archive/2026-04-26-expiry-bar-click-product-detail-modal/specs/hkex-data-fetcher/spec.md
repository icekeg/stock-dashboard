## 修改需求

### 需求:统一数据模型标准化

系统必须将 CBBC CSV 和 Warrant CSV 的不同字段名映射为统一的 `DerivativeProduct` 接口。数据解析过程中必须执行数据类型转换（字符串价格转数值、日期格式标准化为 YYYY-MM-DD）。解析失败的行必须跳过并记录警告日志，禁止因单行解析错误导致整个请求失败。

**编码与格式处理**：
- 系统必须通过 BOM 检测自动识别文件编码：`FF FE` → UTF-16 LE、`FE FF` → UTF-16 BE、`EF BB BF` → UTF-8 BOM，无 BOM 时尝试 UTF-8 后降级 Big5
- 系统必须自动检测分隔符（统计前几行中 Tab 和逗号的出现次数，取多者），HKEX 实际使用 Tab 分隔
- 系统必须跳过 CSV 开头的说明行（如 "Updated: ..."），通过检测包含 `CBBC Code` / `DW Code` / `stock code` 的行来定位真正的表头行

**列名匹配策略**：
- 系统使用两轮匹配：第一轮精确匹配（trim + 忽略大小写后完全相等），第二轮部分匹配（includes）
- 长度 ≤ 2 的 pattern（如 `UL`）仅做精确匹配，避免误匹配到包含该子串的其他列名（如 `Bull/Bear`）

**窝轮额外字段**：
- 系统必须从 Warrant CSV 中额外解析 `Delta (%)` 列映射为 `delta` 字段（可选，数值类型）和 `Implied Volatility` 列映射为 `impliedVolatility` 字段（可选，数值类型）。CBBC 产品的 `delta` 和 `impliedVolatility` 必须为 `undefined`。

#### 场景:CBBC字段映射
- **当** 解析 CBBC CSV 数据
- **那么** 系统必须将 HKEX CSV 中的 `Bull/Bear` 列映射为 type 字段的 "bull"/"bear" 值，`Strike Level` 列映射为 strikePrice，`Call Level` 列映射为 callPrice，`Maturity` 列映射为 maturityDate，`UL` 列映射为 underlying，`CBBC Code` 列映射为 code，`Closing Price` 列映射为 lastPrice，`T/O` 列映射为 turnover，`Entitlement Ratio` 列映射为 entitlementRatio。CBBC 产品的 `delta` 和 `impliedVolatility` 必须为 `undefined`

#### 场景:窝轮字段映射
- **当** 解析 Warrant CSV 数据
- **那么** 系统必须将 HKEX CSV 中的 `Call/Put` 列映射为 type 字段的 "call"/"put" 值，callPrice 字段必须为 undefined，`DW Code` 列映射为 code，`UL` 列映射为 underlying，`Closing Price` 列映射为 lastPrice，`T/O` 列映射为 turnover，`Entitlement Ratio` 列映射为 entitlementRatio。系统必须额外解析 `Delta (%)` 列映射为 `delta` 字段、`Implied Volatility` 列映射为 `impliedVolatility` 字段；若 CSV 中缺少这两列则字段为 `undefined`

#### 场景:解析容错
- **当** CSV 中某行数据格式异常（如价格字段为非数值、日期格式错误）
- **那么** 系统必须跳过该行，在日志中记录警告（包含行号和错误原因），继续解析后续行
