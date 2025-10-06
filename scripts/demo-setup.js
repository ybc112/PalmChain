const { ethers } = require("hardhat");

async function setupDemo() {
    console.log("🎬 PalmChain Demo环境设置");
    console.log("=" .repeat(50));

    const [admin, investor1, investor2, publicUser] = await ethers.getSigners();
    
    // 获取合约地址
    const kycAddress = process.env.KYC_REGISTRY_ADDRESS;
    const sharesAddress = process.env.PROPERTY_SHARES_ADDRESS;
    const offeringAddress = process.env.OFFERING_MANAGER_ADDRESS;
    const bookingAddress = process.env.BOOKING_CALENDAR_ADDRESS;
    const otcAddress = process.env.OTC_EXCHANGE_ADDRESS;
    const revenueTokenAddress = process.env.REVENUE_TOKEN_ADDRESS;

    if (!kycAddress || !sharesAddress) {
        console.error("❌ 请先设置合约地址环境变量");
        return;
    }

    // 获取合约实例
    const KYCRegistry = await ethers.getContractAt("KYCRegistry", kycAddress);
    const PropertyShares = await ethers.getContractAt("PropertyShares", sharesAddress);
    const OfferingManager = await ethers.getContractAt("OfferingManager", offeringAddress);
    const BookingCalendar = await ethers.getContractAt("BookingCalendar", bookingAddress);
    const OTCExchange = await ethers.getContractAt("OTCExchange", otcAddress);
    const RevenueToken = await ethers.getContractAt("MockERC20", revenueTokenAddress);

    console.log("📋 Demo账户信息:");
    console.log(`管理员: ${admin.address}`);
    console.log(`投资者1: ${investor1.address}`);
    console.log(`投资者2: ${investor2.address}`);
    console.log(`公众用户: ${publicUser.address}`);
    console.log("");

    try {
        // 步骤1: 设置KYC状态
        console.log("1️⃣ 设置KYC验证状态...");
        
        await KYCRegistry.connect(admin).setKYCStatus(investor1.address, true);
        await KYCRegistry.connect(admin).setKYCStatus(investor2.address, true);
        
        console.log("✅ KYC验证完成");
        console.log("");

        // 步骤2: 分发测试代币
        console.log("2️⃣ 分发测试USDT代币...");
        
        const tokenAmount = ethers.parseUnits("10000", 6); // 10,000 USDT (6 decimals)
        
        await RevenueToken.connect(admin).mint(investor1.address, tokenAmount);
        await RevenueToken.connect(admin).mint(investor2.address, tokenAmount);
        await RevenueToken.connect(admin).mint(publicUser.address, tokenAmount);
        await RevenueToken.connect(admin).mint(admin.address, tokenAmount);
        
        console.log("✅ 每个账户获得10,000 USDT");
        console.log("");

        // 步骤3: 创建示例房产NFT (如果PropertyNFT已部署)
        console.log("3️⃣ 准备示例房产数据...");
        
        const propertyId = 1;
        const propertyData = {
            name: "胡志明市海景公寓",
            location: "越南胡志明市第1区",
            totalValue: ethers.parseUnits("500000", 6), // $500,000
            totalShares: 1000,
            pricePerShare: ethers.parseUnits("500", 6), // $500 per share
            monthlyRevenue: ethers.parseUnits("10000", 6) // $10,000 monthly
        };
        
        console.log(`📍 房产信息:`);
        console.log(`   名称: ${propertyData.name}`);
        console.log(`   位置: ${propertyData.location}`);
        console.log(`   总价值: $500,000`);
        console.log(`   总股份: 1,000份`);
        console.log(`   每股价格: $500`);
        console.log("");

        // 步骤4: 配置股份销售
        console.log("4️⃣ 配置股份销售...");
        
        const currentTime = Math.floor(Date.now() / 1000);
        const saleStart = currentTime;
        const saleEnd = currentTime + (30 * 24 * 60 * 60); // 30天后结束
        
        // 检查是否已配置
        try {
            const offering = await OfferingManager.offerings(propertyId);
            if (offering.active) {
                console.log("✅ 股份销售已配置");
            } else {
                await OfferingManager.connect(admin).configureOffering(
                    propertyId,
                    revenueTokenAddress,
                    propertyData.pricePerShare,
                    saleStart,
                    saleEnd,
                    1, // minPerTx
                    100, // maxPerWallet
                    admin.address, // beneficiary
                    true // active
                );
                console.log("✅ 股份销售配置完成");
            }
        } catch (error) {
            console.log(`⚠️  股份销售配置跳过: ${error.message}`);
        }
        console.log("");

        // 步骤5: 模拟投资者购买
        console.log("5️⃣ 模拟投资者购买股份...");
        
        try {
            // 投资者1购买10股份
            await RevenueToken.connect(investor1).approve(offeringAddress, ethers.parseUnits("5000", 6));
            await OfferingManager.connect(investor1).buy(propertyId, 10);
            
            // 投资者2购买5股份
            await RevenueToken.connect(investor2).approve(offeringAddress, ethers.parseUnits("2500", 6));
            await OfferingManager.connect(investor2).buy(propertyId, 5);
            
            console.log("✅ 投资者购买完成:");
            console.log(`   投资者1: 10股份 ($5,000)`);
            console.log(`   投资者2: 5股份 ($2,500)`);
            
        } catch (error) {
            console.log(`⚠️  投资者购买跳过: ${error.message}`);
        }
        console.log("");

        // 步骤6: 存入收益用于演示
        console.log("6️⃣ 存入演示收益...");
        
        try {
            const revenueAmount = ethers.parseUnits("1000", 6); // $1,000收益
            await RevenueToken.connect(admin).approve(sharesAddress, revenueAmount);
            await PropertyShares.connect(admin).depositRevenue(propertyId, revenueAmount);
            
            console.log("✅ 存入$1,000演示收益");
        } catch (error) {
            console.log(`⚠️  收益存入跳过: ${error.message}`);
        }
        console.log("");

        // 步骤7: 设置预订日历
        console.log("7️⃣ 设置预订日历...");
        
        try {
            const today = Math.floor(Date.now() / 1000 / 86400); // 今天的天数
            const pricePerDay = ethers.parseUnits("50", 6); // $50/天
            const investorOnlyDays = 7; // 投资者优先7天
            
            await BookingCalendar.connect(admin).setPropertyBookingConfig(
                propertyId,
                pricePerDay,
                today + investorOnlyDays
            );
            
            console.log("✅ 预订日历配置完成");
            console.log(`   每日价格: $50`);
            console.log(`   投资者优先期: 7天`);
            
        } catch (error) {
            console.log(`⚠️  预订配置跳过: ${error.message}`);
        }
        console.log("");

        // 步骤8: 验证设置
        console.log("8️⃣ 验证Demo环境...");
        
        try {
            // 检查余额
            const investor1Balance = await PropertyShares.balanceOf(investor1.address, propertyId);
            const investor2Balance = await PropertyShares.balanceOf(investor2.address, propertyId);
            const totalSupply = await PropertyShares.totalSupply(propertyId);
            
            console.log("📊 当前状态:");
            console.log(`   投资者1股份: ${investor1Balance.toString()}`);
            console.log(`   投资者2股份: ${investor2Balance.toString()}`);
            console.log(`   总发行股份: ${totalSupply.toString()}`);
            
            // 检查KYC状态
            const kyc1 = await KYCRegistry.isKYCVerified(investor1.address);
            const kyc2 = await KYCRegistry.isKYCVerified(investor2.address);
            
            console.log(`   投资者1 KYC: ${kyc1 ? '✅' : '❌'}`);
            console.log(`   投资者2 KYC: ${kyc2 ? '✅' : '❌'}`);
            
        } catch (error) {
            console.log(`⚠️  状态验证失败: ${error.message}`);
        }
        console.log("");

        // Demo准备完成
        console.log("🎉 Demo环境设置完成!");
        console.log("=" .repeat(50));
        console.log("📝 Demo脚本要点:");
        console.log("1. 连接钱包到U2U测试网");
        console.log("2. 展示KYC验证流程");
        console.log("3. 演示股份购买 (快速确认)");
        console.log("4. 展示收益分配和提取");
        console.log("5. 演示预订系统");
        console.log("6. 展示二级市场交易");
        console.log("");
        console.log("🔗 重要地址:");
        console.log(`PropertyShares: ${sharesAddress}`);
        console.log(`OfferingManager: ${offeringAddress}`);
        console.log(`BookingCalendar: ${bookingAddress}`);
        console.log(`OTCExchange: ${otcAddress}`);
        console.log("");
        console.log("🎬 准备开始Demo演示!");

    } catch (error) {
        console.error("❌ Demo设置失败:", error);
        throw error;
    }
}

// 运行设置
setupDemo()
    .then(() => {
        console.log("✅ Demo设置完成");
        process.exit(0);
    })
    .catch((error) => {
        console.error("❌ Demo设置失败:", error);
        process.exit(1);
    });