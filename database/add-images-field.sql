-- 添加 images 字段到 properties 表
-- 用于存储房产图片的 IPFS URI 数组

ALTER TABLE properties
ADD COLUMN IF NOT EXISTS images TEXT[] DEFAULT '{}';

-- 添加注释
COMMENT ON COLUMN properties.images IS '房产图片的IPFS URI数组，例如: {ipfs://QmXxx, ipfs://QmYyy}';

-- 示例：更新现有数据（如果需要）
-- UPDATE properties
-- SET images = ARRAY['ipfs://QmExampleHash1', 'ipfs://QmExampleHash2']
-- WHERE id = 1;
