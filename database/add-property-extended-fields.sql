-- =============================================
-- 添加房产扩展字段
-- 包含房产详情、财务信息、法律合规等
-- =============================================

-- 1. 房产基本信息扩展
DO $$ 
BEGIN
    -- 房产类型
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='property_type'
    ) THEN
        ALTER TABLE properties ADD COLUMN property_type VARCHAR(50);
        COMMENT ON COLUMN properties.property_type IS '房产类型: residential, commercial, industrial, land';
    END IF;

    -- 房产面积（平方米）
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='property_size'
    ) THEN
        ALTER TABLE properties ADD COLUMN property_size DECIMAL(10, 2);
        COMMENT ON COLUMN properties.property_size IS '房产面积（平方米）';
    END IF;

    -- 建造年份
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='year_built'
    ) THEN
        ALTER TABLE properties ADD COLUMN year_built INTEGER;
        COMMENT ON COLUMN properties.year_built IS '建造年份';
    END IF;

    -- 卧室数量
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='bedrooms'
    ) THEN
        ALTER TABLE properties ADD COLUMN bedrooms INTEGER;
        COMMENT ON COLUMN properties.bedrooms IS '卧室数量（住宅类型）';
    END IF;

    -- 浴室数量
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='bathrooms'
    ) THEN
        ALTER TABLE properties ADD COLUMN bathrooms INTEGER;
        COMMENT ON COLUMN properties.bathrooms IS '浴室数量（住宅类型）';
    END IF;

    -- 完整地址
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='full_address'
    ) THEN
        ALTER TABLE properties ADD COLUMN full_address TEXT;
        COMMENT ON COLUMN properties.full_address IS '完整地址（街道、城市、邮编、国家）';
    END IF;

    -- 城市
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='city'
    ) THEN
        ALTER TABLE properties ADD COLUMN city VARCHAR(100);
        COMMENT ON COLUMN properties.city IS '城市';
    END IF;

    -- 国家
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='country'
    ) THEN
        ALTER TABLE properties ADD COLUMN country VARCHAR(100);
        COMMENT ON COLUMN properties.country IS '国家';
    END IF;

    -- 邮编
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='postal_code'
    ) THEN
        ALTER TABLE properties ADD COLUMN postal_code VARCHAR(20);
        COMMENT ON COLUMN properties.postal_code IS '邮政编码';
    END IF;

    -- 经度
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='latitude'
    ) THEN
        ALTER TABLE properties ADD COLUMN latitude DECIMAL(10, 8);
        COMMENT ON COLUMN properties.latitude IS '纬度（用于地图显示）';
    END IF;

    -- 纬度
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='longitude'
    ) THEN
        ALTER TABLE properties ADD COLUMN longitude DECIMAL(11, 8);
        COMMENT ON COLUMN properties.longitude IS '经度（用于地图显示）';
    END IF;
END $$;

-- 2. 财务信息扩展
DO $$ 
BEGIN
    -- 月租金收入
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='monthly_rental_income'
    ) THEN
        ALTER TABLE properties ADD COLUMN monthly_rental_income DECIMAL(20, 2);
        COMMENT ON COLUMN properties.monthly_rental_income IS '月租金收入（USD）';
    END IF;

    -- 年度房产税
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='annual_property_tax'
    ) THEN
        ALTER TABLE properties ADD COLUMN annual_property_tax DECIMAL(20, 2);
        COMMENT ON COLUMN properties.annual_property_tax IS '年度房产税（USD）';
    END IF;

    -- 管理费百分比
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='management_fee_pct'
    ) THEN
        ALTER TABLE properties ADD COLUMN management_fee_pct DECIMAL(5, 2);
        COMMENT ON COLUMN properties.management_fee_pct IS '管理费百分比（%）';
    END IF;

    -- 年度运营成本
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='annual_operating_expenses'
    ) THEN
        ALTER TABLE properties ADD COLUMN annual_operating_expenses DECIMAL(20, 2);
        COMMENT ON COLUMN properties.annual_operating_expenses IS '年度运营成本（USD）';
    END IF;

    -- 入住率
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='occupancy_rate'
    ) THEN
        ALTER TABLE properties ADD COLUMN occupancy_rate DECIMAL(5, 2);
        COMMENT ON COLUMN properties.occupancy_rate IS '入住率（%）';
    END IF;
END $$;

-- 3. 法律/合规信息
DO $$ 
BEGIN
    -- 房产所有者
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='property_owner'
    ) THEN
        ALTER TABLE properties ADD COLUMN property_owner VARCHAR(200);
        COMMENT ON COLUMN properties.property_owner IS '房产所有者名称';
    END IF;

    -- 法律实体
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='legal_entity'
    ) THEN
        ALTER TABLE properties ADD COLUMN legal_entity VARCHAR(200);
        COMMENT ON COLUMN properties.legal_entity IS '法律实体';
    END IF;

    -- 房产注册号
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='registration_number'
    ) THEN
        ALTER TABLE properties ADD COLUMN registration_number VARCHAR(100);
        COMMENT ON COLUMN properties.registration_number IS '房产注册号';
    END IF;

    -- 合规状态
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='compliance_status'
    ) THEN
        ALTER TABLE properties ADD COLUMN compliance_status VARCHAR(50);
        COMMENT ON COLUMN properties.compliance_status IS '合规状态: pending, approved, rejected';
    END IF;

    -- 最近评估日期
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='last_appraisal_date'
    ) THEN
        ALTER TABLE properties ADD COLUMN last_appraisal_date DATE;
        COMMENT ON COLUMN properties.last_appraisal_date IS '最近评估日期';
    END IF;

    -- 保险信息
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='insurance_info'
    ) THEN
        ALTER TABLE properties ADD COLUMN insurance_info TEXT;
        COMMENT ON COLUMN properties.insurance_info IS '保险信息（JSON格式）';
    END IF;
END $$;

-- 4. 投资限制扩展
DO $$ 
BEGIN
    -- 融资目标
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='funding_goal'
    ) THEN
        ALTER TABLE properties ADD COLUMN funding_goal DECIMAL(20, 2);
        COMMENT ON COLUMN properties.funding_goal IS '融资目标（USD）';
    END IF;

    -- 软顶（最低融资额）
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='soft_cap'
    ) THEN
        ALTER TABLE properties ADD COLUMN soft_cap DECIMAL(20, 2);
        COMMENT ON COLUMN properties.soft_cap IS '软顶 - 最低融资额（USD）';
    END IF;

    -- 硬顶（最高融资额）
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='hard_cap'
    ) THEN
        ALTER TABLE properties ADD COLUMN hard_cap DECIMAL(20, 2);
        COMMENT ON COLUMN properties.hard_cap IS '硬顶 - 最高融资额（USD）';
    END IF;

    -- 锁定期（天数）
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='lockup_period_days'
    ) THEN
        ALTER TABLE properties ADD COLUMN lockup_period_days INTEGER;
        COMMENT ON COLUMN properties.lockup_period_days IS '锁定期（天数）- 购买后多久可以转让';
    END IF;

    -- 是否仅限白名单
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='whitelist_only'
    ) THEN
        ALTER TABLE properties ADD COLUMN whitelist_only BOOLEAN DEFAULT FALSE;
        COMMENT ON COLUMN properties.whitelist_only IS '是否仅限白名单投资者';
    END IF;

    -- 转让限制说明
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='properties' AND column_name='transfer_restrictions'
    ) THEN
        ALTER TABLE properties ADD COLUMN transfer_restrictions TEXT;
        COMMENT ON COLUMN properties.transfer_restrictions IS '转让限制说明';
    END IF;
END $$;

-- 5. 验证所有新增字段
SELECT 
    column_name, 
    data_type,
    is_nullable, 
    column_default,
    col_description('properties'::regclass, ordinal_position) as description
FROM information_schema.columns
WHERE table_name = 'properties'
  AND column_name IN (
    'property_type', 'property_size', 'year_built', 'bedrooms', 'bathrooms',
    'full_address', 'city', 'country', 'postal_code', 'latitude', 'longitude',
    'monthly_rental_income', 'annual_property_tax', 'management_fee_pct', 
    'annual_operating_expenses', 'occupancy_rate',
    'property_owner', 'legal_entity', 'registration_number', 'compliance_status',
    'last_appraisal_date', 'insurance_info',
    'funding_goal', 'soft_cap', 'hard_cap', 'lockup_period_days', 
    'whitelist_only', 'transfer_restrictions'
  )
ORDER BY ordinal_position;

