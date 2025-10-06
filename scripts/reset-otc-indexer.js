/**
 * 重置 OTCExchange 的 indexer_state，使其回放最近的历史事件
 */
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const OTC_EXCHANGE_ADDRESS = (process.env.OTC_EXCHANGE_ADDRESS || '').toLowerCase();

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function resetOtcIndexer() {
  console.log('🔄 仅重置 OTCExchange 的 indexer_state...');
  if (!OTC_EXCHANGE_ADDRESS) {
    throw new Error('OTC_EXCHANGE_ADDRESS 未配置');
  }

  const { error } = await supabase
    .from('indexer_state')
    .delete()
    .eq('contract_address', OTC_EXCHANGE_ADDRESS);

  if (error) {
    console.error('❌ 删除 indexer_state(OTC) 失败:', error);
  } else {
    console.log('✅ 已删除 OTCExchange 的 indexer_state 记录');
    console.log('提示: 重新启动 scripts/indexer.js 后会回放最近 1000 个区块内的历史事件');
  }
}

resetOtcIndexer()
  .then(() => process.exit(0))
  .catch((err) => { console.error(err); process.exit(1); });

