# 增量规范: market-analytics

## 变更: add-street-qty-curves-and-checkboxes-to-distributions

### 需求:回收价分布统计 [修改]

#### 场景:回收价区间牛证街货(正股数)统计
- **当** 某回收价区间有牛证产品
- **那么** 系统必须计算该区间所有牛证的 Σ(outstandingQty / entitlementRatio)，结果字段为 `bullStreetQtyShares`，entitlementRatio ≤ 0 时视为 1

#### 场景:回收价区间熊证街货(正股数)统计
- **当** 某回收价区间有熊证产品
- **那么** 系统必须计算该区间所有熊证的 Σ(outstandingQty / entitlementRatio)，结果字段为 `bearStreetQtyShares`，entitlementRatio ≤ 0 时视为 1

### 需求:行权价分布统计 [修改]

#### 场景:行权价区间购轮街货(正股数)统计
- **当** 某行权价区间有认购证(call)窝轮产品
- **那么** 系统必须计算该区间所有认购证的 Σ(outstandingQty / entitlementRatio)，结果字段为 `callStreetQtyShares`，entitlementRatio ≤ 0 时视为 1

#### 场景:行权价区间沽轮街货(正股数)统计
- **当** 某行权价区间有认沽证(put)窝轮产品
- **那么** 系统必须计算该区间所有认沽证的 Σ(outstandingQty / entitlementRatio)，结果字段为 `putStreetQtyShares`，entitlementRatio ≤ 0 时视为 1
