# 🔧 Offering 状态切换错误修复指南

## 🐛 问题描述

**错误提示**：`该房产的发售配置不完整，无法切换状态`

**原因**：数据库 `properties` 表缺少 Offering 相关字段，导致：
1. Configure Offering 时，链上交易成功，但数据库保存失败（字段不存在）
2. 刷新页面后，前端从数据库读取数据，这些字段为空
3. 点击 Activate/Pause 按钮时，验证失败（第 677 行检查 `quoteToken`、`pricePerShare`、`propertyId`）

---

## ✅ 完整修复步骤

### 步骤 1：添加数据库字段

1. **打开 Supabase Dashboard**
   - 访问：https://supabase.com/dashboard
   - 选择你的项目：`znykfhrqmsdeebjitnnf`

2. **进入 SQL Editor**
   - 左侧菜单 → **SQL Editor**
   - 点击 **New query**

3. **复制粘贴以下完整 SQL**（一次性执行）：

```sql
-- =============================================
-- 添加 Offering 相关字段到 properties 表
-- =============================================

-- 1. 添加 quote_token 字段
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='quote_token'
    ) THEN
        ALTER TABLE properties ADD COLUMN quote_token VARCHAR(42);
    END IF;
END $$;

-- 2. 添加 start_time 字段
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='start_time'
    ) THEN
        ALTER TABLE properties ADD COLUMN start_time BIGINT DEFAULT 0;
    END IF;
END $$;

-- 3. 添加 end_time 字段
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='end_time'
    ) THEN
        ALTER TABLE properties ADD COLUMN end_time BIGINT DEFAULT 0;
    END IF;
END $$;

-- 4. 添加 min_per_tx 字段
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='min_per_tx'
    ) THEN
        ALTER TABLE properties ADD COLUMN min_per_tx INTEGER DEFAULT 1;
    END IF;
END $$;

-- 5. 添加 max_per_wallet 字段
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='max_per_wallet'
    ) THEN
        ALTER TABLE properties ADD COLUMN max_per_wallet INTEGER DEFAULT 10000;
    END IF;
END $$;

-- 6. 添加 beneficiary 字段
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='beneficiary'
    ) THEN
        ALTER TABLE properties ADD COLUMN beneficiary VARCHAR(42);
    END IF;
END $$;

-- 7. 添加 active 字段
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='active'
    ) THEN
        ALTER TABLE properties ADD COLUMN active BOOLEAN DEFAULT FALSE;
    END IF;
END $$;

-- 8. 验证所有字段已添加
SELECT 
    column_name, 
    data_type,
    is_nullable, 
    column_default
FROM information_schema.columns
WHERE table_name = 'properties'
  AND column_name IN (
    'quote_token', 
    'start_time', 
    'end_time', 
    'min_per_tx', 
    'max_per_wallet', 
    'beneficiary', 
    'active'
  )
ORDER BY ordinal_position;
```

4. **点击 "Run" 执行**

5. **验证结果**
   - 应该看到 7 行结果，显示所有字段已添加
   - 如果看到错误，请截图发给我

---

### 步骤 2：重新配置 Offering

1. **刷新 Admin 面板**
   - 访问：`http://localhost:3001/dashboard/properties`
   - 硬刷新（Ctrl+F5 或 Cmd+Shift+R）

2. **找到你的 Property**（例如 "efajfeio"）
   - 确保已经 **Mint NFT**（"Minted" 按钮显示灰色）
   - 如果还没 Mint，先点击 "Mint NFT"

3. **点击 "Configure Offering" 按钮**（蓝色齿轮图标 ⚙️）

4. **填写 Offering 配置**：

   | 字段 | 示例值 | 说明 |
   |------|--------|------|
   | **Property ID** | 1 | 自动填充（NFT tokenId） |
   | **Payment Token** | 0x... | 选择 USDC 或其他代币地址 |
   | **Price per Share** | 100 | 每份额价格（USD） |
   | **Start Time** | 2025-10-06 15:26:37 | 发售开始时间 |
   | **End Time** | 2025-11-05 15:26:37 | 发售结束时间（30天后） |
   | **Min per Transaction** | 1 | 单笔最小购买数量 |
   | **Max per Wallet** | 10000 | 每个钱包最大购买数量 |
   | **Beneficiary Address** | 0x... | 收款地址（默认是你的钱包） |
   | **Active** | ✅ 勾选 | 激活发售 |

5. **提交交易**
   - 点击 "Configure Offering"
   - 钱包弹出确认，点击 "Confirm"
   - 等待交易确认（约 5-10 秒）

6. **验证成功**
   - 看到绿色提示："✅ Offering configured successfully!"
   - 页面自动刷新
   - Status 列显示 "ACTIVE"（绿色标签）

---

### 步骤 3：验证数据已保存

在 Supabase SQL Editor 中执行：

```sql
SELECT 
  id, 
  name, 
  property_token_id,
  quote_token,
  price_per_share,
  start_time,
  end_time,
  min_per_tx,
  max_per_wallet,
  beneficiary,
  active
FROM properties
WHERE name = 'efajfeio';  -- 替换成你的房产名称
```

**预期结果**：
```
id | name      | property_token_id | quote_token | price_per_share | start_time | end_time   | active
---|-----------|-------------------|-------------|-----------------|------------|------------|-------
2  | efajfeio  | 1                 | 0x1234...   | 100             | 1728223597 | 1730815597 | true
```

**如果字段仍然是 NULL**：
- 检查浏览器控制台是否有错误
- 检查 Network 标签，看 Supabase 请求是否成功
- 截图发给我

---

### 步骤 4：测试 Activate/Pause 功能

1. **在 Admin 面板找到你的 Property**
2. **点击 "Pause" 按钮**（播放/暂停图标 ⏸️）
3. **应该看到**：
   - 钱包弹出交易确认
   - 交易成功后，按钮变为 "Activate" ▶️
   - Status 变为 "INACTIVE"（灰色标签）
   - 数据库 `active` 字段变为 `false`

4. **再次点击 "Activate"**
   - 按钮变回 "Pause"
   - Status 变为 "ACTIVE"
   - 数据库 `active` 字段变为 `true`

---

### 步骤 5：测试用户前端

1. **访问用户前端**：`http://localhost:3000/property/2`（替换成你的 property ID）

2. **应该看到**：
   - ✅ Property 详情正常显示
   - ✅ 如果你的地址已通过 KYC：显示 "Invest Now" 按钮
   - ✅ 如果 Offering 已激活：可以输入购买数量
   - ❌ 如果还显示 "Offering Not Available"：
     - 检查 `property_token_id` 是否为 NULL（需要先 Mint NFT）
     - 检查 `active` 字段是否为 `true`（需要在 Admin 面板激活）

---

## 🎯 预期结果

### Admin 面板
- ✅ Properties 列表显示所有字段
- ✅ "Configure Offering" 按钮可用
- ✅ "Activate/Pause" 按钮可用，**不再报错**
- ✅ 刷新页面后，Offering 配置保持不变

### 用户前端
- ✅ Property 详情页显示正确信息
- ✅ 如果 KYC 通过 + Offering 激活：显示 "Invest Now" 按钮
- ✅ 可以成功购买份额

---

## 🐛 常见问题排查

### Q1: SQL 执行报错 "column already exists"
**原因**：字段已经存在（可能之前手动添加过）  
**解决**：忽略此错误，继续执行后续步骤

### Q2: Configure Offering 后数据库仍然是 NULL
**排查步骤**：
1. 打开浏览器 DevTools → Console
2. 查看是否有 Supabase 错误日志
3. 打开 Network 标签，筛选 "supabase"
4. 找到 `PATCH /rest/v1/properties` 请求
5. 查看 Response，是否有错误信息
6. 截图发给我

### Q3: 点击 Activate/Pause 仍然报错
**可能原因**：
- `property_token_id` 仍然是 NULL → 需要先 Mint NFT
- `quote_token` 是空字符串 → 需要重新 Configure Offering
- `price_per_share` 是 0 → 需要在创建 Property 时填写

**验证方法**：
```sql
SELECT 
  id, 
  name, 
  property_token_id,
  quote_token,
  price_per_share,
  active
FROM properties
WHERE id = 2;  -- 替换成你的 property ID
```

### Q4: 用户前端仍显示 "KYC Required"
**排查步骤**：
1. 访问 KYC 状态页面：`http://localhost:3000/kyc/status`
2. 确认链上 KYC 状态是否为 "Approved"
3. 确认钱包地址与 KYC 申请地址一致
4. 确认连接的网络与合约部署网络一致（U2U Testnet）

---

## 📚 相关文件

- `database/add-offering-fields-to-properties.sql` - SQL 修复脚本
- `admin-panel/src/app/dashboard/properties/page.tsx` - Admin 面板逻辑（第 677 行验证）
- `admin-panel/src/lib/supabase.ts` - TypeScript 类型定义

---

## ✅ 验证清单

完成以下所有步骤后，问题应该完全解决：

- [ ] 执行了 SQL 脚本，添加了 7 个字段
- [ ] 在 Supabase 中验证字段已存在
- [ ] 重新 Configure Offering，交易成功
- [ ] 数据库中能看到 Offering 配置（所有字段有值）
- [ ] Activate/Pause 按钮可以正常工作，**不再报错**
- [ ] 用户前端可以看到 "Invest Now" 按钮（如果 KYC 通过）

---

**最后更新**: 2025-10-06

**如果还有问题，请提供**：
1. Supabase SQL 执行结果截图
2. Admin 面板 Properties 列表截图
3. 浏览器控制台错误日志
4. Network 标签中 Supabase 请求的 Response

