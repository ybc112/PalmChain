const { expect } = require("chai");
const { ethers } = require("hardhat");

async function reportGas(tx, label) {
  const receipt = await tx.wait();
  console.log(`${label} gasUsed:`, receipt.gasUsed.toString());
  return receipt.gasUsed;
}

describe("Gas basic flows", function () {
  it("measures gas for primary buy + revenue deposit + claim", async function () {
    const [admin, buyer, ops] = await ethers.getSigners();

    // Deploy tokens
    const MockERC20 = await ethers.getContractFactory("MockERC20");
    const quote = await MockERC20.deploy("USDT", "USDT", 6);
    const revenue = await MockERC20.deploy("USDc", "USDC", 6);

    // Deploy core contracts
    const KYC = await ethers.getContractFactory("KYCRegistry");
    const kyc = await KYC.deploy(admin.address);

    const Shares = await ethers.getContractFactory("PropertyShares");
    const shares = await Shares.deploy("ipfs://base/", admin.address, revenue.getAddress());

    const Offering = await ethers.getContractFactory("OfferingManager");
    const offering = await Offering.deploy(admin.address, shares.getAddress(), kyc.getAddress());

    // Roles
    const MINTER_ROLE = ethers.id("MINTER_ROLE");
    await (await shares.grantRole(MINTER_ROLE, offering.getAddress())).wait();

    // KYC buyer
    await (await kyc.setKYC(buyer.address, true)).wait();

    // Configure offering
    const now = Math.floor(Date.now() / 1000);
    const price = 1_000_000; // 1 USDT with 6 decimals
    await (await offering.configureOffering(
      1,
      quote.getAddress(),
      price,
      now - 60,
      now + 86400,
      1,
      0,
      ops.address,
      true
    )).wait();

    // Fund buyer & approve
    await (await quote.mint(buyer.address, 1_000_000_000)).wait(); // 1000 USDT
    await (await quote.connect(buyer).approve(await offering.getAddress(), ethers.MaxUint256)).wait();

    // Measure buy gas
    const buyTx = await offering.connect(buyer).buy(1, 100); // buy 100 shares
    await reportGas(buyTx, "Offering.buy(100)");

    // Deposit revenue and measure
    await (await revenue.mint(admin.address, 10_000_000)).wait();
    await (await revenue.approve(await shares.getAddress(), ethers.MaxUint256)).wait();
    const depTx = await shares.depositRevenue(1, 5_000_000); // distribute 5 USDC
    await reportGas(depTx, "PropertyShares.depositRevenue(5 USDC)");

    // Claim by buyer
    const claimTx = await shares.connect(buyer).claim(1);
    await reportGas(claimTx, "PropertyShares.claim()");

    // Basic assert: buyer received something
    const bal = await revenue.balanceOf(buyer.address);
    expect(bal).to.be.gt(0);
  });
});

