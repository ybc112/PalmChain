-- =============================================
-- 创建KYC表（简化版本）
-- 复制此脚本到Supabase SQL编辑器并运行
-- =============================================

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

