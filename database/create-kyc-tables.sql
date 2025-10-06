-- =============================================
-- 创建KYC相关表（独立脚本）
-- 在Supabase SQL编辑器中运行此脚本
-- =============================================

-- 1. 确保UUID扩展已启用
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. 创建KYC注册表（链上状态镜像）
CREATE TABLE IF NOT EXISTS kyc_registry (
  id SERIAL PRIMARY KEY,
  user_address VARCHAR(42) UNIQUE NOT NULL,
  is_approved BOOLEAN NOT NULL DEFAULT FALSE,
  approved_at TIMESTAMPTZ,
  approved_by VARCHAR(42), -- 改为VARCHAR，不依赖admin_users表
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
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','under_review')),
  rejection_reason TEXT,
  reviewed_by VARCHAR(42), -- 改为VARCHAR，存储钱包地址
  submitted_at TIMESTAMPTZ DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

-- 4. 创建索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_kyc_applications_user_address ON kyc_applications(user_address);
CREATE INDEX IF NOT EXISTS idx_kyc_applications_status ON kyc_applications(status);
CREATE INDEX IF NOT EXISTS idx_kyc_applications_submitted_at ON kyc_applications(submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_kyc_registry_user_address ON kyc_registry(user_address);
CREATE INDEX IF NOT EXISTS idx_kyc_registry_is_approved ON kyc_registry(is_approved);

-- 5. 创建更新时间触发器函数
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 6. 为kyc_registry表添加更新时间触发器
DROP TRIGGER IF EXISTS update_kyc_registry_updated_at ON kyc_registry;
CREATE TRIGGER update_kyc_registry_updated_at
    BEFORE UPDATE ON kyc_registry
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 7. 启用行级安全（RLS）
ALTER TABLE kyc_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE kyc_registry ENABLE ROW LEVEL SECURITY;

-- 8. 创建RLS策略

-- kyc_applications表的策略
-- 允许所有人插入（提交申请）
DROP POLICY IF EXISTS "Allow insert for authenticated users" ON kyc_applications;
CREATE POLICY "Allow insert for authenticated users"
ON kyc_applications FOR INSERT
TO public
WITH CHECK (true);

-- 允许用户查看自己的申请
DROP POLICY IF EXISTS "Allow users to view their own applications" ON kyc_applications;
CREATE POLICY "Allow users to view their own applications"
ON kyc_applications FOR SELECT
TO public
USING (true); -- 暂时允许所有人查看，后续可以改为 user_address = current_user_address

-- 允许管理员查看所有申请
DROP POLICY IF EXISTS "Allow admins to view all applications" ON kyc_applications;
CREATE POLICY "Allow admins to view all applications"
ON kyc_applications FOR SELECT
TO public
USING (true);

-- 允许管理员更新申请
DROP POLICY IF EXISTS "Allow admins to update applications" ON kyc_applications;
CREATE POLICY "Allow admins to update applications"
ON kyc_applications FOR UPDATE
TO public
USING (true)
WITH CHECK (true);

-- kyc_registry表的策略
-- 允许所有人查看
DROP POLICY IF EXISTS "Allow public to view kyc_registry" ON kyc_registry;
CREATE POLICY "Allow public to view kyc_registry"
ON kyc_registry FOR SELECT
TO public
USING (true);

-- 允许管理员插入和更新
DROP POLICY IF EXISTS "Allow admins to insert kyc_registry" ON kyc_registry;
CREATE POLICY "Allow admins to insert kyc_registry"
ON kyc_registry FOR INSERT
TO public
WITH CHECK (true);

DROP POLICY IF EXISTS "Allow admins to update kyc_registry" ON kyc_registry;
CREATE POLICY "Allow admins to update kyc_registry"
ON kyc_registry FOR UPDATE
TO public
USING (true)
WITH CHECK (true);

-- 9. 验证表创建
SELECT 'kyc_applications table created' as status, COUNT(*) as row_count FROM kyc_applications;
SELECT 'kyc_registry table created' as status, COUNT(*) as row_count FROM kyc_registry;

-- 10. 显示表结构
\d kyc_applications;
\d kyc_registry;

-- 完成！
SELECT '✅ KYC tables created successfully!' as message;

