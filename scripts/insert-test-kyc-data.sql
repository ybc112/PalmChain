-- =============================================
-- 插入测试KYC数据
-- =============================================

-- 注意：在运行此脚本前，请确保已经运行了 database/test.sql 创建表结构

-- 插入测试KYC申请（pending状态）
INSERT INTO kyc_applications (
    user_address,
    full_name,
    email,
    phone,
    country,
    id_document_url,
    address_proof_url,
    selfie_url,
    status,
    submitted_at
) VALUES 
(
    '0x742d35Cc6634C0532925a3b8D4C9db96C4b5Da5A',
    'Alice Johnson',
    'alice@example.com',
    '+1 234 567 8901',
    'United States',
    'ipfs://QmTestIDDoc1',
    'ipfs://QmTestAddressProof1',
    'ipfs://QmTestSelfie1',
    'pending',
    NOW() - INTERVAL '2 hours'
),
(
    '0x8ba1f109551bD432803012645Hac136c30C6213C',
    'Bob Smith',
    'bob@example.com',
    '+44 20 7946 0958',
    'United Kingdom',
    'ipfs://QmTestIDDoc2',
    'ipfs://QmTestAddressProof2',
    'ipfs://QmTestSelfie2',
    'under_review',
    NOW() - INTERVAL '1 day'
);

-- 插入测试KYC申请（approved状态）
INSERT INTO kyc_applications (
    user_address,
    full_name,
    email,
    phone,
    country,
    id_document_url,
    address_proof_url,
    selfie_url,
    status,
    reviewed_by,
    submitted_at,
    reviewed_at
) VALUES 
(
    '0x5ce38CfB6698c437d76436DF6d5f30355FDE6a8c',
    'Charlie Brown',
    'charlie@example.com',
    '+65 6123 4567',
    'Singapore',
    'ipfs://QmTestIDDoc3',
    'ipfs://QmTestAddressProof3',
    'ipfs://QmTestSelfie3',
    'approved',
    (SELECT id FROM admin_users WHERE username = 'admin' LIMIT 1),
    NOW() - INTERVAL '3 days',
    NOW() - INTERVAL '2 days'
);

-- 插入测试KYC申请（rejected状态）
INSERT INTO kyc_applications (
    user_address,
    full_name,
    email,
    phone,
    country,
    id_document_url,
    address_proof_url,
    selfie_url,
    status,
    rejection_reason,
    reviewed_by,
    submitted_at,
    reviewed_at
) VALUES 
(
    '0x9876543210abcdef9876543210abcdef98765432',
    'David Lee',
    'david@example.com',
    '+82 2 1234 5678',
    'South Korea',
    'ipfs://QmTestIDDoc4',
    'ipfs://QmTestAddressProof4',
    'ipfs://QmTestSelfie4',
    'rejected',
    'The ID document image is not clear. Please resubmit with a higher quality photo.',
    (SELECT id FROM admin_users WHERE username = 'admin' LIMIT 1),
    NOW() - INTERVAL '5 days',
    NOW() - INTERVAL '4 days'
);

-- 插入对应的KYC注册表记录（只有approved的用户）
INSERT INTO kyc_registry (
    user_address,
    is_approved,
    approved_at,
    approved_by
) VALUES 
(
    '0x5ce38CfB6698c437d76436DF6d5f30355FDE6a8c',
    true,
    NOW() - INTERVAL '2 days',
    (SELECT id FROM admin_users WHERE username = 'admin' LIMIT 1)
)
ON CONFLICT (user_address) DO UPDATE SET
    is_approved = EXCLUDED.is_approved,
    approved_at = EXCLUDED.approved_at,
    approved_by = EXCLUDED.approved_by;

-- 验证插入的数据
SELECT 
    'KYC Applications' as table_name, 
    COUNT(*) as count,
    COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending,
    COUNT(CASE WHEN status = 'under_review' THEN 1 END) as under_review,
    COUNT(CASE WHEN status = 'approved' THEN 1 END) as approved,
    COUNT(CASE WHEN status = 'rejected' THEN 1 END) as rejected
FROM kyc_applications;

SELECT 
    'KYC Registry' as table_name,
    COUNT(*) as count,
    COUNT(CASE WHEN is_approved = true THEN 1 END) as approved
FROM kyc_registry;

-- 查看所有KYC申请
SELECT 
    user_address,
    full_name,
    email,
    country,
    status,
    submitted_at,
    reviewed_at
FROM kyc_applications
ORDER BY submitted_at DESC;

-- 查看KYC注册表
SELECT 
    user_address,
    is_approved,
    approved_at
FROM kyc_registry;

