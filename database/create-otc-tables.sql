-- =============================================
-- OTC (Over-The-Counter) Trading Tables
-- =============================================

-- 1. OTC Listings Table
CREATE TABLE IF NOT EXISTS otc_listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_address VARCHAR(42) NOT NULL,
  buyer_address VARCHAR(42),
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  shares_amount INTEGER NOT NULL CHECK (shares_amount > 0),
  price_per_share DECIMAL(20, 6) NOT NULL CHECK (price_per_share > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'sold', 'cancelled')),
  tx_hash VARCHAR(66),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. OTC Trades Table (历史交易记录)
CREATE TABLE IF NOT EXISTS otc_trades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES otc_listings(id) ON DELETE CASCADE,
  seller_address VARCHAR(42) NOT NULL,
  buyer_address VARCHAR(42) NOT NULL,
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  shares_amount INTEGER NOT NULL,
  price_per_share DECIMAL(20, 6) NOT NULL,
  total_amount DECIMAL(20, 6) NOT NULL,
  tx_hash VARCHAR(66),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. 创建索引
CREATE INDEX IF NOT EXISTS idx_otc_listings_seller ON otc_listings(seller_address);
CREATE INDEX IF NOT EXISTS idx_otc_listings_buyer ON otc_listings(buyer_address);
CREATE INDEX IF NOT EXISTS idx_otc_listings_property ON otc_listings(property_id);
CREATE INDEX IF NOT EXISTS idx_otc_listings_status ON otc_listings(status);
CREATE INDEX IF NOT EXISTS idx_otc_listings_created ON otc_listings(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_otc_trades_seller ON otc_trades(seller_address);
CREATE INDEX IF NOT EXISTS idx_otc_trades_buyer ON otc_trades(buyer_address);
CREATE INDEX IF NOT EXISTS idx_otc_trades_property ON otc_trades(property_id);
CREATE INDEX IF NOT EXISTS idx_otc_trades_created ON otc_trades(created_at DESC);

-- 4. 启用 RLS (Row Level Security)
ALTER TABLE otc_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE otc_trades ENABLE ROW LEVEL SECURITY;

-- 5. RLS 策略

-- OTC Listings: 所有人可以查看 active 状态的挂单
CREATE POLICY "Anyone can view active listings"
  ON otc_listings FOR SELECT
  USING (status = 'active');

-- OTC Listings: 卖家可以查看自己的所有挂单
CREATE POLICY "Sellers can view their own listings"
  ON otc_listings FOR SELECT
  USING (seller_address = lower(current_setting('request.jwt.claims', true)::json->>'wallet_address'));

-- OTC Listings: 卖家可以创建挂单
CREATE POLICY "Sellers can create listings"
  ON otc_listings FOR INSERT
  WITH CHECK (seller_address = lower(current_setting('request.jwt.claims', true)::json->>'wallet_address'));

-- OTC Listings: 卖家可以取消自己的挂单
CREATE POLICY "Sellers can cancel their listings"
  ON otc_listings FOR UPDATE
  USING (seller_address = lower(current_setting('request.jwt.claims', true)::json->>'wallet_address'))
  WITH CHECK (status IN ('cancelled'));

-- OTC Listings: 买家可以购买挂单
CREATE POLICY "Buyers can purchase listings"
  ON otc_listings FOR UPDATE
  USING (status = 'active')
  WITH CHECK (status = 'sold' AND buyer_address IS NOT NULL);

-- OTC Trades: 所有人可以查看交易历史
CREATE POLICY "Anyone can view trades"
  ON otc_trades FOR SELECT
  USING (true);

-- OTC Trades: 系统可以插入交易记录
CREATE POLICY "System can insert trades"
  ON otc_trades FOR INSERT
  WITH CHECK (true);

-- 6. 触发器：自动更新 updated_at
CREATE OR REPLACE FUNCTION update_otc_listings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_otc_listings_updated_at
  BEFORE UPDATE ON otc_listings
  FOR EACH ROW
  EXECUTE FUNCTION update_otc_listings_updated_at();

-- 7. 触发器：挂单成交后自动创建交易记录
CREATE OR REPLACE FUNCTION create_otc_trade_on_sold()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'sold' AND OLD.status = 'active' THEN
    INSERT INTO otc_trades (
      listing_id,
      seller_address,
      buyer_address,
      property_id,
      shares_amount,
      price_per_share,
      total_amount,
      tx_hash
    ) VALUES (
      NEW.id,
      NEW.seller_address,
      NEW.buyer_address,
      NEW.property_id,
      NEW.shares_amount,
      NEW.price_per_share,
      NEW.shares_amount * NEW.price_per_share,
      NEW.tx_hash
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_create_otc_trade_on_sold
  AFTER UPDATE ON otc_listings
  FOR EACH ROW
  WHEN (NEW.status = 'sold' AND OLD.status = 'active')
  EXECUTE FUNCTION create_otc_trade_on_sold();

-- 8. 验证表已创建
SELECT 
  table_name,
  (SELECT COUNT(*) FROM information_schema.columns WHERE table_name = t.table_name) as column_count
FROM information_schema.tables t
WHERE table_schema = 'public'
  AND table_name IN ('otc_listings', 'otc_trades')
ORDER BY table_name;

-- 9. 查看索引
SELECT
  tablename,
  indexname,
  indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('otc_listings', 'otc_trades')
ORDER BY tablename, indexname;

