# 📊 Portfolio Page Features

## ✅ 已实现的功能

### 1. **实时链上数据读取**
- ✅ 从 PropertyShares 合约读取用户的真实份额余额（`balanceOf`）
- ✅ 从 PropertyShares 合约读取待领取收益（`pendingRevenue`）
- ✅ 自动同步链上和数据库数据

### 2. **投资组合统计**
- ✅ **Properties Owned**: 持有的房产数量
- ✅ **Total Invested**: 总投资金额（从购买记录计算）
- ✅ **Current Value**: 当前市值（份额 × 单价）
- ✅ **Unclaimed Revenue**: 待领取收益（从链上读取）

### 3. **持仓列表**
显示用户持有的所有房产，包括：
- ✅ 房产名称、位置、图片
- ✅ 持有份额数量和占比
- ✅ 投资金额
- ✅ 当前市值和收益率
- ✅ **待领取收益**（实时从链上读取）
- ✅ **一键领取收益按钮**

### 4. **收益领取功能**
- ✅ 单个房产收益领取（调用 `PropertyShares.claim(propertyId)`）
- ✅ 一键领取所有收益（批量调用 `claim`）
- ✅ 交易状态提示（loading、success、error）
- ✅ 领取后自动刷新数据

### 5. **用户体验优化**
- ✅ 未连接钱包时显示提示
- ✅ 无持仓时显示空状态和引导按钮
- ✅ 加载状态显示
- ✅ 刷新按钮
- ✅ 响应式布局

---

## 🔧 技术实现

### **核心技术栈**
- **Wagmi v2**: 用于链上数据读取和交易
- **Viem**: 用于 BigInt 处理和格式化
- **Supabase**: 用于数据库查询
- **Ant Design**: UI 组件库

### **关键代码片段**

#### 1. 读取链上余额和待领取收益
```typescript
// 读取链上余额
const balanceResult = await publicClient.readContract({
  address: PROPERTY_SHARES_ADDRESS,
  abi: PROPERTY_SHARES_ABI,
  functionName: 'balanceOf',
  args: [address, BigInt(propertyId)],
}) as bigint;

// 读取待领取收益
const pendingResult = await publicClient.readContract({
  address: PROPERTY_SHARES_ADDRESS,
  abi: PROPERTY_SHARES_ABI,
  functionName: 'pendingRevenue',
  args: [address, BigInt(propertyId)],
}) as bigint;

// 格式化收益（假设 6 位小数）
const pendingRevenue = Number(formatUnits(pendingResult, 6));
```

#### 2. 领取收益
```typescript
const handleClaimRevenue = async (propertyId: number) => {
  // 调用合约的 claim 函数
  const hash = await writeContractAsync({
    address: PROPERTY_SHARES_ADDRESS,
    abi: PROPERTY_SHARES_ABI,
    functionName: 'claim',
    args: [BigInt(propertyId)],
  });

  // 等待交易确认
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  
  // 重新加载数据
  await loadPortfolio();
};
```

#### 3. 数据库查询（修复字段名）
```typescript
// ❌ 旧代码（错误）
.select('property_id, shares_owned, ...')
.gt('shares_owned', 0)

// ✅ 新代码（正确）
.select('property_id, balance, ...')
.gt('balance', 0)
```

---

## 📋 数据库表结构

### `property_shares_positions` 表
```sql
CREATE TABLE property_shares_positions (
  id SERIAL PRIMARY KEY,
  property_id INTEGER REFERENCES properties(id),
  investor_address VARCHAR(42) NOT NULL,
  balance NUMERIC(38,18) NOT NULL DEFAULT 0,  -- ✅ 正确字段名
  total_purchased NUMERIC(38,18) NOT NULL DEFAULT 0,
  total_sold NUMERIC(38,18) NOT NULL DEFAULT 0,
  avg_cost_per_share NUMERIC(38,18) DEFAULT 0,
  last_updated TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(property_id, investor_address)
);
```

---

## 🎯 使用流程

### **用户视角**
1. 连接钱包
2. 点击导航栏的 "My Portfolio"
3. 查看投资统计和持仓列表
4. 如果有待领取收益，点击 "Claim" 按钮
5. 确认交易，等待区块链确认
6. 收益自动转入钱包

### **管理员视角**
1. 在 Admin 面板存入收益（Deposit Revenue）
2. 用户在 Portfolio 页面看到 "Pending Revenue" 增加
3. 用户点击 "Claim" 领取收益
4. 合约自动计算并转账

---

## 🐛 已修复的问题

### 1. **数据库字段名不匹配**
- ❌ **问题**: 代码中使用 `shares_owned`，但数据库字段是 `balance`
- ✅ **修复**: 更新查询语句使用正确的字段名

### 2. **没有从链上读取真实数据**
- ❌ **问题**: 只从数据库读取，可能不准确
- ✅ **修复**: 使用 `publicClient.readContract` 读取链上余额和待领取收益

### 3. **收益领取功能未实现**
- ❌ **问题**: 点击 "Claim" 只显示 "coming soon"
- ✅ **修复**: 实现完整的 `claim` 交易流程

### 4. **统计数据不准确**
- ❌ **问题**: 收益统计基于数据库的 `revenue_distributions` 表
- ✅ **修复**: 直接从链上读取 `pendingRevenue`

---

## 🧪 测试步骤

### **前置条件**
1. 确保合约已部署到 U2U 测试网
2. 确保数据库有测试数据（运行 `insert-demo-data.sql`）
3. 确保钱包有测试代币（U2U、USDT）

### **测试流程**
1. **连接钱包**
   ```bash
   # 使用测试地址
   0x742d35Cc6634C0532925a3b8D4C9db96C4b5Da5A
   ```

2. **查看持仓**
   - 应该显示 2 个房产
   - 显示正确的份额数量和占比

3. **存入收益（Admin 面板）**
   ```bash
   # 在 Admin 面板
   Property ID: 1
   Amount: 1000 USDT
   ```

4. **领取收益（User 前端）**
   - 刷新 Portfolio 页面
   - 应该显示 "Pending Revenue: $XXX"
   - 点击 "Claim" 按钮
   - 确认交易
   - 等待确认
   - 钱包余额增加

---

## 📸 UI 截图说明

### **统计卡片**
```
┌─────────────────┬─────────────────┬─────────────────┬─────────────────┐
│ Properties Owned│ Total Invested  │ Current Value   │ Unclaimed Revenue│
│       2         │    $12,500      │    $13,000      │     $150        │
│                 │                 │                 │  [Claim All]    │
└─────────────────┴─────────────────┴─────────────────┴─────────────────┘
```

### **持仓列表**
```
┌────────────────────────────────────────────────────────────────────────┐
│ Property          │ Shares Owned │ Investment │ Current Value │ Pending │
├────────────────────────────────────────────────────────────────────────┤
│ 🏠 Luxury Villa   │ 50 (10%)     │ $5,000     │ $5,500 (+10%) │ $75     │
│    Da Nang        │              │            │               │ [Claim] │
├────────────────────────────────────────────────────────────────────────┤
│ 🏢 Beach Resort   │ 75 (15%)     │ $7,500     │ $7,500 (0%)   │ $75     │
│    Nha Trang      │              │            │               │ [Claim] │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 🚀 下一步优化

### **功能增强**
- [ ] 添加收益历史记录（已领取的收益）
- [ ] 添加交易历史（购买、出售记录）
- [ ] 添加收益图表（按时间展示）
- [ ] 添加导出功能（CSV、PDF）

### **性能优化**
- [ ] 使用 `balanceOfBatch` 批量查询余额
- [ ] 使用 `claimBatch` 批量领取收益
- [ ] 添加数据缓存（React Query）
- [ ] 添加乐观更新（Optimistic UI）

### **用户体验**
- [ ] 添加骨架屏（Skeleton）
- [ ] 添加动画效果
- [ ] 添加移动端优化
- [ ] 添加多语言支持

---

## 📞 联系方式

如有问题，请联系开发团队或查看：
- 合约代码：`contracts/PropertyShares.sol`
- 前端代码：`user-frontend/src/app/portfolio/page.tsx`
- 数据库表：`database/test.sql`

