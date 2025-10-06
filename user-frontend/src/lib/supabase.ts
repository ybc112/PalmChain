import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

// 客户端使用的Supabase实例（使用anon key）
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// 服务端使用的Supabase实例（使用service_role key，用于管理员操作）
export const supabaseAdmin = supabaseServiceKey 
  ? createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })
  : supabase;

// 数据库类型定义
export interface AdminUser {
  id: string;
  username: string;
  wallet_address?: string;
  role: 'SUPER_ADMIN' | 'PROPERTY_ADMIN' | 'FINANCE_ADMIN' | 'COMPLIANCE_ADMIN' | 'SUPPORT_ADMIN';
  name: string;
  email?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Property {
  id: number;
  property_nft_contract?: string | null; // 可选：mint NFT后才有值
  property_token_id?: number | null;     // 可选：mint NFT后才有值
  name: string;
  location: string;
  description?: string;
  total_value: string;
  expected_return_pct?: string;
  status: 'active' | 'inactive' | 'maintenance' | 'sold';
  metadata_uri?: string;
  legal_docs_uri?: string;
  appraised_value?: string;
  images?: string[];                     // 房产图片IPFS URI数组
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface PropertySharesPosition {
  id: number;
  property_id: number;
  investor_address: string;
  balance: string;
  total_purchased: string;
  total_sold: string;
  avg_cost_per_share: string;
  last_updated: string;
}

export interface Offering {
  id: number;
  property_id: number;
  quote_token: string;
  quote_token_symbol: string;
  price_per_share: string;
  start_ts: string;
  end_ts: string;
  min_per_tx: string;
  max_per_wallet?: string;
  total_cap?: string;
  total_sold: string;
  beneficiary_address?: string;
  status: 'active' | 'closed' | 'cancelled' | 'paused';
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface KYCRegistry {
  id: number;
  user_address: string;
  is_approved: boolean;
  approved_at?: string;
  approved_by?: string;
  revoked_at?: string;
  revoked_by?: string;
  created_at: string;
  updated_at: string;
}

export interface KYCApplication {
  id: string;
  user_address: string;
  full_name?: string;
  email?: string;
  phone?: string;
  country?: string;
  id_document_url?: string;
  address_proof_url?: string;
  selfie_url?: string;
  additional_docs?: any;
  status: 'pending' | 'approved' | 'rejected' | 'under_review';
  rejection_reason?: string;
  reviewed_by?: string;
  submitted_at: string;
  reviewed_at?: string;
}

export interface Booking {
  id: string;
  property_id: number;
  user_address: string;
  start_date: string;
  end_date: string;
  total_days: number;
  booking_type: 'investor' | 'public';
  status: 'active' | 'cancelled' | 'completed' | 'no_show';
  total_cost?: string;
  daily_rate?: string;
  tx_hash?: string;
  block_number?: number;
  created_at: string;
  updated_at: string;
}

export interface OTCOrder {
  id: number;
  ask_id?: number;
  property_id: number;
  seller_address: string;
  quote_token: string;
  quote_token_symbol: string;
  original_amount: string;
  remaining_amount: string;
  price_per_share: string;
  fee_bps: number;
  status: 'open' | 'filled' | 'cancelled' | 'partial';
  created_at: string;
  updated_at: string;
}

export interface RevenueCycle {
  id: number;
  property_id: number;
  revenue_token: string;
  token_symbol: string;
  total_amount: string;
  eligible_shares: string;
  per_share_amount: string;
  investor_count: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  scheduled_at?: string;
  executed_at?: string;
  tx_hash?: string;
  created_by?: string;
  created_at: string;
}

// 视图类型
export interface PropertyOverview {
  id: number;
  name: string;
  location: string;
  total_value: string;
  status: string;
  investor_count: number;
  total_shares_issued: string;
  total_shares_sold: string;
  total_bookings: number;
  revenue_cycles_count: number;
  created_at: string;
}

export interface InvestorPortfolio {
  investor_address: string;
  properties_count: number;
  total_shares: string;
  estimated_value: string;
  total_revenue_claimed: string;
}