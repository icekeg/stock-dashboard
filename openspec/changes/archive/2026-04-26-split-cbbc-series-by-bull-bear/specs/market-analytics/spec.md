## 修改需求

### 需求:到期分布新增聚合指标（4 条折线）

系统必须在到期分布统计中，按到期日分组额外计算以下 4 个指标，用于在到期分布曲线图上叠加 4 条折线。**窝轮街货总量(正股数)必须按认购证/认沽证分别计算**，新增 `callStreetQtyShares` 和 `putStreetQtyShares` 字段，原有 `warrantStreetQtyShares` 保留作为二者之和（向后兼容）。**CBBC 街货总量必须按牛证/熊证分别计算**，新增 `bullStreetQtyShares` 和 `bearStreetQtyShares` 字段（各自 outstandingQty ÷ entitlementRatio 换算正股数），原有 `cbbcStreetQty`（份数）保留向后兼容。**CBBC 加权行权价必须按牛证/熊证分别计算**，新增 `bullWeightedStrike` 和 `bearWeightedStrike` 字段，原有 `cbbcWeightedStrike` 保留向后兼容。

#### 场景:计算到期购轮街货总量(正股数)
- **当** 某到期日有认购证(call)窝轮产品
- **那么** 系统必须计算该到期日所有认购证的 Σ(outstandingQty / entitlementRatio)，结果字段为 `callStreetQtyShares`

#### 场景:计算到期沽轮街货总量(正股数)
- **当** 某到期日有认沽证(put)窝轮产品
- **那么** 系统必须计算该到期日所有认沽证的 Σ(outstandingQty / entitlementRatio)，结果字段为 `putStreetQtyShares`

#### 场景:窝轮街货总量(正股数)为购轮与沽轮之和
- **当** 某到期日有窝轮产品
- **那么** `warrantStreetQtyShares` 必须等于 `callStreetQtyShares + putStreetQtyShares`

#### 场景:计算加权窝轮行权价
- **当** 某到期日有窝轮产品且到期窝轮街货总量(正股数) > 0
- **那么** 系统必须计算加权行权价 = Σ((该窝轮正股数 / 到期窝轮正股数总量) × strikePrice)，结果字段为 `warrantWeightedStrike`（保持合并计算，不拆分）
- **当** 该到期日无窝轮或正股数总量为 0
- **那么** 加权窝轮行权价为 0

#### 场景:计算到期牛证街货(正股数)
- **当** 某到期日有牛证(bull)产品
- **那么** 系统必须计算该到期日所有牛证的 Σ(outstandingQty / entitlementRatio)，结果字段为 `bullStreetQtyShares`，entitlementRatio ≤ 0 时视为 1

#### 场景:计算到期熊证街货(正股数)
- **当** 某到期日有熊证(bear)产品
- **那么** 系统必须计算该到期日所有熊证的 Σ(outstandingQty / entitlementRatio)，结果字段为 `bearStreetQtyShares`，entitlementRatio ≤ 0 时视为 1

#### 场景:计算到期牛熊证街货总量（份数兼容）
- **当** 某到期日有牛熊证(CBBC)产品
- **那么** 系统必须计算该到期日所有牛熊证的 Σ(outstandingQty)，结果字段为 `cbbcStreetQty`（保留，向后兼容份数量纲）

#### 场景:计算牛证加权行权价
- **当** 某到期日有牛证产品且 `bullStreetQtyShares` > 0
- **那么** 系统必须计算牛证加权行权价 = Σ(牛证正股数 × strikePrice) / Σ(牛证正股数)，结果字段为 `bullWeightedStrike`
- **当** 该到期日无牛证或正股数总量为 0
- **那么** `bullWeightedStrike` 为 0

#### 场景:计算熊证加权行权价
- **当** 某到期日有熊证产品且 `bearStreetQtyShares` > 0
- **那么** 系统必须计算熊证加权行权价 = Σ(熊证正股数 × strikePrice) / Σ(熊证正股数)，结果字段为 `bearWeightedStrike`
- **当** 该到期日无熊证或正股数总量为 0
- **那么** `bearWeightedStrike` 为 0

#### 场景:计算加权牛熊证行权价（合并兼容）
- **当** 某到期日有牛熊证产品且到期牛熊证街货总量 > 0
- **那么** 系统必须计算加权行权价 = Σ((outstandingQty / 到期CBBC街货总量) × strikePrice)，结果字段为 `cbbcWeightedStrike`（保留，向后兼容）
- **当** 该到期日无牛熊证或街货总量为 0
- **那么** 加权牛熊证行权价为 0

#### 场景:随筛选条件联动
- **当** 用户修改筛选条件
- **那么** 以上指标必须仅统计满足当前筛选条件的产品，联动更新

### 需求:按到期日分组的数量统计

系统必须将筛选后的活跃产品按到期日分组，统计每个到期日的产品数量。支持按 CBBC/窝轮分类显示。**窝轮数量必须进一步按认购证(call)/认沽证(put)拆分统计**，新增 `callWarrantCount` 和 `putWarrantCount` 字段，原有 `warrantCount` 保留作为二者之和。**CBBC 数量必须进一步按牛证(bull)/熊证(bear)拆分统计**，新增 `bullCount` 和 `bearCount` 字段，原有 `cbbcCount` 保留作为二者之和。

#### 场景:生成到期日数量分布
- **当** 筛选条件应用后
- **那么** 系统必须输出按到期日升序排列的数组，每个元素包含：到期日（maturityDate）、CBBC 数量（含合计及 bull/bear 拆分）、窝轮数量（含合计及 call/put 拆分）、总数量

#### 场景:同一到期日认购证与认沽证拆分
- **当** 到期日 2026-05-28 有 50 个认购轮、10 个认沽轮
- **那么** 系统必须展示该日 `callWarrantCount = 50`、`putWarrantCount = 10`、`warrantCount = 60`

#### 场景:同一到期日牛证与熊证拆分
- **当** 到期日 2026-05-28 有 30 个牛证、20 个熊证
- **那么** 系统必须展示该日 `bullCount = 30`、`bearCount = 20`、`cbbcCount = 50`

#### 场景:按月份聚合
- **当** 用户选择"按月聚合"视图
- **那么** 系统必须将同一月份的所有到期日合并统计，认购证和认沽证数量分别按月累加，牛证和熊证数量分别按月累加

### 需求:按到期日分组的总值统计

系统必须计算筛选后的活跃产品按到期日分组的街货量加权总值（Σ outstandingQty × lastPrice）。支持按 CBBC/窝轮分类显示。**窝轮街货总值必须按认购证(call)/认沽证(put)分别计算**，新增 `callWarrantValue` 和 `putWarrantValue` 字段，移除合并的 `warrantValue` 字段。**CBBC 街货总值必须按牛证(bull)/熊证(bear)分别计算**，新增 `bullValue` 和 `bearValue` 字段，原有 `cbbcValue` 保留作为二者之和（向后兼容）。

#### 场景:生成到期日总值分布
- **当** 筛选条件应用后
- **那么** 系统必须输出按到期日升序排列的数组，每个元素包含：到期日、CBBC 街货总值（`cbbcValue`，含 `bullValue` + `bearValue`）、购轮街货总值（`callWarrantValue`）、沽轮街货总值（`putWarrantValue`）、合计总值（`totalValue`）

#### 场景:牛证街货总值计算
- **当** 某到期日有牛证(bull)产品
- **那么** 系统必须计算该到期日所有牛证的 Σ(outstandingQty × lastPrice)，结果字段为 `bullValue`

#### 场景:熊证街货总值计算
- **当** 某到期日有熊证(bear)产品
- **那么** 系统必须计算该到期日所有熊证的 Σ(outstandingQty × lastPrice)，结果字段为 `bearValue`

#### 场景:CBBC 街货总值为牛证与熊证之和
- **当** 某到期日有牛证和熊证产品
- **那么** `cbbcValue` 必须等于 `bullValue + bearValue`

#### 场景:购轮街货总值计算
- **当** 某到期日有认购证(call)窝轮产品
- **那么** 系统必须计算该到期日所有认购证的 Σ(outstandingQty × lastPrice)，结果字段为 `callWarrantValue`

#### 场景:沽轮街货总值计算
- **当** 某到期日有认沽证(put)窝轮产品
- **那么** 系统必须计算该到期日所有认沽证的 Σ(outstandingQty × lastPrice)，结果字段为 `putWarrantValue`

#### 场景:合计总值为各部分之和
- **当** 某到期日有 CBBC 和窝轮产品
- **那么** `totalValue` 必须等于 `cbbcValue + callWarrantValue + putWarrantValue`

#### 场景:总值数据格式化
- **当** 某到期日的总值为 1,234,567.89
- **那么** 系统必须在展示时格式化为带千分位的可读数字（如 "1,234,568" 或 "123.5万"）
