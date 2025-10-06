const { ethers } = require("hardhat");
const { EventMappings, DatabaseFunctions } = require("./event-to-db-mapping");

// PostgreSQL 客户端 (替代 Supabase)
const { Pool } = require('pg');

class EnhancedEventListener {
  constructor() {
    this.provider = null;
    this.db = null;
    this.lastProcessedBlocks = {};
    this.isRunning = false;
  }

  async initialize() {
    console.log("🔧 初始化增强事件监听器...");
    
    // 初始化数据库连接
    this.db = new Pool({
      connectionString: process.env.DATABASE_URL || 
        "postgresql://palmchain_user:palmchain_password_2024@localhost:5432/palmchain_db"
    });
    
    // 测试数据库连接
    try {
      await this.db.query('SELECT NOW()');
      console.log("✅ 数据库连接成功");
    } catch (error) {
      console.error("❌ 数据库连接失败:", error);
      throw error;
    }
    
    // 创建存储过程
    await this.db.query(DatabaseFunctions.updatePosition);
    console.log("✅ 数据库存储过程已创建");
    
    // 获取提供者
    const [signer] = await ethers.getSigners();
    this.provider = signer.provider;
    
    // 加载最后处理的区块
    const result = await this.db.query(
      'SELECT contract_name, last_synced_block FROM sync_status'
    );
    
    result.rows.forEach(row => {
      this.lastProcessedBlocks[row.contract_name] = row.last_synced_block || 0;
    });
    
    console.log("✅ 事件监听器初始化完成");
  }

  // 数据库适配器 - 兼容 Supabase 接口
  createDbAdapter() {
    return {
      from: (table) => ({
        insert: async (data) => {
          const keys = Object.keys(data[0]);
          const values = data.map(row => keys.map(key => row[key]));
          const placeholders = values.map((_, i) => 
            `(${keys.map((_, j) => `$${i * keys.length + j + 1}`).join(', ')})`
          ).join(', ');
          
          const query = `INSERT INTO ${table} (${keys.join(', ')}) VALUES ${placeholders}`;
          const flatValues = values.flat();
          
          return await this.db.query(query, flatValues);
        },
        
        update: (data) => ({
          eq: async (column, value) => {
            const keys = Object.keys(data);
            const setClause = keys.map((key, i) => `${key} = $${i + 1}`).join(', ');
            const query = `UPDATE ${table} SET ${setClause} WHERE ${column} = $${keys.length + 1}`;
            const values = [...keys.map(key => data[key]), value];
            
            return await this.db.query(query, values);
          }
        }),
        
        select: (columns = '*') => ({
          eq: async (column, value) => {
            const query = `SELECT ${columns} FROM ${table} WHERE ${column} = $1`;
            const result = await this.db.query(query, [value]);
            return { data: result.rows };
          },
          single: async () => {
            const query = `SELECT ${columns} FROM ${table} LIMIT 1`;
            const result = await this.db.query(query);
            return { data: result.rows[0] || null };
          }
        }),
        
        upsert: async (data) => {
          const keys = Object.keys(data);
          const values = keys.map(key => data[key]);
          const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ');
          const updateClause = keys.map(key => `${key} = EXCLUDED.${key}`).join(', ');
          
          // 假设第一个字段是主键或唯一键
          const conflictColumn = keys[0];
          const query = `
            INSERT INTO ${table} (${keys.join(', ')}) 
            VALUES (${placeholders})
            ON CONFLICT (${conflictColumn}) 
            DO UPDATE SET ${updateClause}
          `;
          
          return await this.db.query(query, values);
        }
      }),
      
      rpc: async (functionName, params) => {
        if (functionName === 'update_position') {
          const query = 'SELECT update_position($1, $2, $3)';
          return await this.db.query(query, [
            params.p_property_id,
            params.p_investor_address,
            params.p_amount_change
          ]);
        }
      },
      
      raw: (sql) => ({ toString: () => sql })
    };
  }

  async startListening() {
    console.log("\n👂 开始监听所有合约事件...");
    this.isRunning = true;
    
    const dbAdapter = this.createDbAdapter();
    
    // 为每个合约设置事件监听器
    for (const [contractName, contractConfig] of Object.entries(EventMappings)) {
      console.log(`🔗 设置 ${contractName} 事件监听器...`);
      
      const contract = new ethers.Contract(
        contractConfig.contractAddress,
        Object.values(contractConfig.events).map(e => e.signature),
        this.provider
      );
      
      // 为每个事件设置监听器
      for (const [eventName, eventConfig] of Object.entries(contractConfig.events)) {
        contract.on(eventName, async (...args) => {
          const event = args[args.length - 1]; // 最后一个参数是事件对象
          
          try {
            console.log(`\n📡 检测到 ${contractName}.${eventName} 事件`);
            console.log(`   交易哈希: ${event.transactionHash}`);
            console.log(`   区块号: ${event.blockNumber}`);
            
            // 保存原始事件到 chain_txs 表
            await dbAdapter.from('chain_txs').insert([{
              contract_address: event.address,
              event_name: eventName,
              tx_hash: event.transactionHash,
              block_number: event.blockNumber,
              log_index: event.logIndex,
              payload: JSON.stringify({
                args: event.args,
                topics: event.topics,
                data: event.data
              })
            }]);
            
            // 执行特定事件处理器
            await eventConfig.handler(event, dbAdapter);
            
            // 更新同步状态
            await this.updateSyncStatus(contractName, event.blockNumber);
            
            console.log(`✅ ${eventName} 事件处理完成`);
            
          } catch (error) {
            console.error(`❌ 处理 ${eventName} 事件失败:`, error);
          }
        });
      }
    }
    
    console.log("✅ 所有事件监听器已启动");
  }

  async updateSyncStatus(contractName, blockNumber) {
    await this.db.query(`
      INSERT INTO sync_status (contract_name, contract_address, last_synced_block, last_synced_at)
      VALUES ($1, $2, $3, NOW())
      ON CONFLICT (contract_name)
      DO UPDATE SET 
        last_synced_block = GREATEST(sync_status.last_synced_block, $3),
        last_synced_at = NOW()
    `, [
      contractName,
      EventMappings[contractName].contractAddress,
      blockNumber
    ]);
  }

  async syncHistoricalEvents(contractName, fromBlock = null) {
    console.log(`\n🔄 同步 ${contractName} 历史事件...`);
    
    const contractConfig = EventMappings[contractName];
    if (!contractConfig) {
      console.error(`❌ 未找到合约配置: ${contractName}`);
      return;
    }
    
    const currentBlock = await this.provider.getBlockNumber();
    const startBlock = fromBlock || this.lastProcessedBlocks[contractName] || 0;
    
    if (startBlock >= currentBlock) {
      console.log("✅ 已是最新状态");
      return;
    }
    
    console.log(`📊 同步区块范围: ${startBlock} -> ${currentBlock}`);
    
    const contract = new ethers.Contract(
      contractConfig.contractAddress,
      Object.values(contractConfig.events).map(e => e.signature),
      this.provider
    );
    
    // 分批处理以避免RPC限制
    const batchSize = 1000;
    const dbAdapter = this.createDbAdapter();
    
    for (let start = startBlock; start <= currentBlock; start += batchSize) {
      const end = Math.min(start + batchSize - 1, currentBlock);
      console.log(`   处理区块 ${start} - ${end}...`);
      
      try {
        // 获取所有事件
        const filter = {
          address: contractConfig.contractAddress,
          fromBlock: start,
          toBlock: end
        };
        
        const logs = await this.provider.getLogs(filter);
        
        for (const log of logs) {
          try {
            const parsedLog = contract.interface.parseLog(log);
            const eventConfig = contractConfig.events[parsedLog.name];
            
            if (eventConfig) {
              // 创建事件对象
              const event = {
                ...log,
                args: parsedLog.args,
                getBlock: async () => await this.provider.getBlock(log.blockNumber)
              };
              
              // 保存到 chain_txs
              await dbAdapter.from('chain_txs').insert([{
                contract_address: log.address,
                event_name: parsedLog.name,
                tx_hash: log.transactionHash,
                block_number: log.blockNumber,
                log_index: log.logIndex,
                payload: JSON.stringify({
                  args: parsedLog.args,
                  topics: log.topics,
                  data: log.data
                })
              }]);
              
              // 执行处理器
              await eventConfig.handler(event, dbAdapter);
            }
          } catch (parseError) {
            console.warn(`⚠️ 跳过无法解析的日志: ${log.transactionHash}`);
          }
        }
        
        // 更新同步状态
        await this.updateSyncStatus(contractName, end);
        
      } catch (error) {
        console.error(`❌ 同步区块 ${start}-${end} 失败:`, error);
      }
    }
    
    console.log(`✅ ${contractName} 历史事件同步完成`);
  }

  async syncAllHistoricalEvents() {
    console.log("\n🔄 开始同步所有合约的历史事件...");
    
    for (const contractName of Object.keys(EventMappings)) {
      await this.syncHistoricalEvents(contractName);
    }
    
    console.log("✅ 所有历史事件同步完成");
  }

  async stop() {
    console.log("\n🛑 停止事件监听器...");
    this.isRunning = false;
    
    if (this.db) {
      await this.db.end();
    }
    
    console.log("✅ 事件监听器已停止");
  }

  // 获取统计信息
  async getStats() {
    const stats = {};
    
    for (const contractName of Object.keys(EventMappings)) {
      const result = await this.db.query(
        'SELECT last_synced_block, last_synced_at FROM sync_status WHERE contract_name = $1',
        [contractName]
      );
      
      stats[contractName] = result.rows[0] || { last_synced_block: 0, last_synced_at: null };
    }
    
    return stats;
  }
}

// 主执行函数
async function main() {
  const listener = new EnhancedEventListener();
  
  try {
    await listener.initialize();
    
    // 选择运行模式
    const mode = process.argv[2] || 'listen';
    
    switch (mode) {
      case 'sync':
        // 只同步历史事件
        await listener.syncAllHistoricalEvents();
        break;
        
      case 'listen':
        // 先同步历史事件，然后开始监听
        await listener.syncAllHistoricalEvents();
        await listener.startListening();
        break;
        
      case 'stats':
        // 显示统计信息
        const stats = await listener.getStats();
        console.log("\n📊 同步状态:");
        console.table(stats);
        break;
        
      default:
        console.log("使用方法:");
        console.log("  node enhanced-event-listener.js sync   - 同步历史事件");
        console.log("  node enhanced-event-listener.js listen - 同步并开始监听");
        console.log("  node enhanced-event-listener.js stats  - 显示统计信息");
    }
    
    if (mode === 'listen') {
      console.log("\n🚀 事件监听器正在运行...");
      console.log("按 Ctrl+C 停止");
      
      // 保持进程运行
      process.stdin.resume();
    }
    
  } catch (error) {
    console.error("❌ 启动失败:", error);
    process.exit(1);
  }
}

// 优雅关闭
process.on('SIGINT', async () => {
  console.log('\n👋 正在关闭事件监听器...');
  process.exit(0);
});

// 执行
if (require.main === module) {
  main();
}

module.exports = { EnhancedEventListener };