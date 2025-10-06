const { ethers } = require("hardhat");

async function verifyConfig() {
    console.log("🔍 PalmChain 配置验证");
    console.log("=" .repeat(40));

    try {
        // 检查网络连接
        console.log("🌐 检查网络连接...");
        const provider = ethers.provider;
        const network = await provider.getNetwork();
        const blockNumber = await provider.getBlockNumber();
        
        console.log(`✅ 网络: ${network.name} (Chain ID: ${network.chainId})`);
        console.log(`✅ 当前区块: ${blockNumber}`);
        console.log("");

        // 检查账户
        console.log("👤 检查账户...");
        const [deployer] = await ethers.getSigners();
        const balance = await provider.getBalance(deployer.address);
        
        console.log(`✅ 部署账户: ${deployer.address}`);
        console.log(`✅ 余额: ${ethers.formatEther(balance)} U2U`);
        
        if (balance < ethers.parseEther("0.1")) {
            console.log("⚠️  余额较低，建议充值更多U2U用于Gas费用");
        }
        console.log("");

        // 检查合约地址
        console.log("📋 检查合约地址...");
        const contracts = {
            "KYC Registry": process.env.KYC_REGISTRY_ADDRESS,
            "Revenue Token": process.env.REVENUE_TOKEN_ADDRESS,
            "Property Shares": process.env.PROPERTY_SHARES_ADDRESS,
            "Offering Manager": process.env.OFFERING_MANAGER_ADDRESS,
            "Booking Calendar": process.env.BOOKING_CALENDAR_ADDRESS,
            "OTC Exchange": process.env.OTC_EXCHANGE_ADDRESS
        };

        let allContractsDeployed = true;
        for (const [name, address] of Object.entries(contracts)) {
            if (address && address !== "") {
                try {
                    const code = await provider.getCode(address);
                    if (code !== "0x") {
                        console.log(`✅ ${name}: ${address}`);
                    } else {
                        console.log(`❌ ${name}: ${address} (无合约代码)`);
                        allContractsDeployed = false;
                    }
                } catch (error) {
                    console.log(`❌ ${name}: ${address} (检查失败)`);
                    allContractsDeployed = false;
                }
            } else {
                console.log(`⚠️  ${name}: 未设置地址`);
                allContractsDeployed = false;
            }
        }
        console.log("");

        // 检查合约功能
        if (allContractsDeployed) {
            console.log("🔧 检查合约功能...");
            
            try {
                const KYCRegistry = await ethers.getContractAt("KYCRegistry", contracts["KYC Registry"]);
                const PropertyShares = await ethers.getContractAt("PropertyShares", contracts["Property Shares"]);
                
                // 检查KYC合约
                const hasAdminRole = await KYCRegistry.hasRole(
                    await KYCRegistry.DEFAULT_ADMIN_ROLE(), 
                    deployer.address
                );
                console.log(`✅ KYC Registry 管理员权限: ${hasAdminRole ? '是' : '否'}`);
                
                // 检查PropertyShares合约
                const sharesAdmin = await PropertyShares.hasRole(
                    await PropertyShares.DEFAULT_ADMIN_ROLE(), 
                    deployer.address
                );
                console.log(`✅ Property Shares 管理员权限: ${sharesAdmin ? '是' : '否'}`);
                
                // 检查总供应量
                const totalSupply = await PropertyShares.totalSupply(1);
                console.log(`✅ Property 1 总供应量: ${totalSupply.toString()}`);
                
            } catch (error) {
                console.log(`⚠️  合约功能检查失败: ${error.message}`);
            }
        }
        console.log("");

        // 检查Gas价格
        console.log("⛽ 检查Gas信息...");
        try {
            const gasPrice = await provider.getGasPrice();
            console.log(`✅ 当前Gas价格: ${ethers.formatUnits(gasPrice, "gwei")} Gwei`);
            
            // 估算常见操作的Gas成本
            const estimatedCosts = {
                "KYC验证": gasPrice * 50000n,
                "购买股份": gasPrice * 100000n,
                "收益提取": gasPrice * 80000n,
                "预订房间": gasPrice * 60000n
            };
            
            console.log("💰 预估操作成本:");
            for (const [operation, cost] of Object.entries(estimatedCosts)) {
                console.log(`   ${operation}: ${ethers.formatEther(cost)} U2U`);
            }
        } catch (error) {
            console.log(`⚠️  Gas信息获取失败: ${error.message}`);
        }
        console.log("");

        // 总结
        console.log("📊 配置验证总结");
        console.log("=" .repeat(40));
        
        if (network.chainId === 2484n) {
            console.log("✅ 正确连接到U2U测试网");
        } else {
            console.log("❌ 网络配置错误，请确保连接到U2U测试网");
        }
        
        if (balance > ethers.parseEther("0.1")) {
            console.log("✅ 账户余额充足");
        } else {
            console.log("⚠️  建议充值更多U2U");
        }
        
        if (allContractsDeployed) {
            console.log("✅ 所有合约已正确部署");
        } else {
            console.log("⚠️  部分合约未部署或配置错误");
            console.log("   请运行: npm run deploy:testnet");
        }
        
        console.log("");
        console.log("🎬 Demo准备状态:");
        
        const readyForDemo = network.chainId === 2484n && 
                           balance > ethers.parseEther("0.05") && 
                           allContractsDeployed;
        
        if (readyForDemo) {
            console.log("🎉 已准备好进行Demo演示!");
            console.log("   运行: npm run demo:setup");
            console.log("   然后: cd web && npm run dev");
        } else {
            console.log("⚠️  Demo环境未完全准备好");
            console.log("   请检查上述问题并修复");
        }

    } catch (error) {
        console.error("❌ 配置验证失败:", error.message);
        process.exit(1);
    }
}

verifyConfig()
    .then(() => {
        console.log("\n✅ 配置验证完成");
        process.exit(0);
    })
    .catch((error) => {
        console.error("❌ 验证过程出错:", error);
        process.exit(1);
    });