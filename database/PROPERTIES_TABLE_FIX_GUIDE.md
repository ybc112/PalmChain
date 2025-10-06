# Properties 表修复指南

## 🔍 问题分析

### 原始错误
```
null value in column "property_nft_contract" violates not-null constraint
→ null value in column "total_value" violates not-null constraint
```

### 根本原因
1. **字段映射不匹配**: 前端表单字段名和数据库字段名不一致
   - 前端: `totalShares`, `pricePerShare`
   - 数据库: `total_shares`, `price_per_share`, `total_value`

2. **NOT NULL约束**: 多个字段被设置为NOT NULL，但创建时没有提供值
   - `property_nft_contract` (应该在mint NFT后才有)
   - `property_token_id` (应该在mint NFT后才有)
   - `total_value` (应该从 totalShares * pricePerShare 计算)

3. **缺失字段**: 数据库可能缺少 `total_shares` 和 `price_per_share` 列

---

## ✅ 完整修复步骤

### 步骤1: 修复数据库表结构

在 **Supabase Dashboard → SQL Editor** 中执行：

\`\`\`sql
-- 1. 移除 property_nft_contract 的 NOT NULL 约束
ALTER TABLE properties 
ALTER COLUMN property_nft_contract DROP NOT NULL;

ALTER TABLE properties 
ALTER COLUMN property_nft_contract SET DEFAULT NULL;

-- 2. 移除 property_token_id 的 NOT NULL 约束
ALTER TABLE properties 
ALTER COLUMN property_token_id DROP NOT NULL;

ALTER TABLE properties 
ALTER COLUMN property_token_id SET DEFAULT NULL;

-- 3. 移除 total_value 的 NOT NULL 约束或设置默认值
ALTER TABLE properties 
ALTER COLUMN total_value DROP NOT NULL;

ALTER TABLE properties 
ALTER COLUMN total_value SET DEFAULT '0';

-- 4. 添加 total_shares 列（如果不存在）
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='total_shares'
    ) THEN
        ALTER TABLE properties ADD COLUMN total_shares INTEGER DEFAULT 0;
    END IF;
END $$;

-- 5. 添加 price_per_share 列（如果不存在）
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='price_per_share'
    ) THEN
        ALTER TABLE properties ADD COLUMN price_per_share DECIMAL(20, 2) DEFAULT 0;
    END IF;
END $$;

-- 6. 添加 sold_shares 列（如果不存在）
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='sold_shares'
    ) THEN
        ALTER TABLE properties ADD COLUMN sold_shares INTEGER DEFAULT 0;
    END IF;
END $$;

-- 7. 验证修复
SELECT 
    column_name, 
    data_type,
    is_nullable, 
    column_default
FROM information_schema.columns
WHERE table_name = 'properties'
ORDER BY ordinal_position;
\`\`\`

### 步骤2: 重启开发服务器

\`\`\`powershell
# 停止当前服务
Ctrl+C

# 重新启动
cd admin-panel
npm run dev
\`\`\`

### 步骤3: 测试创建 Property

1. 打开浏览器 `http://localhost:3000/dashboard/properties`
2. 点击 **"Add Property"**
3. 填写表单：
   - **Property Name**: 测试房产
   - **Location**: 越南岘港
   - **Description**: 测试描述
   - **Total Shares**: 1000
   - **Price per Share**: 500
   - **Status**: Active
4. 点击 **Save**

---

## 🎯 预期结果

✅ **成功创建 Property**:
- `name`, `location`, `description` 等字段正常保存
- `total_shares` = 1000
- `price_per_share` = 500
- `total_value` = 500000 (自动计算: 1000 × 500)
- `property_nft_contract` = NULL (后续mint NFT后更新)
- `property_token_id` = NULL (后续mint NFT后更新)

✅ **数据库响应**:
```json
{
  "id": 8,
  "name": "测试房产",
  "location": "越南岘港",
  "total_shares": 1000,
  "price_per_share": "500.00",
  "total_value": "500000",
  "property_nft_contract": null,
  "property_token_id": null,
  ...
}
```

---

## 📋 已修复的代码

### 1. `admin-panel/src/lib/supabase.ts`
```typescript
export interface Property {
  id: number;
  property_nft_contract?: string | null; // ✅ 可选
  property_token_id?: number | null;     // ✅ 可选
  name: string;
  location: string;
  total_value: string;
  // ...
}
```

### 2. `admin-panel/src/app/dashboard/properties/page.tsx`
```typescript
onFinish={async (values) => {
  // ✅ 自动计算 total_value
  const totalShares = Number(values.totalShares) || 0;
  const pricePerShare = Number(values.pricePerShare) || 0;
  const totalValue = totalShares * pricePerShare;

  const payload = {
    name: values.name,
    // ...
    total_value: totalValue.toString(),
    total_shares: totalShares,         // ✅ 新增
    price_per_share: pricePerShare,    // ✅ 新增
    // ...
  };
  
  // 插入数据库...
}}
```

### 3. `admin-panel/src/app/api/upload-to-ipfs/route.ts`
```typescript
// ✅ 修复 "Unexpected field" 错误
outForm.append('pinataMetadata', JSON.stringify({ name }));
outForm.append('pinataOptions', JSON.stringify({ cidVersion: 1 }));
// 之前错误地使用了 new Blob()
```

---

## 🐛 常见问题排查

### Q1: 仍然报 "violates not-null constraint"
**解决方案**: 
- 确认已在 Supabase SQL Editor 中执行了所有 ALTER TABLE 语句
- 检查执行结果，确保没有错误
- 清除浏览器缓存后重试

### Q2: 表单提交后数据不正确
**解决方案**:
- 检查浏览器 DevTools → Network → 查看发送的 payload
- 确认 `total_shares`, `price_per_share`, `total_value` 都有正确的值

### Q3: IPFS 上传失败
**解决方案**:
- 确认 `admin-panel/.env.local` 中配置了 Pinata 凭证:
  ```env
  PINATA_JWT=eyJhbGci...
  或
  PINATA_API_KEY=xxx
  PINATA_SECRET_API_KEY=xxx
  ```
- 重启开发服务器: `Ctrl+C` 后 `npm run dev`

---

## 📚 相关文件

- `database/fix-properties-table.sql` - 修复NOT NULL约束
- `database/ensure-properties-columns.sql` - 确保所有必需列存在
- `admin-panel/src/app/dashboard/properties/page.tsx` - 前端表单逻辑
- `admin-panel/src/lib/supabase.ts` - TypeScript类型定义

---

## ✅ 验证清单

- [ ] 执行了所有 SQL 修复语句
- [ ] 重启了开发服务器
- [ ] 成功创建了测试 Property
- [ ] 数据库中能看到正确的数据
- [ ] IPFS 上传功能正常
- [ ] 没有控制台错误

---

**最后更新**: 2025-09-30
