/**
 * Supabase连接测试脚本
 * 用于验证Supabase配置是否正确
 */

require('dotenv').config({ path: '../admin-panel/.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

console.log('🔍 测试Supabase连接...\n');

// 检查环境变量
console.log('📋 环境变量检查:');
console.log(`  SUPABASE_URL: ${supabaseUrl ? '✅ 已设置' : '❌ 未设置'}`);
console.log(`  ANON_KEY: ${supabaseAnonKey ? '✅ 已设置' : '❌ 未设置'}`);
console.log(`  SERVICE_KEY: ${supabaseServiceKey ? '✅ 已设置' : '❌ 未设置'}`);
console.log('');

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('❌ 错误: 缺少必需的环境变量');
  console.log('\n请确保在 admin-panel/.env.local 中配置了以下变量:');
  console.log('  - NEXT_PUBLIC_SUPABASE_URL');
  console.log('  - NEXT_PUBLIC_SUPABASE_ANON_KEY');
  console.log('  - SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

async function testConnection() {
  try {
    // 创建客户端
    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    
    console.log('🔗 测试基本连接...');
    
    // 测试1: 查询现有表
    const { data: properties, error: propertiesError } = await supabase
      .from('properties')
      .select('count');
    
    if (propertiesError) {
      console.log('⚠️  properties表查询失败:', propertiesError.message);
      console.log('   提示: 表可能尚未创建，请运行数据库初始化脚本');
    } else {
      console.log('✅ properties表连接成功');
    }
    
    // 测试2: 查询其他关键表
    const tables = [
      'property_shares_positions',
      'bookings',
      'kyc_registry',
      'offerings',
      'otc_orders'
    ];
    
    console.log('\n📊 测试关键表连接:');
    for (const table of tables) {
      const { error } = await supabase.from(table).select('count').limit(1);
      if (error) {
        console.log(`  ⚠️  ${table}: ${error.message}`);
      } else {
        console.log(`  ✅ ${table}`);
      }
    }
    
    // 测试3: Service Role权限测试
    if (supabaseServiceKey) {
      console.log('\n🔑 测试Service Role权限...');
      const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);
      
      const { data: adminTest, error: adminError } = await supabaseAdmin
        .from('properties')
        .select('count');
      
      if (adminError) {
        console.log('❌ Service Role权限测试失败:', adminError.message);
      } else {
        console.log('✅ Service Role权限正常');
      }
    }
    
    // 测试4: 实时订阅测试
    console.log('\n📡 测试实时订阅功能...');
    const channel = supabase
      .channel('test-channel')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'properties' }, 
        (payload) => console.log('收到变更:', payload)
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('✅ 实时订阅连接成功');
          channel.unsubscribe();
        } else if (status === 'CLOSED') {
          console.log('⚠️  实时订阅连接关闭');
        } else if (status === 'CHANNEL_ERROR') {
          console.log('❌ 实时订阅连接错误');
        }
      });
    
    // 等待订阅完成
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    console.log('\n✨ Supabase配置测试完成!');
    console.log('\n下一步:');
    console.log('  1. 运行数据库初始化脚本: database/insert-demo-data.sql');
    console.log('  2. 启动admin面板: cd admin-panel && npm run dev');
    console.log('  3. 运行事件监听器: npm run indexer');
    
  } catch (error) {
    console.error('\n❌ 连接测试失败:', error.message);
    console.error('\n故障排查步骤:');
    console.error('  1. 检查.env.local文件是否存在且配置正确');
    console.error('  2. 验证Supabase项目URL和API密钥');
    console.error('  3. 确认网络连接正常');
    console.error('  4. 查看Supabase Dashboard的日志');
  } finally {
    process.exit(0);
  }
}

testConnection();
