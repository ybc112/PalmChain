-- 检查和修复图片显示问题

-- 1. 检查 images 字段是否存在
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'properties' AND column_name = 'images';

-- 2. 如果上面返回空，说明字段不存在，执行：
ALTER TABLE properties ADD COLUMN IF NOT EXISTS images TEXT[] DEFAULT '{}';

-- 3. 查看当前房产的 images 数据
SELECT id, name, images FROM properties;

-- 4. 给测试房产添加示例图片（将 1 替换成您的房产 ID）
UPDATE properties
SET images = ARRAY[
  'https://images.unsplash.com/photo-1568605114967-8130f3a36994',
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750',
  'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9'
]
WHERE id = 1;

-- 5. 验证更新
SELECT id, name, array_length(images, 1) as image_count, images
FROM properties
WHERE id = 1;
