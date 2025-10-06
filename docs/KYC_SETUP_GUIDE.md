# KYC功能设置指南

## 📋 概述

PalmChain的KYC（Know Your Customer）系统允许用户提交身份验证申请，管理员审核后可以批准或拒绝。只有通过KYC验证的用户才能购买房产份额。

## 🏗️ 系统架构

### 1. **用户前端** (`user-frontend`)
- **KYC申请页面**: `/kyc` - 用户提交KYC申请
- **KYC状态页面**: `/kyc/status` - 查看申请状态
- **购买页面**: 自动检查KYC状态，未通过则显示警告

### 2. **管理员后台** (`admin-panel`)
- **KYC审核页面**: `/dashboard/kyc-review` - 审核用户申请
- 支持批准/拒绝申请
- 同时更新链上KYC状态和数据库

### 3. **数据库表**
- `kyc_applications`: 存储KYC申请信息
- `kyc_registry`: 存储KYC批准状态（链上镜像）

### 4. **智能合约**
- `KYCRegistry`: 链上KYC状态管理合约
- 地址: `0xfA5b73Df970393bc5952FC4e14b7D04384D0a22f` (U2U测试网)

## 🚀 快速开始

### 步骤1: 确保数据库表已创建

在Supabase中运行以下SQL（如果还没有运行）:

```sql
-- KYC申请表
CREATE TABLE kyc_applications (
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
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','under_review')),
  rejection_reason TEXT,
  reviewed_by UUID REFERENCES admin_users(id),
  submitted_at TIMESTAMPTZ DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

-- KYC注册表（链上镜像）
CREATE TABLE kyc_registry (
  id SERIAL PRIMARY KEY,
  user_address VARCHAR(42) UNIQUE NOT NULL,
  is_approved BOOLEAN NOT NULL DEFAULT FALSE,
  approved_at TIMESTAMPTZ,
  approved_by UUID REFERENCES admin_users(id),
  revoked_at TIMESTAMPTZ,
  revoked_by UUID REFERENCES admin_users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 创建索引
CREATE INDEX idx_kyc_status ON kyc_applications(status);
CREATE INDEX idx_kyc_submitted ON kyc_applications(submitted_at DESC);
CREATE INDEX idx_kyc_user ON kyc_registry(user_address);
```

### 步骤2: 配置环境变量

#### **用户前端** (`user-frontend/.env.local`)
```bash
# Supabase配置
NEXT_PUBLIC_SUPABASE_URL=https://znykfhrqmsdeebjitnnf.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key

# KYC Registry合约地址
NEXT_PUBLIC_KYC_REGISTRY_ADDRESS=0xfA5b73Df970393bc5952FC4e14b7D04384D0a22f

# Pinata IPFS配置（用于上传KYC文件）
NEXT_PUBLIC_PINATA_JWT=your_pinata_jwt_token
```

#### **管理员后台** (`admin-panel/.env.local`)
```bash
# Supabase配置
NEXT_PUBLIC_SUPABASE_URL=https://znykfhrqmsdeebjitnnf.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# KYC Registry合约地址
NEXT_PUBLIC_KYC_REGISTRY_ADDRESS=0xfA5b73Df970393bc5952FC4e14b7D04384D0a22f
```

### 步骤3: 启动应用

```bash
# 启动用户前端
cd user-frontend
npm run dev

# 启动管理员后台
cd admin-panel
npm run dev
```

## 📝 使用流程

### 用户端流程

1. **连接钱包**
   - 用户访问网站并连接MetaMask钱包

2. **提交KYC申请**
   - 访问 `/kyc` 页面
   - 填写个人信息（姓名、邮箱、电话、国家）
   - 上传文件：
     - 身份证件（护照/驾照/身份证）
     - 地址证明（水电费账单/银行对账单）
     - 自拍照（手持身份证件）
   - 提交申请

3. **查看申请状态**
   - 访问 `/kyc/status` 页面
   - 查看申请状态：
     - ⏳ **Pending**: 等待审核
     - 🔍 **Under Review**: 审核中
     - ✅ **Approved**: 已批准
     - ❌ **Rejected**: 已拒绝（显示拒绝原因）

4. **购买房产份额**
   - 访问房产详情页
   - 如果KYC已批准，可以购买份额
   - 如果KYC未批准，显示警告并提供"Apply Now"按钮

### 管理员端流程

1. **登录管理后台**
   - 访问 `/login` 并连接管理员钱包

2. **审核KYC申请**
   - 访问 `/dashboard/kyc-review` 页面
   - 查看待审核申请列表
   - 点击"View Details"查看申请详情
   - 查看上传的文件（身份证件、地址证明、自拍照）

3. **批准申请**
   - 点击"Approve"按钮
   - 系统会：
     1. 调用智能合约 `KYCRegistry.setKYC(address, true)`
     2. 更新数据库 `kyc_applications` 表状态为 `approved`
     3. 更新 `kyc_registry` 表

4. **拒绝申请**
   - 点击"Reject"按钮
   - 填写拒绝原因
   - 系统会：
     1. 调用智能合约 `KYCRegistry.setKYC(address, false)`
     2. 更新数据库状态为 `rejected`

## 🔐 安全考虑

### 1. **文件存储**
- KYC文件上传到Pinata IPFS
- 使用IPFS哈希存储在数据库中
- 文件命名格式: `KYC_{wallet_address}_{filename}`

### 2. **权限控制**
- 只有管理员可以访问KYC审核页面
- 用户只能查看自己的KYC申请
- 使用Supabase RLS（Row Level Security）保护数据

### 3. **链上验证**
- 购买前检查链上KYC状态
- 智能合约强制执行KYC要求
- 双重验证：数据库 + 链上

## 🛠️ 故障排除

### 问题1: 文件上传失败
**原因**: Pinata JWT token无效或过期
**解决**: 
1. 检查 `NEXT_PUBLIC_PINATA_JWT` 环境变量
2. 在Pinata仪表板生成新的JWT token
3. 更新 `.env.local` 文件

### 问题2: 链上KYC状态不同步
**原因**: 管理员钱包没有权限调用 `setKYC`
**解决**:
1. 确保管理员钱包是KYCRegistry合约的owner
2. 检查合约部署时的owner地址
3. 如需更改，调用合约的 `transferOwnership` 函数

### 问题3: 用户看不到KYC申请页面
**原因**: 路由配置问题
**解决**:
1. 确保 `user-frontend/src/app/kyc/page.tsx` 文件存在
2. 重启开发服务器
3. 清除浏览器缓存

### 问题4: 数据库连接失败
**原因**: Supabase配置错误
**解决**:
1. 检查 `NEXT_PUBLIC_SUPABASE_URL` 和 `NEXT_PUBLIC_SUPABASE_ANON_KEY`
2. 确保Supabase项目处于活动状态
3. 检查数据库表是否已创建

## 📊 数据库查询示例

### 查看所有待审核的KYC申请
```sql
SELECT * FROM kyc_applications 
WHERE status = 'pending' 
ORDER BY submitted_at DESC;
```

### 查看已批准的KYC用户
```sql
SELECT * FROM kyc_registry 
WHERE is_approved = true;
```

### 查看用户的KYC历史
```sql
SELECT * FROM kyc_applications 
WHERE user_address = '0x...' 
ORDER BY submitted_at DESC;
```

## 🔄 工作流程图

```
用户端:
1. 连接钱包 → 2. 填写KYC表单 → 3. 上传文件到IPFS → 4. 提交到数据库 → 5. 等待审核

管理员端:
1. 查看申请列表 → 2. 查看申请详情 → 3. 审核文件 → 4. 批准/拒绝
   ↓
5. 调用智能合约更新链上状态 → 6. 更新数据库状态 → 7. 通知用户

用户购买:
1. 访问房产页面 → 2. 检查链上KYC状态 → 3. 如果通过，允许购买 → 4. 如果未通过，显示警告
```

## 📞 支持

如有问题，请联系开发团队或查看以下资源：
- Supabase文档: https://supabase.com/docs
- Pinata文档: https://docs.pinata.cloud
- U2U Network文档: https://docs.u2u.xyz

## 🎉 完成！

现在你的KYC系统已经完全配置好了！用户可以提交申请，管理员可以审核，系统会自动同步链上状态。

