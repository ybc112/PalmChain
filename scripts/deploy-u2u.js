const { ethers, network } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log(`\n🌐 Network: ${network.name}`);
  console.log(`👤 Deployer: ${deployer.address}`);

  const BASE_URI = process.env.BASE_URI || "ipfs://palmchain/";
  const feeBpsEnv = process.env.FEE_BPS;
  const FEE_BPS = Number.isFinite(Number(feeBpsEnv)) ? Number(feeBpsEnv) : 50; // default 0.5%
  const feeReceiverEnv = (process.env.FEE_RECEIVER || "").trim();
  const FEE_RECEIVER = feeReceiverEnv && ethers.isAddress(feeReceiverEnv)
    ? ethers.getAddress(feeReceiverEnv)
    : deployer.address;
  if (!feeReceiverEnv || !ethers.isAddress(feeReceiverEnv)) {
    console.log("⚠️  FEE_RECEIVER not set or invalid; using deployer.address as fee receiver");
  }

  console.log("\n🏗️  Deploying core contracts...");

  // 1) KYC Registry
  const KYC = await ethers.getContractFactory("KYCRegistry");
  const kyc = await KYC.deploy(deployer.address);
  await kyc.waitForDeployment();
  console.log("✅ KYCRegistry:", await kyc.getAddress());

  // 2) Mock revenue token (USDC, 6 decimals) for demo
  const MockERC20 = await ethers.getContractFactory("MockERC20");
  const revenue = await MockERC20.deploy("USDC", "USDC", 6);
  await revenue.waitForDeployment();
  console.log("✅ RevenueToken (USDC Mock):", await revenue.getAddress());

  // 3) PropertyShares
  const Shares = await ethers.getContractFactory("PropertyShares");
  const shares = await Shares.deploy(BASE_URI, deployer.address, await revenue.getAddress());
  await shares.waitForDeployment();
  console.log("✅ PropertyShares:", await shares.getAddress());

  // 4) OfferingManager
  const Offering = await ethers.getContractFactory("OfferingManager");
  const offering = await Offering.deploy(deployer.address, await shares.getAddress(), await kyc.getAddress());
  await offering.waitForDeployment();
  console.log("✅ OfferingManager:", await offering.getAddress());

  // grant MINTER to OfferingManager
  const MINTER_ROLE = ethers.id("MINTER_ROLE");
  const grantTx = await shares.grantRole(MINTER_ROLE, await offering.getAddress());
  await grantTx.wait();
  console.log("🔑 Granted MINTER_ROLE to OfferingManager");

  // 5) BookingCalendar
  const Booking = await ethers.getContractFactory("BookingCalendar");
  const booking = await Booking.deploy(deployer.address, await shares.getAddress(), await kyc.getAddress());
  await booking.waitForDeployment();
  console.log("✅ BookingCalendar:", await booking.getAddress());

  // 6) OTCExchange
  const OTC = await ethers.getContractFactory("OTCExchange");
  const otc = await OTC.deploy(deployer.address, await shares.getAddress(), FEE_RECEIVER, FEE_BPS);
  await otc.waitForDeployment();
  console.log("✅ OTCExchange:", await otc.getAddress());

  console.log("\n🎉 Deployment complete!");
  console.log("\n📚 Addresses:");
  console.log("- KYCRegistry:", await kyc.getAddress());
  console.log("- RevenueToken (USDC Mock):", await revenue.getAddress());
  console.log("- PropertyShares:", await shares.getAddress());
  console.log("- OfferingManager:", await offering.getAddress());
  console.log("- BookingCalendar:", await booking.getAddress());
  console.log("- OTCExchange:", await otc.getAddress());

  console.log("\n🧭 Next steps (examples):");
  console.log("1) Mint property NFT (in a separate script or via Hardhat console)");
  console.log("2) Configure primary offering:\n   await offering.configureOffering(propertyId, QUOTE_TOKEN, pricePerShare, start, end, minPerTx, maxPerWallet, beneficiary, true)");
  console.log("3) Configure booking (set investor priority, price/day, and beneficiary):\n   await booking.setConfig(propertyId, investorOnlyUntil, QUOTE_TOKEN, pricePerDay, beneficiary)");
  console.log("4) Create OTC ask: await otc.createAsk(propertyId, amount, QUOTE_TOKEN, pricePerShare)");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

