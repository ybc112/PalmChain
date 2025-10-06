/**
 * 重置 Indexer 状态，重新索引所有历史事件
 */

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function resetIndexer() {
    console.log('🔄 重置 Indexer 状态...\n');
    
    // 1. 清空 indexer_state 表
    const { error: stateError } = await supabase
        .from('indexer_state')
        .delete()
        .neq('id', 0); // 删除所有记录
    
    if (stateError) {
        console.error('❌ 清空 indexer_state 失败:', stateError);
    } else {
        console.log('✅ 已清空 indexer_state 表');
    }
    
    // 2. 清空 property_shares_positions 表
    const { error: posError } = await supabase
        .from('property_shares_positions')
        .delete()
        .neq('id', 0);
    
    if (posError) {
        console.error('❌ 清空 property_shares_positions 失败:', posError);
    } else {
        console.log('✅ 已清空 property_shares_positions 表');
    }
    
    // 3. 清空 property_shares_transfers 表
    const { error: transferError } = await supabase
        .from('property_shares_transfers')
        .delete()
        .neq('id', 0);
    
    if (transferError) {
        console.error('❌ 清空 property_shares_transfers 失败:', transferError);
    } else {
        console.log('✅ 已清空 property_shares_transfers 表');
    }
    
    // 4. 清空 offering_purchases 表
    const { error: purchaseError } = await supabase
        .from('offering_purchases')
        .delete()
        .neq('id', 0);
    
    if (purchaseError) {
        console.error('❌ 清空 offering_purchases 失败:', purchaseError);
    } else {
        console.log('✅ 已清空 offering_purchases 表');
    }
    
    // 5. 清空 chain_txs 表
    const { error: txError } = await supabase
        .from('chain_txs')
        .delete()
        .neq('id', 0);
    
    if (txError) {
        console.error('❌ 清空 chain_txs 失败:', txError);
    } else {
        console.log('✅ 已清空 chain_txs 表');
    }
    
    console.log('\n🎉 Indexer 状态已重置！');
    console.log('现在可以重新启动 indexer 来重新索引所有历史事件。');
}

resetIndexer()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });

