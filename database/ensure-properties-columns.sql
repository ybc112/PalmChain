-- =============================================
-- 确保properties表有所有必需的列
-- =============================================

-- 1. 添加 total_shares 列（如果不存在）
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='total_shares'
    ) THEN
        ALTER TABLE properties ADD COLUMN total_shares INTEGER DEFAULT 0;
    END IF;
END $$;

-- 2. 添加 price_per_share 列（如果不存在）
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='price_per_share'
    ) THEN
        ALTER TABLE properties ADD COLUMN price_per_share DECIMAL(20, 2) DEFAULT 0;
    END IF;
END $$;

-- 3. 添加 sold_shares 列（如果不存在）
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='sold_shares'
    ) THEN
        ALTER TABLE properties ADD COLUMN sold_shares INTEGER DEFAULT 0;
    END IF;
END $$;

-- 4. 如果 total_value 存在且是 NOT NULL，修改为允许 NULL 或设置默认值
DO $$ 
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='total_value'
    ) THEN
        -- 修改为允许 NULL
        ALTER TABLE properties ALTER COLUMN total_value DROP NOT NULL;
        -- 设置默认值
        ALTER TABLE properties ALTER COLUMN total_value SET DEFAULT '0';
    END IF;
END $$;

-- 5. 查看最终的表结构
SELECT 
    column_name, 
    data_type,
    is_nullable, 
    column_default
FROM information_schema.columns
WHERE table_name = 'properties'
ORDER BY ordinal_position;
