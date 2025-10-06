-- =============================================
-- 更新U2U Testnet合约地址到数据库
-- =============================================

-- 更新合约配置表中的真实地址
UPDATE contract_configs 
SET 
    contract_address = '0xDc544EB386881f13D2E511D1C1669D35E454F9c7',
    deployment_block = 0,
    is_active = true
WHERE network_name = 'u2u-testnet' AND contract_name = 'PropertyNFT';

UPDATE contract_configs 
SET 
    contract_address = '0xfA5b73Df970393bc5952FC4e14b7D04384D0a22f',
    deployment_block = 0,
    is_active = true
WHERE network_name = 'u2u-testnet' AND contract_name = 'KYCRegistry';

UPDATE contract_configs 
SET 
    contract_address = '0xD7e886ADbB40174c1E379238d4e39A345f07019B',
    deployment_block = 0,
    is_active = true
WHERE network_name = 'u2u-testnet' AND contract_name = 'PropertyShares';

UPDATE contract_configs 
SET 
    contract_address = '0x07C1E2588295b73bD0b98F2806AbF13E748b6cC3',
    deployment_block = 0,
    is_active = true
WHERE network_name = 'u2u-testnet' AND contract_name = 'OfferingManager';

UPDATE contract_configs 
SET 
    contract_address = '0xE5Eb108E850304c458F9B548aD5195738C4e77bd',
    deployment_block = 0,
    is_active = true
WHERE network_name = 'u2u-testnet' AND contract_name = 'BookingCalendar';

UPDATE contract_configs 
SET 
    contract_address = '0x04A903665f595Cbff23100EFb7baB3A1059d92C2',
    deployment_block = 0,
    is_active = true
WHERE network_name = 'u2u-testnet' AND contract_name = 'OTCExchange';

-- 添加Revenue Token配置
INSERT INTO contract_configs (network_name, chain_id, contract_name, contract_address, deployment_block, is_active)
VALUES ('u2u-testnet', 2484, 'RevenueToken', '0xeD954C4bC309f41C838E875FAc10bd567F01e3b9', 0, true)
ON CONFLICT (network_name, contract_name) 
DO UPDATE SET 
    contract_address = EXCLUDED.contract_address,
    is_active = EXCLUDED.is_active;

-- 验证更新结果
SELECT 
    contract_name,
    contract_address,
    is_active
FROM contract_configs 
WHERE network_name = 'u2u-testnet'
ORDER BY contract_name;