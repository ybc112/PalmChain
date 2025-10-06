-- =============================================
-- 添加 Offering 相关字段到 properties 表
-- 用于存储发售配置信息
-- =============================================

-- 1. 添加 quote_token 字段（报价代币地址）
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='quote_token'
    ) THEN
        ALTER TABLE properties ADD COLUMN quote_token VARCHAR(42);
        COMMENT ON COLUMN properties.quote_token IS '报价代币合约地址（如USDC）';
    END IF;
END $$;

-- 2. 添加 start_time 字段（发售开始时间戳）
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='start_time'
    ) THEN
        ALTER TABLE properties ADD COLUMN start_time BIGINT DEFAULT 0;
        COMMENT ON COLUMN properties.start_time IS '发售开始时间（Unix时间戳）';
    END IF;
END $$;

-- 3. 添加 end_time 字段（发售结束时间戳）
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='end_time'
    ) THEN
        ALTER TABLE properties ADD COLUMN end_time BIGINT DEFAULT 0;
        COMMENT ON COLUMN properties.end_time IS '发售结束时间（Unix时间戳）';
    END IF;
END $$;

-- 4. 添加 min_per_tx 字段（单笔最小购买数量）
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='min_per_tx'
    ) THEN
        ALTER TABLE properties ADD COLUMN min_per_tx INTEGER DEFAULT 1;
        COMMENT ON COLUMN properties.min_per_tx IS '单笔交易最小购买份额数';
    END IF;
END $$;

-- 5. 添加 max_per_wallet 字段（每个钱包最大购买数量）
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='max_per_wallet'
    ) THEN
        ALTER TABLE properties ADD COLUMN max_per_wallet INTEGER DEFAULT 10000;
        COMMENT ON COLUMN properties.max_per_wallet IS '每个钱包最大购买份额数';
    END IF;
END $$;

-- 6. 添加 beneficiary 字段（收款地址）
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='beneficiary'
    ) THEN
        ALTER TABLE properties ADD COLUMN beneficiary VARCHAR(42);
        COMMENT ON COLUMN properties.beneficiary IS '收款地址（接收购买款项）';
    END IF;
END $$;

-- 7. 添加 active 字段（发售是否激活）
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='active'
    ) THEN
        ALTER TABLE properties ADD COLUMN active BOOLEAN DEFAULT FALSE;
        COMMENT ON COLUMN properties.active IS '发售是否激活（true=可购买，false=暂停）';
    END IF;
END $$;

-- 8. 验证所有字段已添加
SELECT 
    column_name, 
    data_type,
    is_nullable, 
    column_default,
    col_description('properties'::regclass, ordinal_position) as description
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

-- 9. 显示完整的 properties 表结构
SELECT 
    column_name, 
    data_type,
    is_nullable, 
    column_default
FROM information_schema.columns
WHERE table_name = 'properties'
ORDER BY ordinal_position;

-- 完成！
SELECT '✅ Offering fields added to properties table successfully!' as message;

