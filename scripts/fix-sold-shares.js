/**
 * 修复 properties 表的 sold_shares 字段
 * 根据 property_shares_positions 表计算实际已售份额
 */

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
    console.error('请在.env文件中设置SUPABASE_URL和SUPABASE_SERVICE_ROLE_KEY');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function fixSoldShares() {
    console.log('🔧 开始修复 sold_shares 字段...\n');

    try {
        // 1. 获取所有房产
        const { data: properties, error: propError } = await supabase
            .from('properties')
            .select('id, name, total_shares');

        if (propError) {
            console.error('❌ 查询properties失败:', propError);
            return;
        }

        console.log(`📊 找到 ${properties.length} 个房产\n`);

        // 2. 为每个房产计算已售份额
        for (const property of properties) {
            const { data: positions, error: posError } = await supabase
                .from('property_shares_positions')
                .select('balance')
                .eq('property_id', property.id);

            if (posError) {
                console.error(`❌ 查询房产 ${property.id} 的持仓失败:`, posError);
                continue;
            }

            // 计算总已售份额
            const totalSold = positions.reduce((sum, pos) => {
                return sum + parseFloat(pos.balance || '0');
            }, 0);

            const totalShares = property.total_shares || 100;
            const availableShares = totalShares - Math.floor(totalSold);

            // 更新 properties 表（只更新 sold_shares）
            const { error: updateError } = await supabase
                .from('properties')
                .update({
                    sold_shares: Math.floor(totalSold)
                })
                .eq('id', property.id);

            if (updateError) {
                console.error(`❌ 更新房产 ${property.id} 失败:`, updateError);
            } else {
                console.log(`✅ 房产 ${property.id} (${property.name}): ${Math.floor(totalSold)} / ${totalShares} 份已售 (剩余 ${availableShares})`);
            }
        }

        console.log('\n🎉 修复完成！');
    } catch (error) {
        console.error('❌ 修复失败:', error);
    }
}

fixSoldShares();

