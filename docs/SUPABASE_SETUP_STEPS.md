# Supabase数据库设置步骤

## 🚨 解决406错误

你遇到的 `406 (Not Acceptable)` 错误是因为Supabase数据库中还没有创建 `kyc_applications` 和 `kyc_registry` 表。

---

## 📝 步骤1: 访问Supabase SQL编辑器

1. 打开浏览器，访问 [https://supabase.com](https://supabase.com)
2. 登录你的账户
3. 选择你的项目：`znykfhrqmsdeebjitnnf`
4. 在左侧菜单中，点击 **SQL Editor** (SQL编辑器图标)

---

## 📝 步骤2: 创建KYC表

### 方法A: 使用简化脚本（推荐）

1. 在SQL编辑器中，点击 **New Query** (新建查询)
2. 复制以下SQL代码并粘贴到编辑器中：

```sql
-- 创建KYC表（简化版本）

-- 1. 启用UUID扩展
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. 创建KYC注册表
CREATE TABLE IF NOT EXISTS kyc_registry (
  id SERIAL PRIMARY KEY,
  user_address VARCHAR(42) UNIQUE NOT NULL,
  is_approved BOOLEAN NOT NULL DEFAULT FALSE,
  approved_at TIMESTAMPTZ,
  approved_by VARCHAR(42),
  revoked_at TIMESTAMPTZ,
  revoked_by VARCHAR(42),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. 创建KYC申请表
CREATE TABLE IF NOT EXISTS kyc_applications (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_address VARCHAR(42) NOT NULL,
  full_name VARCHAR(100),
  email VARCHAR(100),
  phone VARCHAR(20),
  country VARCHAR(50),
  id_document_url TEXT,
  address_proof_url TEXT,
  selfie_url TEXT,
  additional_docs JSONB,
  status VARCHAR(20) DEFAULT 'pending',
  rejection_reason TEXT,
  reviewed_by VARCHAR(42),
  submitted_at TIMESTAMPTZ DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

-- 4. 添加状态检查约束
ALTER TABLE kyc_applications 
DROP CONSTRAINT IF EXISTS kyc_applications_status_check;

ALTER TABLE kyc_applications 
ADD CONSTRAINT kyc_applications_status_check 
CHECK (status IN ('pending','approved','rejected','under_review'));

-- 5. 创建索引
CREATE INDEX IF NOT EXISTS idx_kyc_applications_user_address ON kyc_applications(user_address);
CREATE INDEX IF NOT EXISTS idx_kyc_applications_status ON kyc_applications(status);
CREATE INDEX IF NOT EXISTS idx_kyc_applications_submitted_at ON kyc_applications(submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_kyc_registry_user_address ON kyc_registry(user_address);

-- 6. 禁用RLS（暂时，方便测试）
ALTER TABLE kyc_applications DISABLE ROW LEVEL SECURITY;
ALTER TABLE kyc_registry DISABLE ROW LEVEL SECURITY;

-- 完成！
SELECT 'Tables created successfully!' as message;
```

3. 点击右下角的 **Run** (运行) 按钮
4. 等待执行完成，你应该看到 "Tables created successfully!" 消息

### 方法B: 使用文件

1. 打开项目文件 `database/create-kyc-tables-simple.sql`
2. 复制全部内容
3. 粘贴到Supabase SQL编辑器
4. 点击 **Run** 运行

---

## 📝 步骤3: 验证表创建

在SQL编辑器中运行以下查询来验证表是否创建成功：

```sql
-- 查看kyc_applications表结构
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'kyc_applications'
ORDER BY ordinal_position;

-- 查看kyc_registry表结构
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'kyc_registry'
ORDER BY ordinal_position;

-- 查看表数据（应该是空的）
SELECT COUNT(*) as kyc_applications_count FROM kyc_applications;
SELECT COUNT(*) as kyc_registry_count FROM kyc_registry;
```

你应该看到：
- `kyc_applications` 表有15个字段
- `kyc_registry` 表有9个字段
- 两个表的计数都是0（因为还没有数据）

---

## 📝 步骤4: （可选）插入测试数据

如果你想测试KYC功能，可以插入一些测试数据：

```sql
-- 插入测试KYC申请
INSERT INTO kyc_applications (
    user_address,
    full_name,
    email,
    phone,
    country,
    id_document_url,
    address_proof_url,
    selfie_url,
    status,
    submitted_at
) VALUES 
(
    '0x742d35Cc6634C0532925a3b8D4C9db96C4b5Da5A',
    'Test User',
    'test@example.com',
    '+1 234 567 8901',
    'United States',
    'ipfs://QmTestIDDoc1',
    'ipfs://QmTestAddressProof1',
    'ipfs://QmTestSelfie1',
    'pending',
    NOW()
);

-- 验证插入
SELECT * FROM kyc_applications;
```

---

## 📝 步骤5: 刷新前端页面

1. 回到浏览器中的前端页面
2. 按 `Ctrl + Shift + R` (Windows) 或 `Cmd + Shift + R` (Mac) 强制刷新
3. 或者直接关闭并重新打开页面

现在406错误应该消失了！

---

## 🔍 故障排除

### 问题1: 仍然看到406错误

**解决方案**:
1. 确认表已创建：在Supabase左侧菜单点击 **Table Editor**，查看是否有 `kyc_applications` 和 `kyc_registry` 表
2. 检查环境变量：确认 `user-frontend/.env.local` 中的 `NEXT_PUBLIC_SUPABASE_URL` 和 `NEXT_PUBLIC_SUPABASE_ANON_KEY` 正确
3. 重启开发服务器：
   ```bash
   # 停止服务器 (Ctrl+C)
   # 重新启动
   cd user-frontend
   npm run dev
   ```

### 问题2: SQL执行失败

**可能原因**:
- UUID扩展未启用
- 表已存在但结构不同

**解决方案**:
1. 先删除旧表（如果存在）：
   ```sql
   DROP TABLE IF EXISTS kyc_applications CASCADE;
   DROP TABLE IF EXISTS kyc_registry CASCADE;
   ```
2. 重新运行创建表的SQL

### 问题3: RLS权限错误

**解决方案**:
暂时禁用RLS（仅用于开发测试）：
```sql
ALTER TABLE kyc_applications DISABLE ROW LEVEL SECURITY;
ALTER TABLE kyc_registry DISABLE ROW LEVEL SECURITY;
```

---

## ✅ 验证成功

完成以上步骤后，你应该能够：

1. ✅ 访问 `http://localhost:3000/kyc` 不再看到406错误
2. ✅ 看到KYC申请表单
3. ✅ 能够填写并提交KYC申请
4. ✅ 在Supabase Table Editor中看到提交的数据

---

## 📸 截图参考

### Supabase SQL编辑器位置
```
Supabase Dashboard
├── Project: znykfhrqmsdeebjitnnf
│   ├── Table Editor  ← 查看表
│   ├── SQL Editor    ← 运行SQL（在这里）
│   ├── Database
│   └── ...
```

### 成功创建表后的Table Editor
你应该看到：
- `kyc_applications` 表（15列）
- `kyc_registry` 表（9列）

---

## 🎉 完成！

现在你的Supabase数据库已经准备好了，可以开始使用KYC功能了！

如果还有问题，请检查：
1. Supabase项目是否处于活动状态
2. 环境变量是否正确配置
3. 开发服务器是否已重启

需要帮助？查看 `docs/KYC_SETUP_GUIDE.md` 获取更多信息。

