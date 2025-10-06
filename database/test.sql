-- =============================================
-- PalmChain 数据库表结构 (Supabase版本)
-- =============================================

-- 启用必要的扩展
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- =============================================
-- 1. 管理员与审计系统
-- =============================================

-- 管理员用户表
CREATE TABLE admin_users (
id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
username VARCHAR(50) UNIQUE NOT NULL,
wallet_address VARCHAR(42) UNIQUE,
role VARCHAR(32) NOT NULL CHECK (role IN ('SUPER_ADMIN','PROPERTY_ADMIN','FINANCE_ADMIN','COMPLIANCE_ADMIN','SUPPORT_ADMIN')),
name VARCHAR(100) NOT NULL,
email VARCHAR(100),
is_active BOOLEAN DEFAULT TRUE,
created_at TIMESTAMPTZ DEFAULT NOW(),
updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 审计日志表
CREATE TABLE audit_logs (
id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
admin_id UUID REFERENCES admin_users(id),
action VARCHAR(100) NOT NULL,
target_type VARCHAR(50),
target_id VARCHAR(100),
details JSONB,
ip_address INET,
user_agent TEXT,
created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- 2. 房产与NFT系统
-- =============================================

-- 房产主表
CREATE TABLE properties (
id SERIAL PRIMARY KEY,
property_nft_contract VARCHAR(42) NOT NULL,
property_token_id INTEGER UNIQUE NOT NULL,
name VARCHAR(200) NOT NULL,
location VARCHAR(200) NOT NULL,
description TEXT,
total_value NUMERIC(38,18) NOT NULL,
expected_return_pct NUMERIC(10,4),
status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive','maintenance','sold')),
metadata_uri TEXT,
legal_docs_uri TEXT,
appraised_value NUMERIC(38,18),
created_by UUID REFERENCES admin_users(id),
created_at TIMESTAMPTZ DEFAULT NOW(),
updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- NFT代币表
CREATE TABLE property_tokens (
id SERIAL PRIMARY KEY,
contract_address VARCHAR(42) NOT NULL,
token_id INTEGER NOT NULL,
owner_address VARCHAR(42),
token_uri TEXT,
property_id INTEGER REFERENCES properties(id),
created_at TIMESTAMPTZ DEFAULT NOW(),
UNIQUE(contract_address, token_id)
);

-- =============================================
-- 3. 份额与持仓系统
-- =============================================

-- 份额持仓聚合表
CREATE TABLE property_shares_positions (
id SERIAL PRIMARY KEY,
property_id INTEGER REFERENCES properties(id),
investor_address VARCHAR(42) NOT NULL,
balance NUMERIC(38,18) NOT NULL DEFAULT 0,
total_purchased NUMERIC(38,18) NOT NULL DEFAULT 0,
total_sold NUMERIC(38,18) NOT NULL DEFAULT 0,
avg_cost_per_share NUMERIC(38,18) DEFAULT 0,
last_updated TIMESTAMPTZ DEFAULT NOW(),
UNIQUE(property_id, investor_address)
);

-- 份额转移记录表
CREATE TABLE property_shares_transfers (
id SERIAL PRIMARY KEY,
property_id INTEGER REFERENCES properties(id),
from_address VARCHAR(42),
to_address VARCHAR(42) NOT NULL,
amount NUMERIC(38,18) NOT NULL,
tx_hash VARCHAR(66) NOT NULL,
block_number BIGINT,
log_index INTEGER,
created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- 4. 一级市场发行系统
-- =============================================

-- 发行批次表
CREATE TABLE offerings (
id SERIAL PRIMARY KEY,
property_id INTEGER REFERENCES properties(id),
quote_token VARCHAR(42) NOT NULL,
quote_token_symbol VARCHAR(10) DEFAULT 'USDT',
price_per_share NUMERIC(38,18) NOT NULL,
start_ts TIMESTAMPTZ NOT NULL,
end_ts TIMESTAMPTZ NOT NULL,
min_per_tx NUMERIC(38,18) DEFAULT 0,
max_per_wallet NUMERIC(38,18),
total_cap NUMERIC(38,18),
total_sold NUMERIC(38,18) DEFAULT 0,
beneficiary_address VARCHAR(42),
status VARCHAR(16) DEFAULT 'active' CHECK (status IN ('active','closed','cancelled','paused')),
created_by UUID REFERENCES admin_users(id),
created_at TIMESTAMPTZ DEFAULT NOW(),
updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 购买记录表
CREATE TABLE offering_purchases (
id SERIAL PRIMARY KEY,
offering_id INTEGER REFERENCES offerings(id),
property_id INTEGER REFERENCES properties(id),
buyer_address VARCHAR(42) NOT NULL,
shares_amount NUMERIC(38,18) NOT NULL,
cost_amount NUMERIC(38,18) NOT NULL,
quote_token VARCHAR(42) NOT NULL,
tx_hash VARCHAR(66) NOT NULL,
block_number BIGINT,
log_index INTEGER,
created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- 5. OTC二级市场系统
-- =============================================

-- OTC挂单表
CREATE TABLE otc_orders (
id SERIAL PRIMARY KEY,
ask_id INTEGER UNIQUE, -- 链上askId
property_id INTEGER REFERENCES properties(id),
seller_address VARCHAR(42) NOT NULL,
quote_token VARCHAR(42) NOT NULL,
quote_token_symbol VARCHAR(10) DEFAULT 'USDT',
original_amount NUMERIC(38,18) NOT NULL,
remaining_amount NUMERIC(38,18) NOT NULL,
price_per_share NUMERIC(38,18) NOT NULL,
fee_bps INTEGER DEFAULT 50,
status VARCHAR(16) NOT NULL DEFAULT 'open' CHECK (status IN ('open','filled','cancelled','partial')),
created_at TIMESTAMPTZ DEFAULT NOW(),
updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- OTC成交记录表
CREATE TABLE otc_trades (
id SERIAL PRIMARY KEY,
order_id INTEGER REFERENCES otc_orders(id),
ask_id INTEGER NOT NULL,
property_id INTEGER REFERENCES properties(id),
buyer_address VARCHAR(42) NOT NULL,
seller_address VARCHAR(42) NOT NULL,
amount NUMERIC(38,18) NOT NULL,
cost NUMERIC(38,18) NOT NULL,
fee NUMERIC(38,18) NOT NULL DEFAULT 0,
quote_token VARCHAR(42) NOT NULL,
tx_hash VARCHAR(66) NOT NULL,
block_number BIGINT,
log_index INTEGER,
created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- 6. 预订系统
-- =============================================

-- 预订记录表
CREATE TABLE bookings (
id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
property_id INTEGER REFERENCES properties(id),
user_address VARCHAR(42) NOT NULL,
start_date DATE NOT NULL,
end_date DATE NOT NULL,
total_days INTEGER NOT NULL,
booking_type VARCHAR(16) CHECK (booking_type IN ('investor','public')),
status VARCHAR(16) DEFAULT 'active' CHECK (status IN ('active','cancelled','completed','no_show')),
total_cost NUMERIC(38,18),
daily_rate NUMERIC(38,18),
tx_hash VARCHAR(66),
block_number BIGINT,
created_at TIMESTAMPTZ DEFAULT NOW(),
updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 预订转移记录表
CREATE TABLE booking_transfers (
id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
booking_id UUID REFERENCES bookings(id),
from_address VARCHAR(42) NOT NULL,
to_address VARCHAR(42) NOT NULL,
tx_hash VARCHAR(66) NOT NULL,
block_number BIGINT,
created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- 7. KYC合规系统
-- =============================================

-- KYC注册表（链上镜像）
CREATE TABLE kyc_registry (
id SERIAL PRIMARY KEY,
user_address VARCHAR(42) UNIQUE NOT NULL,
is_approved BOOLEAN NOT NULL DEFAULT FALSE,
approved_at TIMESTAMPTZ,
approved_by UUID REFERENCES admin_users(id),
revoked_at TIMESTAMPTZ,
revoked_by UUID REFERENCES admin_users(id),
created_at TIMESTAMPTZ DEFAULT NOW(),
updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- KYC申请表
CREATE TABLE kyc_applications (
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
status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','under_review')),
rejection_reason TEXT,
reviewed_by UUID REFERENCES admin_users(id),
submitted_at TIMESTAMPTZ DEFAULT NOW(),
reviewed_at TIMESTAMPTZ
);

-- =============================================
-- 8. 分红与财务系统
-- =============================================

-- 分红周期表
CREATE TABLE revenue_cycles (
id SERIAL PRIMARY KEY,
property_id INTEGER REFERENCES properties(id),
revenue_token VARCHAR(42) NOT NULL,
token_symbol VARCHAR(16) NOT NULL DEFAULT 'USDT',
total_amount NUMERIC(38,18) NOT NULL,
eligible_shares NUMERIC(38,18) NOT NULL,
per_share_amount NUMERIC(38,18) NOT NULL,
investor_count INTEGER NOT NULL,
status VARCHAR(16) DEFAULT 'pending' CHECK (status IN ('pending','processing','completed','failed')),
scheduled_at TIMESTAMPTZ,
executed_at TIMESTAMPTZ,
tx_hash VARCHAR(66),
created_by UUID REFERENCES admin_users(id),
created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 分红支付记录表
CREATE TABLE revenue_payouts (
id SERIAL PRIMARY KEY,
cycle_id INTEGER REFERENCES revenue_cycles(id),
property_id INTEGER REFERENCES properties(id),
investor_address VARCHAR(42) NOT NULL,
shares_held NUMERIC(38,18) NOT NULL,
amount NUMERIC(38,18) NOT NULL,
claimed BOOLEAN DEFAULT FALSE,
claimed_at TIMESTAMPTZ,
tx_hash VARCHAR(66),
created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- 9. 链上事件与索引器
-- =============================================

-- 链上交易事件表
CREATE TABLE chain_txs (
id SERIAL PRIMARY KEY,
contract_address VARCHAR(42) NOT NULL,
event_name VARCHAR(64) NOT NULL,
tx_hash VARCHAR(66) NOT NULL,
block_number BIGINT NOT NULL,
log_index INTEGER NOT NULL,
payload JSONB NOT NULL,
processed BOOLEAN DEFAULT FALSE,
created_at TIMESTAMPTZ DEFAULT NOW(),
UNIQUE(tx_hash, log_index)
);

-- 索引器状态表
CREATE TABLE indexer_state (
id SERIAL PRIMARY KEY,
contract_address VARCHAR(42) UNIQUE NOT NULL,
contract_name VARCHAR(50) NOT NULL,
last_block_processed BIGINT DEFAULT 0,
last_log_index INTEGER DEFAULT 0,
is_active BOOLEAN DEFAULT TRUE,
updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- 10. 系统配置表
-- =============================================

-- 合约配置表
CREATE TABLE contract_configs (
id SERIAL PRIMARY KEY,
network_name VARCHAR(20) NOT NULL,
chain_id INTEGER NOT NULL,
contract_name VARCHAR(50) NOT NULL,
contract_address VARCHAR(42) NOT NULL,
deployment_block BIGINT DEFAULT 0,
is_active BOOLEAN DEFAULT TRUE,
created_at TIMESTAMPTZ DEFAULT NOW(),
UNIQUE(network_name, contract_name)
);

-- =============================================
-- 索引创建
-- =============================================

-- 审计日志索引
CREATE INDEX idx_audit_admin_action ON audit_logs(admin_id, action);
CREATE INDEX idx_audit_created_at ON audit_logs(created_at DESC);

-- 房产索引
CREATE INDEX idx_properties_status ON properties(status);
CREATE INDEX idx_properties_token ON properties(property_token_id);
CREATE INDEX idx_properties_created_at ON properties(created_at DESC);

-- 持仓索引
CREATE INDEX idx_positions_property ON property_shares_positions(property_id);
CREATE INDEX idx_positions_investor ON property_shares_positions(investor_address);
CREATE INDEX idx_positions_balance ON property_shares_positions(property_id, balance DESC);

-- 发行索引
CREATE INDEX idx_offerings_property ON offerings(property_id);
CREATE INDEX idx_offerings_status ON offerings(status);
CREATE INDEX idx_offerings_time ON offerings(start_ts, end_ts);

-- 购买记录索引
CREATE INDEX idx_purchases_offering ON offering_purchases(offering_id);
CREATE INDEX idx_purchases_buyer ON offering_purchases(buyer_address);
CREATE INDEX idx_purchases_property ON offering_purchases(property_id);

-- OTC索引
CREATE INDEX idx_otc_property_status ON otc_orders(property_id, status);
CREATE INDEX idx_otc_seller ON otc_orders(seller_address);
CREATE INDEX idx_otc_price ON otc_orders(property_id, price_per_share);

-- 预订索引
CREATE INDEX idx_booking_property ON bookings(property_id);
CREATE INDEX idx_booking_user ON bookings(user_address);
CREATE INDEX idx_booking_dates ON bookings(property_id, start_date, end_date);
CREATE INDEX idx_booking_status ON bookings(status);

-- 预订冲突检查约束（可选，需要btree_gist扩展）
ALTER TABLE bookings ADD CONSTRAINT no_booking_overlap
EXCLUDE USING gist (
property_id WITH =,
daterange(start_date, end_date, '[]') WITH &&
) WHERE (status = 'active');

-- KYC索引
CREATE INDEX idx_kyc_user ON kyc_registry(user_address);
CREATE INDEX idx_kyc_status ON kyc_applications(status);
CREATE INDEX idx_kyc_submitted ON kyc_applications(submitted_at DESC);

-- 分红索引
CREATE INDEX idx_revenue_property ON revenue_cycles(property_id);
CREATE INDEX idx_revenue_status ON revenue_cycles(status);
CREATE INDEX idx_payouts_investor ON revenue_payouts(property_id, investor_address);
CREATE INDEX idx_payouts_cycle ON revenue_payouts(cycle_id);

-- 链上事件索引
CREATE INDEX idx_chain_txs_contract ON chain_txs(contract_address, event_name);
CREATE INDEX idx_chain_txs_block ON chain_txs(block_number, log_index);
CREATE INDEX idx_chain_txs_processed ON chain_txs(processed, created_at);

-- =============================================
-- 触发器：自动更新时间戳
-- =============================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
NEW.updated_at = NOW();
RETURN NEW;
END;
$$ language 'plpgsql';

-- 为需要的表添加更新时间戳触发器
CREATE TRIGGER update_properties_updated_at BEFORE UPDATE ON properties FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_offerings_updated_at BEFORE UPDATE ON offerings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_otc_orders_updated_at BEFORE UPDATE ON otc_orders FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_bookings_updated_at BEFORE UPDATE ON bookings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_kyc_registry_updated_at BEFORE UPDATE ON kyc_registry FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============================================
-- 初始数据插入
-- =============================================

-- 插入默认管理员
INSERT INTO admin_users (username, wallet_address, role, name, email) VALUES
('admin', '0x0000000000000000000000000000000000000000', 'SUPER_ADMIN', 'System Admin', 'admin@palmchain.com');

-- 插入U2U网络合约配置模板
INSERT INTO contract_configs (network_name, chain_id, contract_name, contract_address) VALUES
('u2u-testnet', 2484, 'PropertyNFT', '0x0000000000000000000000000000000000000000'),
('u2u-testnet', 2484, 'PropertyShares', '0x0000000000000000000000000000000000000000'),
('u2u-testnet', 2484, 'OfferingManager', '0x0000000000000000000000000000000000000000'),
('u2u-testnet', 2484, 'BookingCalendar', '0x0000000000000000000000000000000000000000'),
('u2u-testnet', 2484, 'OTCExchange', '0x0000000000000000000000000000000000000000'),
('u2u-testnet', 2484, 'KYCRegistry', '0x0000000000000000000000000000000000000000');

-- =============================================
-- 视图：常用查询视图
-- =============================================

-- 房产概览视图
CREATE VIEW property_overview AS
SELECT
p.id,
p.name,
p.location,
p.total_value,
p.status,
COUNT(DISTINCT pos.investor_address) as investor_count,
COALESCE(SUM(pos.balance), 0) as total_shares_issued,
COALESCE(SUM(o.total_sold), 0) as total_shares_sold,
COUNT(DISTINCT b.id) as total_bookings,
COUNT(DISTINCT rc.id) as revenue_cycles_count,
p.created_at
FROM properties p
LEFT JOIN property_shares_positions pos ON p.id = pos.property_id
LEFT JOIN offerings o ON p.id = o.property_id
LEFT JOIN bookings b ON p.id = b.property_id
LEFT JOIN revenue_cycles rc ON p.id = rc.property_id
GROUP BY p.id, p.name, p.location, p.total_value, p.status, p.created_at;

-- 投资者持仓视图
CREATE VIEW investor_portfolio AS
SELECT
pos.investor_address,
COUNT(DISTINCT pos.property_id) as properties_count,
SUM(pos.balance) as total_shares,
SUM(pos.balance * p.total_value / NULLIF(total_pos.total_shares, 0)) as estimated_value,
SUM(COALESCE(rp.total_claimed, 0)) as total_revenue_claimed
FROM property_shares_positions pos
JOIN properties p ON pos.property_id = p.id
LEFT JOIN (
SELECT property_id, SUM(balance) as total_shares
FROM property_shares_positions
GROUP BY property_id
) total_pos ON pos.property_id = total_pos.property_id
LEFT JOIN (
SELECT investor_address, SUM(amount) as total_claimed
FROM revenue_payouts
WHERE claimed = true
GROUP BY investor_address
) rp ON pos.investor_address = rp.investor_address
WHERE pos.balance > 0
GROUP BY pos.investor_address;

-- 完成表结构创建
COMMENT ON DATABASE postgres IS 'PalmChain Timeshare Real Estate Platform Database';