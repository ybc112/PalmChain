const { ethers } = require("hardhat");

/**
 * 给指定地址铸造测试 USDC 代币
 * 用法: npx hardhat run scripts/mint-test-tokens.js --network u2u_testnet
 *
 * 注意：你需要有足够的 U2U 代币来支付 gas 费
 * 可以从 U2U Faucet 获取: https://faucet.uniultra.xyz/
 */
async function main() {
    console.log("💰 铸造测试 USDC 代币");
    console.log("=" .repeat(50));

    const [deployer] = await ethers.getSigners();
    console.log(`👤 部署者地址: ${deployer.address}`);

    // 检查 U2U 余额（用于支付 gas 费）
    const balance = await ethers.provider.getBalance(deployer.address);
    const balanceInU2U = ethers.formatEther(balance);
    console.log(`💵 U2U 余额: ${balanceInU2U} U2U`);

    if (parseFloat(balanceInU2U) < 0.01) {
        console.error("❌ U2U 余额不足！请先从 Faucet 获取测试 U2U:");
        console.error("   https://faucet.uniultra.xyz/");
        process.exit(1);
    }
    console.log("");

    // 从环境变量获取 USDC 合约地址
    const revenueTokenAddress = process.env.REVENUE_TOKEN_ADDRESS;

    if (!revenueTokenAddress) {
        console.error("❌ 请在 .env 文件中设置 REVENUE_TOKEN_ADDRESS");
        process.exit(1);
    }

    console.log(`📍 USDC 合约地址: ${revenueTokenAddress}`);
    console.log("");

    // 获取 MockERC20 合约实例
    const MockERC20 = await ethers.getContractAt("MockERC20", revenueTokenAddress);

    // 要铸造代币的地址列表（可以修改这里添加更多地址）
    const recipients = [
        {
            address: "0x5ce38CfB6698c437d76436DF6d5f30355FDE6a8c", // 你的钱包地址
            amount: "100000" // 100,000 USDC
        },
        // 可以添加更多地址
        // {
        //     address: "0x另一个地址",
        //     amount: "50000"
        // }
    ];

    console.log("🎯 准备铸造代币给以下地址:");
    recipients.forEach((r, i) => {
        console.log(`   ${i + 1}. ${r.address} -> ${r.amount} USDC`);
    });
    console.log("");

    // 执行铸造
    for (const recipient of recipients) {
        try {
            console.log(`⏳ 正在铸造 ${recipient.amount} USDC 给 ${recipient.address}...`);

            const amount = ethers.parseUnits(recipient.amount, 6); // USDC 是 6 位小数
            const tx = await MockERC20.mint(recipient.address, amount);

            console.log(`   交易哈希: ${tx.hash}`);
            console.log(`   查看交易: https://testnet.u2uscan.xyz/tx/${tx.hash}`);
            console.log(`   等待确认...`);

            await tx.wait();

            // 查询余额确认
            const balance = await MockERC20.balanceOf(recipient.address);
            const balanceFormatted = ethers.formatUnits(balance, 6);

            console.log(`   ✅ 铸造成功! 当前余额: ${balanceFormatted} USDC`);
            console.log("");

        } catch (error) {
            console.error(`   ❌ 铸造失败:`, error.message);
            console.log("");
        }
    }

    console.log("🎉 代币铸造完成!");
    console.log("=" .repeat(50));
    console.log("");
    console.log("📝 下一步:");
    console.log("1. 刷新你的钱包，应该能看到 USDC 余额");
    console.log("2. 在 MetaMask 中添加 USDC 代币:");
    console.log(`   - 代币地址: ${revenueTokenAddress}`);
    console.log("   - 代币符号: USDC");
    console.log("   - 小数位数: 6");
    console.log("3. 现在可以去购买房产股份了！");
    console.log("");
    console.log("💡 提示:");
    console.log("- 如果需要给更多地址铸造代币，编辑此脚本的 recipients 数组");
    console.log("- USDC 是 6 位小数，所以 1 USDC = 1000000 (最小单位)");
    console.log("- 如果 U2U 余额不足，访问: https://faucet.uniultra.xyz/");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });

