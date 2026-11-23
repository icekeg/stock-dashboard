## 修改需求

### 需求:到期分布新增聚合指标（4 条折线）

系统必须在到期分布统计中，按到期日分组额外计算以下 4 个指标，用于在到期分布曲线图上叠加 4 条折线。**窝轮街货总量(正股数)必须按认购证/认沽证分别计算**，新增 `callStreetQtyShares` 和 `putStreetQtyShares` 字段，原有 `warrantStreetQtyShares` 保留作为二者之和（向后兼容）。**CBBC 街货总量必须按牛证/熊证分别计算**，新增 `bullStreetQtyShares` 和 `bearStreetQtyShares` 字段（各自 outstandingQty ÷ entitlementRatio 换算正股数），原有 `cbbcStreetQty`（份数）保留向后兼容。**CBBC 加权行权价必须按牛证/熊证分别计算**，新增 `bullWeightedStrike` 和 `bearWeightedStrike` 字段，原有 `cbbcWeightedStrike` 保留向后兼容。**新增 4 个券商加权行权价字段**：`callIssuerWeightedStrike`、`putIssuerWeightedStrike`、`bullIssuerWeightedStrike`、`bearIssuerWeightedStrike`，按发行量正股数（issueSize ÷ entitlementRatio）加权计算行权价。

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

#### 场景:计算购轮券商加权行权价
- **当** 某到期日有认购证(call)窝轮产品且认购证发行量正股数总量 > 0
- **那么** 系统必须计算 `callIssuerWeightedStrike` = Σ(认购证发行量正股数 × strikePrice) / Σ(认购证发行量正股数)，其中发行量正股数 = issueSize ÷ entitlementRatio
- **当** 该到期日无认购证或发行量正股数总量为 0
- **那么** `callIssuerWeightedStrike` 为 0

#### 场景:计算沽轮券商加权行权价
- **当** 某到期日有认沽证(put)窝轮产品且认沽证发行量正股数总量 > 0
- **那么** 系统必须计算 `putIssuerWeightedStrike` = Σ(认沽证发行量正股数 × strikePrice) / Σ(认沽证发行量正股数)
- **当** 该到期日无认沽证或发行量正股数总量为 0
- **那么** `putIssuerWeightedStrike` 为 0

#### 场景:计算牛证券商加权行权价
- **当** 某到期日有牛证(bull)产品且牛证发行量正股数总量 > 0
- **那么** 系统必须计算 `bullIssuerWeightedStrike` = Σ(牛证发行量正股数 × strikePrice) / Σ(牛证发行量正股数)
- **当** 该到期日无牛证或发行量正股数总量为 0
- **那么** `bullIssuerWeightedStrike` 为 0

#### 场景:计算熊证券商加权行权价
- **当** 某到期日有熊证(bear)产品且熊证发行量正股数总量 > 0
- **那么** 系统必须计算 `bearIssuerWeightedStrike` = Σ(熊证发行量正股数 × strikePrice) / Σ(熊证发行量正股数)
- **当** 该到期日无熊证或发行量正股数总量为 0
- **那么** `bearIssuerWeightedStrike` 为 0

#### 场景:随筛选条件联动
- **当** 用户修改筛选条件
- **那么** 以上指标必须仅统计满足当前筛选条件的产品，联动更新
