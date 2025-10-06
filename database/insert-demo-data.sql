-- =============================================
-- 插入演示数据到PalmChain数据库
-- =============================================

-- 插入演示房产
INSERT INTO properties (
    property_nft_contract, 
    property_token_id, 
    name, 
    location, 
    description,
    total_value, 
    expected_return_pct,
    metadata_uri, 
    legal_docs_uri,
    appraised_value,
    status
) VALUES 
(
    '0xDc544EB386881f13D2E511D1C1669D35E454F9c7',
    1,
    'Da Nang Luxury Beach Villa',
    'Da Nang, Vietnam',
    'A stunning beachfront villa with panoramic ocean views, featuring 4 bedrooms, private pool, and direct beach access. Perfect for vacation rentals and investment.',
    500000.00,
    8.5,
    'https://ipfs.io/ipfs/QmPropertyMetadata1',
    'https://ipfs.io/ipfs/QmLegalDocs1',
    520000.00,
    'active'
),
(
    '0xDc544EB386881f13D2E511D1C1669D35E454F9c7',
    2,
    'Ho Chi Minh City Penthouse',
    'Ho Chi Minh City, Vietnam',
    'Modern penthouse in the heart of District 1, featuring city skyline views, premium amenities, and prime location for business travelers.',
    750000.00,
    7.2,
    'https://ipfs.io/ipfs/QmPropertyMetadata2',
    'https://ipfs.io/ipfs/QmLegalDocs2',
    780000.00,
    'active'
);

-- 插入对应的NFT代币记录
INSERT INTO property_tokens (
    contract_address, 
    token_id, 
    owner_address, 
    token_uri, 
    property_id
) VALUES 
(
    '0xDc544EB386881f13D2E511D1C1669D35E454F9c7',
    1,
    '0x5ce38CfB6698c437d76436DF6d5f30355FDE6a8c',
    'https://ipfs.io/ipfs/QmPropertyMetadata1',
    1
),
(
    '0xDc544EB386881f13D2E511D1C1669D35E454F9c7',
    2,
    '0x5ce38CfB6698c437d76436DF6d5f30355FDE6a8c',
    'https://ipfs.io/ipfs/QmPropertyMetadata2',
    2
);

-- 插入发行批次
INSERT INTO offerings (
    property_id,
    quote_token,
    quote_token_symbol,
    price_per_share,
    start_ts,
    end_ts,
    min_per_tx,
    max_per_wallet,
    total_cap,
    total_sold,
    beneficiary_address,
    status
) VALUES 
(
    1,
    '0xeD954C4bC309f41C838E875FAc10bd567F01e3b9',
    'USDT',
    100.00,
    NOW(),
    NOW() + INTERVAL '30 days',
    1.00,
    1000.00,
    5000.00,
    150.00,
    '0x5ce38CfB6698c437d76436DF6d5f30355FDE6a8c',
    'active'
),
(
    2,
    '0xeD954C4bC309f41C838E875FAc10bd567F01e3b9',
    'USDT',
    150.00,
    NOW(),
    NOW() + INTERVAL '45 days',
    1.00,
    2000.00,
    5000.00,
    75.00,
    '0x5ce38CfB6698c437d76436DF6d5f30355FDE6a8c',
    'active'
);

-- 插入演示购买记录
INSERT INTO offering_purchases (
    offering_id,
    property_id,
    buyer_address,
    shares_amount,
    cost_amount,
    quote_token,
    tx_hash,
    block_number,
    log_index
) VALUES 
(
    1,
    1,
    '0x742d35Cc6634C0532925a3b8D4C9db96C4b5Da5A',
    50.00,
    5000.00,
    '0xeD954C4bC309f41C838E875FAc10bd567F01e3b9',
    '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
    12345678,
    0
),
(
    1,
    1,
    '0x8ba1f109551bD432803012645Hac136c30C6213C',
    100.00,
    10000.00,
    '0xeD954C4bC309f41C838E875FAc10bd567F01e3b9',
    '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
    12345679,
    1
),
(
    2,
    2,
    '0x742d35Cc6634C0532925a3b8D4C9db96C4b5Da5A',
    75.00,
    11250.00,
    '0xeD954C4bC309f41C838E875FAc10bd567F01e3b9',
    '0xfedcba0987654321fedcba0987654321fedcba0987654321fedcba0987654321',
    12345680,
    0
);

-- 插入对应的持仓记录
INSERT INTO property_shares_positions (
    property_id,
    investor_address,
    balance,
    total_purchased,
    total_sold,
    avg_cost_per_share
) VALUES 
(
    1,
    '0x742d35Cc6634C0532925a3b8D4C9db96C4b5Da5A',
    50.00,
    50.00,
    0.00,
    100.00
),
(
    1,
    '0x8ba1f109551bD432803012645Hac136c30C6213C',
    100.00,
    100.00,
    0.00,
    100.00
),
(
    2,
    '0x742d35Cc6634C0532925a3b8D4C9db96C4b5Da5A',
    75.00,
    75.00,
    0.00,
    150.00
);

-- 插入KYC记录
INSERT INTO kyc_registry (
    user_address,
    is_approved,
    approved_at
) VALUES 
(
    '0x742d35Cc6634C0532925a3b8D4C9db96C4b5Da5A',
    true,
    NOW()
),
(
    '0x8ba1f109551bD432803012645Hac136c30C6213C',
    true,
    NOW()
);

-- 插入演示预订
INSERT INTO bookings (
    property_id,
    user_address,
    start_date,
    end_date,
    total_days,
    booking_type,
    status,
    total_cost,
    daily_rate
) VALUES 
(
    1,
    '0x742d35Cc6634C0532925a3b8D4C9db96C4b5Da5A',
    CURRENT_DATE + INTERVAL '7 days',
    CURRENT_DATE + INTERVAL '14 days',
    7,
    'investor',
    'active',
    0.00,
    0.00
),
(
    1,
    '0x8ba1f109551bD432803012645Hac136c30C6213C',
    CURRENT_DATE + INTERVAL '21 days',
    CURRENT_DATE + INTERVAL '25 days',
    4,
    'investor',
    'active',
    0.00,
    0.00
);

-- 插入OTC演示订单
INSERT INTO otc_orders (
    ask_id,
    property_id,
    seller_address,
    quote_token,
    quote_token_symbol,
    original_amount,
    remaining_amount,
    price_per_share,
    fee_bps,
    status
) VALUES 
(
    1,
    1,
    '0x8ba1f109551bD432803012645Hac136c30C6213C',
    '0xeD954C4bC309f41C838E875FAc10bd567F01e3b9',
    'USDT',
    25.00,
    25.00,
    105.00,
    50,
    'open'
);

-- 插入分红周期演示
INSERT INTO revenue_cycles (
    property_id,
    revenue_token,
    token_symbol,
    total_amount,
    eligible_shares,
    per_share_amount,
    investor_count,
    status,
    scheduled_at
) VALUES 
(
    1,
    '0xeD954C4bC309f41C838E875FAc10bd567F01e3b9',
    'USDT',
    1500.00,
    150.00,
    10.00,
    2,
    'completed',
    NOW() - INTERVAL '7 days'
);

-- 插入分红支付记录
INSERT INTO revenue_payouts (
    cycle_id,
    property_id,
    investor_address,
    shares_held,
    amount,
    claimed,
    claimed_at
) VALUES 
(
    1,
    1,
    '0x742d35Cc6634C0532925a3b8D4C9db96C4b5Da5A',
    50.00,
    500.00,
    true,
    NOW() - INTERVAL '6 days'
),
(
    1,
    1,
    '0x8ba1f109551bD432803012645Hac136c30C6213C',
    100.00,
    1000.00,
    true,
    NOW() - INTERVAL '6 days'
);

-- 验证插入的数据
SELECT 'Properties' as table_name, COUNT(*) as count FROM properties
UNION ALL
SELECT 'Property Tokens', COUNT(*) FROM property_tokens
UNION ALL
SELECT 'Offerings', COUNT(*) FROM offerings
UNION ALL
SELECT 'Purchases', COUNT(*) FROM offering_purchases
UNION ALL
SELECT 'Positions', COUNT(*) FROM property_shares_positions
UNION ALL
SELECT 'KYC Registry', COUNT(*) FROM kyc_registry
UNION ALL
SELECT 'Bookings', COUNT(*) FROM bookings
UNION ALL
SELECT 'OTC Orders', COUNT(*) FROM otc_orders
UNION ALL
SELECT 'Revenue Cycles', COUNT(*) FROM revenue_cycles
UNION ALL
SELECT 'Revenue Payouts', COUNT(*) FROM revenue_payouts;

-- 查看房产概览
SELECT * FROM property_overview;

-- 查看投资者持仓
SELECT * FROM investor_portfolio;