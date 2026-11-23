## MODIFIED Requirements

### 需求:按到期日分组的总值统计

系统必须计算筛选后的活跃产品按到期日分组的街货量加权总值（Σ outstandingQty × lastPrice）。支持按 CBBC/窝轮分类显示。**窝轮街货总值必须按认购证(call)/认沽证(put)分别计算**，新增 `callWarrantValue` 和 `putWarrantValue` 字段，移除合并的 `warrantValue` 字段。

#### 场景:生成到期日总值分布
- **当** 筛选条件应用后
- **那么** 系统必须输出按到期日升序排列的数组，每个元素包含：到期日、CBBC 街货总值（`cbbcValue`）、购轮街货总值（`callWarrantValue`）、沽轮街货总值（`putWarrantValue`）、合计总值（`totalValue`）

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

## REMOVED Requirements

### 需求:按到期日分组的总值统计中的warrantValue合并字段
**Reason**: 被 `callWarrantValue` 和 `putWarrantValue` 两个拆分字段取代，不再需要合并的 `warrantValue` 字段
**Migration**: 使用 `callWarrantValue + putWarrantValue` 替代原 `warrantValue`
