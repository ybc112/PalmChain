/**
 * 检查数据库中的房产数据
 */

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function checkDatabase() {
    console.log('🔍 检查数据库...\n');
    
    // 1. 检查 properties 表
    const { data: properties, error: propError } = await supabase
        .from('properties')
        .select('*')
        .order('id', { ascending: true });
    
    if (propError) {
        console.error('❌ 查询 properties 失败:', propError);
    } else {
        console.log(`📊 Properties 表 (${properties.length} 条记录):`);
        properties.forEach(p => {
            console.log(`   - ID: ${p.id}, Token ID: ${p.property_token_id}, Name: ${p.name}`);
        });
        console.log('');
    }
    
    // 2. 检查 property_tokens 表
    const { data: tokens, error: tokenError } = await supabase
        .from('property_tokens')
        .select('*')
        .order('token_id', { ascending: true });
    
    if (tokenError) {
        console.error('❌ 查询 property_tokens 失败:', tokenError);
    } else {
        console.log(`📊 Property Tokens 表 (${tokens.length} 条记录):`);
        tokens.forEach(t => {
            console.log(`   - Token ID: ${t.token_id}, Property ID: ${t.property_id}, Owner: ${t.owner_address}`);
        });
        console.log('');
    }
    
    // 3. 检查 offerings 表
    const { data: offerings, error: offeringError } = await supabase
        .from('offerings')
        .select('*')
        .order('id', { ascending: true });
    
    if (offeringError) {
        console.error('❌ 查询 offerings 失败:', offeringError);
    } else {
        console.log(`📊 Offerings 表 (${offerings.length} 条记录):`);
        offerings.forEach(o => {
            console.log(`   - ID: ${o.id}, Property ID: ${o.property_id}, Active: ${o.active}`);
        });
        console.log('');
    }
    
    // 4. 检查 property_shares_positions 表
    const { data: positions, error: posError } = await supabase
        .from('property_shares_positions')
        .select('*')
        .order('id', { ascending: true });
    
    if (posError) {
        console.error('❌ 查询 property_shares_positions 失败:', posError);
    } else {
        console.log(`📊 Property Shares Positions 表 (${positions.length} 条记录):`);
        positions.forEach(p => {
            console.log(`   - Property ID: ${p.property_id}, Investor: ${p.investor_address}, Balance: ${p.balance}`);
        });
        console.log('');
    }
    
    // 5. 检查 chain_txs 表
    const { data: txs, error: txError } = await supabase
        .from('chain_txs')
        .select('*')
        .order('id', { ascending: false })
        .limit(10);
    
    if (txError) {
        console.error('❌ 查询 chain_txs 失败:', txError);
    } else {
        console.log(`📊 Chain Txs 表 (最近 ${txs.length} 条记录):`);
        txs.forEach(t => {
            console.log(`   - Event: ${t.event_name}, Block: ${t.block_number}, TX: ${t.tx_hash?.substring(0, 10)}...`);
        });
        console.log('');
    }
}

checkDatabase()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });

