/**
 * PalmChain Event Indexer
 * 监听U2U Testnet上的合约事件并写入Supabase数据库
 */

require('dotenv').config();
const { ethers } = require('ethers');
const { createClient } = require('@supabase/supabase-js');

// Supabase配置 - 需要在.env中添加
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
    console.error('请在.env文件中设置SUPABASE_URL和SUPABASE_SERVICE_ROLE_KEY');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// U2U Testnet配置
const provider = new ethers.JsonRpcProvider(process.env.U2U_TESTNET_RPC || 'https://rpc-nebulas-testnet.u2u.xyz');

// 合约地址
const contracts = {
    PropertyNFT: process.env.PROPERTY_NFT_ADDRESS,
    PropertyShares: process.env.PROPERTY_SHARES_ADDRESS,
    OfferingManager: process.env.OFFERING_MANAGER_ADDRESS,
    BookingCalendar: process.env.BOOKING_CALENDAR_ADDRESS,
    OTCExchange: process.env.OTC_EXCHANGE_ADDRESS,
    KYCRegistry: process.env.KYC_REGISTRY_ADDRESS,
    RevenueToken: process.env.REVENUE_TOKEN_ADDRESS
};

// 简化的ABI - 只包含需要监听的事件
const abis = {
    PropertyNFT: [
        "event PropertyMinted(uint256 indexed propertyId, address indexed to, string uri, string legalDocsURI)"
    ],
    PropertyShares: [
        "event TransferSingle(address indexed operator, address indexed from, address indexed to, uint256 id, uint256 value)",
        "event RevenueDeposited(uint256 indexed propertyId, uint256 amount, uint256 accPerShare)",
        "event RevenueClaimed(address indexed user, uint256 indexed propertyId, uint256 amount)"
    ],
    OfferingManager: [
        "event Purchased(uint256 indexed propertyId, address indexed buyer, uint256 shareAmount, uint256 cost)"
    ],
    BookingCalendar: [
        "event Booked(uint256 indexed propertyId, address indexed user, uint256 dayStart, uint256 dayEnd, uint256 totalCost, bool isInvestor)"
    ],
    OTCExchange: [
        "event AskCreated(uint256 indexed askId, address indexed seller, uint256 indexed propertyId, uint256 amount, address quoteToken, uint256 pricePerShare)",
        "event AskFilled(uint256 indexed askId, address indexed buyer, uint256 amount, uint256 paid, uint256 fee)"
    ],
    KYCRegistry: [
        "event KYCApproved(address indexed user)",
        "event KYCRevoked(address indexed user)"
    ]
};

// 创建合约实例
const contractInstances = {};
for (const [name, address] of Object.entries(contracts)) {
    if (address && abis[name]) {
        contractInstances[name] = new ethers.Contract(address, abis[name], provider);
    }
}

// 事件处理器
const eventHandlers = {
    // PropertyNFT事件
    async PropertyMinted(event, contractName) {
        const { propertyId, to, uri, legalDocsURI } = event.args;
        
        try {
            // 插入到chain_txs表
            await insertChainTx(event, contractName, 'PropertyMinted');
            
            // 插入到properties表（若已存在则忽略）
            const { error: propError } = await supabase
                .from('properties')
                .insert({
                    property_nft_contract: contracts.PropertyNFT,
                    property_token_id: Number(propertyId),
                    name: `Property #${propertyId}`,
                    location: 'Vietnam',
                    total_value: '500000',
                    metadata_uri: uri,
                    legal_docs_uri: legalDocsURI,
                    appraised_value: '520000'
                }, { upsert: false });
            if (propError && propError.code !== '23505') { // 23505: duplicate key
                console.error('插入properties失败:', propError);
            }

            // 查询 DB 的 property.id（不假设等于 tokenId）
            const dbPropertyId = await getPropertyIdByTokenId(Number(propertyId));

            // 插入到property_tokens表，引用正确的 DB 外键
            const { error: tokenError } = await supabase
                .from('property_tokens')
                .insert({
                    contract_address: contracts.PropertyNFT,
                    token_id: Number(propertyId),
                    owner_address: to,
                    token_uri: uri,
                    property_id: dbPropertyId
                });
            if (tokenError) console.error('插入property_tokens失败:', tokenError);
            
            console.log(`✅ PropertyMinted: Property ${propertyId} minted to ${to}`);
        } catch (error) {
            console.error('处理PropertyMinted事件失败:', error);
        }
    },

    // OfferingManager事件
    async Purchased(event, contractName) {
        const { propertyId, buyer, shareAmount, cost } = event.args;

        try {
            await insertChainTx(event, contractName, 'Purchased');

            // shareAmount 是整数（份额数量），不需要格式化
            // cost 是 6 位小数的 USDC，需要除以 10^6
            const sharesNum = Number(shareAmount);
            const costNum = Number(cost) / 1e6; // USDC 是 6 位小数
            const tokenId = Number(propertyId);
            const dbPropertyId = await getPropertyIdByTokenId(tokenId);

            // 如果找不到 DB 的 property_id，则先跳过（避免外键错误）
            if (!dbPropertyId) {
                console.error(`❌ offering_purchases: 未找到 token_id=${tokenId} 对应的 DB property_id`);
            } else {
                // 插入购买记录（offering_id 允许为 null，避免外键错误）
                const { error: purchaseError } = await supabase
                    .from('offering_purchases')
                    .insert({
                        offering_id: null,
                        property_id: dbPropertyId,
                        buyer_address: buyer.toLowerCase(),
                        shares_amount: sharesNum.toString(),
                        cost_amount: costNum.toString(),
                        quote_token: contracts.RevenueToken,
                        tx_hash: event.transactionHash,
                        block_number: event.blockNumber,
                        log_index: event.index
                    });
                if (purchaseError) console.error('插入offering_purchases失败:', purchaseError);
            }

            // 注意：不在这里更新持仓，因为 TransferSingle 事件会处理
            // 避免重复计数

            console.log(`✅ Purchased: ${buyer} bought ${sharesNum} shares of property ${tokenId} (DB ID: ${dbPropertyId ?? 'N/A'}) for $${costNum}`);
        } catch (error) {
            console.error('处理Purchased事件失败:', error);
        }
    },

    // PropertyShares转移事件
    async TransferSingle(event, contractName) {
        const { operator, from, to, id, value } = event.args;

        try {
            await insertChainTx(event, contractName, 'TransferSingle');

            // value 是整数（份额数量），不需要格式化
            const sharesNum = Number(value);
            const tokenId = Number(id);

            // 根据 token_id 查找 property_id
            const propertyId = await getPropertyIdByTokenId(tokenId);

            if (!propertyId) {
                console.error(`❌ 找不到 token_id=${tokenId} 对应的 property_id`);
                return;
            }

            // 插入转移记录
            const { error: transferError } = await supabase
                .from('property_shares_transfers')
                .insert({
                    property_id: propertyId,
                    from_address: from === ethers.ZeroAddress ? null : from.toLowerCase(),
                    to_address: to.toLowerCase(),
                    amount: sharesNum.toString(),
                    tx_hash: event.transactionHash,
                    block_number: event.blockNumber,
                    log_index: event.index
                });

            if (transferError) console.error('插入property_shares_transfers失败:', transferError);

            // 更新持仓（如果不是mint操作）
            if (from !== ethers.ZeroAddress) {
                await updatePosition(tokenId, from.toLowerCase(), sharesNum, 'subtract');
            }
            if (to !== ethers.ZeroAddress) {
                await updatePosition(tokenId, to.toLowerCase(), sharesNum, 'add');
            }

            console.log(`✅ TransferSingle: ${sharesNum} shares of property ${tokenId} (DB ID: ${propertyId}) from ${from} to ${to}`);
        } catch (error) {
            console.error('处理TransferSingle事件失败:', error);
        }
    },

    // OTC事件
    async AskCreated(event, contractName) {
        const { askId, seller, propertyId, amount, quoteToken, pricePerShare } = event.args;

        try {
            await insertChainTx(event, contractName, 'AskCreated');

            // 根据 tokenId 查找 DB 的 property_id
            const dbPropertyId = await getPropertyIdByTokenId(Number(propertyId));
            if (!dbPropertyId) {
                console.error(`❌ otc_orders: 未找到 token_id=${Number(propertyId)} 对应的 DB property_id`);
                return;
            }

            const { error } = await supabase
                .from('otc_orders')
                .insert({
                    ask_id: Number(askId),
                    property_id: dbPropertyId,
                    seller_address: seller.toLowerCase(),
                    quote_token: quoteToken,
                    original_amount: amount.toString(), // 份额是整数
                    remaining_amount: amount.toString(),
                    price_per_share: ethers.formatUnits(pricePerShare, 6), // USDC 6 decimals
                    status: 'open'
                });

            if (error) console.error('插入otc_orders失败:', error);

            console.log(`✅ AskCreated: Ask ${askId} created for property ${propertyId}`);
        } catch (error) {
            console.error('处理AskCreated事件失败:', error);
        }
    },

    // KYC事件
    async KYCApproved(event, contractName) {
        const { user } = event.args;
        
        try {
            await insertChainTx(event, contractName, 'KYCApproved');
            
            const { error } = await supabase
                .from('kyc_registry')
                .upsert({
                    user_address: user,
                    is_approved: true,
                    approved_at: new Date().toISOString()
                });
            
            if (error) console.error('更新kyc_registry失败:', error);
            
            console.log(`✅ KYCApproved: ${user} approved`);
        } catch (error) {
            console.error('处理KYCApproved事件失败:', error);
        }
    }
};

// 辅助函数：转换 BigInt 为字符串
function convertBigIntToString(obj) {
    if (obj === null || obj === undefined) return obj;
    if (typeof obj === 'bigint') return obj.toString();
    if (Array.isArray(obj)) return obj.map(convertBigIntToString);
    if (typeof obj === 'object') {
        const result = {};
        for (const [key, value] of Object.entries(obj)) {
            if (!isNaN(key)) continue; // 跳过数字索引
            result[key] = convertBigIntToString(value);
        }
        return result;
    }
    return obj;
}

// 辅助函数：插入链上交易记录
async function insertChainTx(event, contractName, eventName) {
    const args = event.args.toObject ? event.args.toObject() : Object.fromEntries(
        Object.entries(event.args).filter(([key]) => isNaN(key))
    );

    const { error } = await supabase
        .from('chain_txs')
        .insert({
            contract_address: contracts[contractName],
            event_name: eventName,
            tx_hash: event.transactionHash,
            block_number: event.blockNumber,
            log_index: event.index,
            payload: {
                args: convertBigIntToString(args),
                contractName
            },
            processed: true
        });

    if (error && error.code !== '23505') { // 忽略重复插入错误
        console.error('插入chain_txs失败:', error);
    }
}

// 辅助函数：根据 token_id 查找 property_id
async function getPropertyIdByTokenId(tokenId) {
    const { data } = await supabase
        .from('properties')
        .select('id')
        .eq('property_token_id', tokenId)
        .single();

    return data?.id || null;
}

// 辅助函数：更新持仓
async function updatePosition(tokenId, address, amount, operation) {
    // amount 现在是数字类型
    const amountNum = typeof amount === 'number' ? amount : parseFloat(amount);

    // 根据 token_id 查找 property_id
    const propertyId = await getPropertyIdByTokenId(tokenId);

    if (!propertyId) {
        console.error(`❌ 找不到 token_id=${tokenId} 对应的 property_id`);
        return;
    }

    // 先查询现有持仓
    const { data: existing } = await supabase
        .from('property_shares_positions')
        .select('*')
        .eq('property_id', propertyId)
        .eq('investor_address', address.toLowerCase())
        .single();

    if (existing) {
        // 更新现有持仓
        const newBalance = operation === 'add'
            ? parseFloat(existing.balance) + amountNum
            : parseFloat(existing.balance) - amountNum;

        const { error } = await supabase
            .from('property_shares_positions')
            .update({
                balance: newBalance.toString(),
                total_purchased: operation === 'add'
                    ? (parseFloat(existing.total_purchased || 0) + amountNum).toString()
                    : existing.total_purchased,
                total_sold: operation === 'subtract'
                    ? (parseFloat(existing.total_sold || 0) + amountNum).toString()
                    : existing.total_sold,
                last_updated: new Date().toISOString()
            })
            .eq('id', existing.id);

        if (error) console.error('更新持仓失败:', error);
    } else if (operation === 'add') {
        // 创建新持仓
        const { error } = await supabase
            .from('property_shares_positions')
            .insert({
                property_id: propertyId,
                investor_address: address.toLowerCase(),
                balance: amountNum.toString(),
                total_purchased: amountNum.toString(),
                total_sold: '0'
            });

        if (error) console.error('创建持仓失败:', error);
    }

    // 🆕 更新 properties 表的 sold_shares 字段
    await updatePropertySoldShares(propertyId);
}

// 🆕 更新房产的已售份额统计
async function updatePropertySoldShares(propertyId) {
    try {
        // 计算所有投资者的总持仓
        const { data: positions, error: posError } = await supabase
            .from('property_shares_positions')
            .select('balance')
            .eq('property_id', propertyId);

        if (posError) {
            console.error('查询持仓失败:', posError);
            return;
        }

        // 计算总已售份额
        const totalSold = positions.reduce((sum, pos) => {
            return sum + parseFloat(pos.balance || '0');
        }, 0);

        // 查询房产的总份额
        const { data: property } = await supabase
            .from('properties')
            .select('total_shares')
            .eq('id', propertyId)
            .single();

        const totalShares = property?.total_shares || 100;

        // 更新 properties 表（只更新 sold_shares）
        const { error: updateError } = await supabase
            .from('properties')
            .update({
                sold_shares: Math.floor(totalSold)
            })
            .eq('id', propertyId);

        if (updateError) {
            console.error('更新properties.sold_shares失败:', updateError);
        } else {
            console.log(`✅ 更新房产 ${propertyId} 的已售份额: ${Math.floor(totalSold)} / ${totalShares}`);
        }
    } catch (error) {
        console.error('updatePropertySoldShares失败:', error);
    }
}

// 获取最后处理的区块号
async function getLastProcessedBlock(contractAddress) {
    const { data } = await supabase
        .from('indexer_state')
        .select('last_block_processed')
        .eq('contract_address', contractAddress)
        .single();
    
    return data?.last_block_processed || 0;
}

// 更新最后处理的区块号
async function updateLastProcessedBlock(contractAddress, blockNumber) {
    const { error } = await supabase
        .from('indexer_state')
        .upsert({
            contract_address: contractAddress,
            contract_name: Object.keys(contracts).find(key => contracts[key] === contractAddress),
            last_block_processed: blockNumber,
            is_active: true
        }, {
            onConflict: 'contract_address' // 指定冲突字段
        });

    if (error) console.error('更新indexer_state失败:', error);
}

// 主函数：启动事件监听
async function startIndexer() {
    console.log('🚀 启动PalmChain事件索引器...');
    console.log('监听的合约:');
    Object.entries(contracts).forEach(([name, address]) => {
        if (address) console.log(`  ${name}: ${address}`);
    });
    
    try {
        // 获取当前区块号
        const currentBlock = await provider.getBlockNumber();
        console.log(`当前区块号: ${currentBlock}`);
        
        // 为每个合约设置事件监听器
        for (const [contractName, contract] of Object.entries(contractInstances)) {
            const lastBlock = await getLastProcessedBlock(contracts[contractName]);
            const fromBlock = Math.max(lastBlock, currentBlock - 1000); // 最多回溯1000个区块
            
            console.log(`设置${contractName}事件监听器，从区块${fromBlock}开始...`);
            
            // 监听所有事件
            contract.on('*', async (...args) => {
                // ethers v6: 最后一个参数是 event 对象
                const event = args[args.length - 1];
                const eventName = event.eventName || event.fragment?.name;

                console.log(`📡 收到${contractName}.${eventName}事件，区块${event.blockNumber}`);

                if (eventHandlers[eventName]) {
                    await eventHandlers[eventName](event, contractName);
                    await updateLastProcessedBlock(contracts[contractName], event.blockNumber);
                } else {
                    console.log(`⚠️  未处理的事件: ${eventName}`);
                }
            });
            
            // 处理历史事件（如果需要）
            if (fromBlock < currentBlock) {
                console.log(`处理${contractName}的历史事件 (${fromBlock} -> ${currentBlock})...`);

                try {
                    // 获取所有事件
                    const events = await contract.queryFilter('*', fromBlock, currentBlock);

                    console.log(`找到 ${events.length} 个历史事件`);

                    for (const event of events) {
                        const eventName = event.eventName || event.fragment?.name;
                        if (eventName && eventHandlers[eventName]) {
                            console.log(`处理历史事件: ${eventName}`);
                            await eventHandlers[eventName](event, contractName);
                        }
                    }

                    await updateLastProcessedBlock(contracts[contractName], currentBlock);
                } catch (error) {
                    console.error(`处理${contractName}历史事件失败:`, error.message);
                }
            }
        }
        
        console.log('✅ 事件监听器已启动，等待新事件...');
        
    } catch (error) {
        console.error('启动索引器失败:', error);
        process.exit(1);
    }
}

// 优雅关闭
process.on('SIGINT', () => {
    console.log('\n🛑 正在关闭索引器...');
    process.exit(0);
});

// 启动索引器
if (require.main === module) {
    startIndexer();
}

module.exports = { startIndexer };