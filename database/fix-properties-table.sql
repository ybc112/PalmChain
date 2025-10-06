-- =============================================
-- 修复properties表的NOT NULL约束
-- 允许在mint NFT之前创建property
-- =============================================

-- 1. 将property_nft_contract改为可选（允许NULL）
ALTER TABLE properties 
ALTER COLUMN property_nft_contract DROP NOT NULL;

-- 2. 将property_token_id改为可选（允许NULL）
ALTER TABLE properties 
ALTER COLUMN property_token_id DROP NOT NULL;

-- 3. 为这两个字段设置默认值（可选，方便后续查询）
ALTER TABLE properties 
ALTER COLUMN property_nft_contract SET DEFAULT NULL;

ALTER TABLE properties 
ALTER COLUMN property_token_id SET DEFAULT NULL;

-- 验证修改
SELECT 
    column_name, 
    is_nullable, 
    column_default
FROM information_schema.columns
WHERE table_name = 'properties'
  AND column_name IN ('property_nft_contract', 'property_token_id');
