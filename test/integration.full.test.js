const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("PalmChain Full Integration Test", function () {
  let admin, investor1, investor2, publicUser, ops, propertyOwner;
  let quote, revenue, kyc, propertyNFT, shares, offering, booking, otc;

  before(async function () {
    [admin, investor1, investor2, publicUser, ops, propertyOwner] = await ethers.getSigners();

    console.log("🏗️  Deploying contracts...");

    // Deploy mock tokens
    const MockERC20 = await ethers.getContractFactory("MockERC20");
    quote = await MockERC20.deploy("USDT", "USDT", 6);
    revenue = await MockERC20.deploy("USDC", "USDC", 6);

    // Deploy core contracts
    const KYC = await ethers.getContractFactory("KYCRegistry");
    kyc = await KYC.deploy(admin.address);

    const PropertyNFT = await ethers.getContractFactory("PropertyNFT");
    propertyNFT = await PropertyNFT.deploy(admin.address);

    const Shares = await ethers.getContractFactory("PropertyShares");
    shares = await Shares.deploy("ipfs://palmchain/", admin.address, revenue.getAddress());

    const Offering = await ethers.getContractFactory("OfferingManager");
    offering = await Offering.deploy(admin.address, shares.getAddress(), kyc.getAddress());

    const Booking = await ethers.getContractFactory("BookingCalendar");
    booking = await Booking.deploy(admin.address, shares.getAddress(), kyc.getAddress());

    const OTC = await ethers.getContractFactory("OTCExchange");
    otc = await OTC.deploy(admin.address, shares.getAddress(), ops.address, 50); // 0.5% fee

    // Grant roles
    const MINTER_ROLE = ethers.id("MINTER_ROLE");
    await shares.grantRole(MINTER_ROLE, offering.getAddress());

    console.log("✅ Contracts deployed successfully");
  });

  describe("🏖️ Complete Vietnam Timeshare Platform Workflow", function () {
    it("Step 1: 🏠 Property Registration & Tokenization", async function () {
      console.log("\n📋 Step 1: Property Registration & Tokenization");

      // Mint property NFT (representing a villa in Da Nang)
      await propertyNFT.safeMint(
        propertyOwner.address,
        "ipfs://metadata/danang-villa-001",
        "ipfs://legal/danang-villa-001-docs",
        ethers.parseUnits("500000", 6) // $500k property value
      );

      const propertyId = 1;
      const propertyData = await propertyNFT.properties(propertyId);
      expect(propertyData.appraisedValue).to.equal(ethers.parseUnits("500000", 6));
      expect(await propertyNFT.ownerOf(propertyId)).to.equal(propertyOwner.address);

      console.log("   ✅ Property NFT minted: $500k Da Nang Villa");
      console.log("   ✅ Legal documents stored on IPFS");
    });

    it("Step 2: 🔐 KYC/AML Compliance Setup", async function () {
      console.log("\n📋 Step 2: KYC/AML Compliance Setup");

      // Batch KYC approval for all users
      await kyc.setKYCBatch([
        investor1.address,
        investor2.address,
        publicUser.address,
        propertyOwner.address
      ], true);

      // Verify KYC status
      expect(await kyc.isKYC(investor1.address)).to.be.true;
      expect(await kyc.isKYC(investor2.address)).to.be.true;
      expect(await kyc.isKYC(publicUser.address)).to.be.true;

      console.log("   ✅ KYC approved for all users");
    });

    it("Step 3: 💰 Fund Users & Setup Approvals", async function () {
      console.log("\n📋 Step 3: Fund Users & Setup Approvals");

      // Fund users with USDT
      await quote.mint(investor1.address, ethers.parseUnits("100000", 6)); // $100k
      await quote.mint(investor2.address, ethers.parseUnits("50000", 6));  // $50k
      await quote.mint(publicUser.address, ethers.parseUnits("10000", 6)); // $10k

      // Fund admin with revenue token for distributions
      await revenue.mint(admin.address, ethers.parseUnits("50000", 6)); // $50k USDC

      // Setup approvals
      await quote.connect(investor1).approve(offering.getAddress(), ethers.MaxUint256);
      await quote.connect(investor2).approve(offering.getAddress(), ethers.MaxUint256);
      await quote.connect(publicUser).approve(booking.getAddress(), ethers.MaxUint256);
      await quote.connect(investor1).approve(otc.getAddress(), ethers.MaxUint256);
      await quote.connect(investor2).approve(otc.getAddress(), ethers.MaxUint256);
      await revenue.approve(shares.getAddress(), ethers.MaxUint256);

      // Approve shares for OTC trading
      await shares.connect(investor1).setApprovalForAll(otc.getAddress(), true);
      await shares.connect(investor2).setApprovalForAll(otc.getAddress(), true);

      console.log("   ✅ Users funded and approvals set");
    });

    it("Step 4: 🎯 Configure Primary Offering", async function () {
      console.log("\n📋 Step 4: Configure Primary Offering");

      const now = Math.floor(Date.now() / 1000);
      const propertyId = 1;

      // Configure offering: 5000 shares at $100 each = $500k total
      await offering.configureOffering(
        propertyId,
        quote.getAddress(),
        ethers.parseUnits("100", 6), // $100 per share
        now - 60,                    // started 1 min ago
        now + 86400,                 // ends in 24 hours
        1,                           // min 1 share per tx
        1000,                        // max 1000 shares per wallet
        propertyOwner.address,       // funds go to property owner
        true                         // active
      );

      const offeringData = await offering.offerings(propertyId);
      expect(offeringData.pricePerShare).to.equal(ethers.parseUnits("100", 6));
      expect(offeringData.active).to.be.true;

      console.log("   ✅ Primary offering configured: 5000 shares @ $100 each");
    });

    it("Step 5: 🛒 Primary Market Purchases", async function () {
      console.log("\n📋 Step 5: Primary Market Purchases");

      const propertyId = 1;
      const ownerBalanceBefore = await quote.balanceOf(propertyOwner.address);

      // Investor1 buys 300 shares ($30k)
      await offering.connect(investor1).buy(propertyId, 300);
      expect(await shares.balanceOf(investor1.address, propertyId)).to.equal(300);

      // Investor2 buys 200 shares ($20k)
      await offering.connect(investor2).buy(propertyId, 200);
      expect(await shares.balanceOf(investor2.address, propertyId)).to.equal(200);

      // Check total supply and payments
      expect(await shares.totalSupply(propertyId)).to.equal(500);
      const ownerBalanceAfter = await quote.balanceOf(propertyOwner.address);
      const totalReceived = ownerBalanceAfter - ownerBalanceBefore;
      expect(totalReceived).to.equal(ethers.parseUnits("50000", 6)); // $50k total

      console.log("   ✅ Investor1: 300 shares ($30k)");
      console.log("   ✅ Investor2: 200 shares ($20k)");
      console.log("   ✅ Property owner received: $50k");
    });

    it("Step 6: 💸 Revenue Distribution", async function () {
      console.log("\n📋 Step 6: Revenue Distribution");

      const propertyId = 1;

      // Simulate quarterly rental income: $15k
      const revenueAmount = ethers.parseUnits("15000", 6);
      await shares.depositRevenue(propertyId, revenueAmount);

      // Check pending rewards
      const investor1Pending = await shares.pendingRevenue(investor1.address, propertyId);
      const investor2Pending = await shares.pendingRevenue(investor2.address, propertyId);

      // Investor1 should get 300/500 * $15k = $9k
      // Investor2 should get 200/500 * $15k = $6k
      expect(investor1Pending).to.equal(ethers.parseUnits("9000", 6));
      expect(investor2Pending).to.equal(ethers.parseUnits("6000", 6));

      // Claim rewards
      await shares.connect(investor1).claim(propertyId);
      await shares.connect(investor2).claim(propertyId);

      expect(await revenue.balanceOf(investor1.address)).to.equal(ethers.parseUnits("9000", 6));
      expect(await revenue.balanceOf(investor2.address)).to.equal(ethers.parseUnits("6000", 6));

      console.log("   ✅ Revenue distributed: $9k to Investor1, $6k to Investor2");
    });

    it("Step 7: 📅 Booking System Setup", async function () {
      console.log("\n📋 Step 7: Booking System Setup");

      const propertyId = 1;
      const now = Math.floor(Date.now() / 1000);

      // Configure booking: investor priority for 24 hours, $300/day for public
      await booking.setConfig(
        propertyId,
        now + 86400,                 // investor priority for 24 hours
        quote.getAddress(),
        ethers.parseUnits("300", 6), // $300 per day for public booking
        ops.address                  // booking fees go to ops
      );

      // Set max 14 days per booking to prevent abuse
      await booking.setMaxRangeDays(propertyId, 14);

      const config = await booking.configs(propertyId);
      expect(config.pricePerDay).to.equal(ethers.parseUnits("300", 6));

      console.log("   ✅ Booking configured: $300/day, 14-day max, 24h investor priority");
    });

    it("Step 8: 🏖️ Investor Booking (Priority Access)", async function () {
      console.log("\n📋 Step 8: Investor Booking (Priority Access)");

      const propertyId = 1;
      const tomorrow = Math.floor((Date.now() + 86400 * 1000) / (86400 * 1000));

      // Investor1 books a week (7 days) starting tomorrow
      await booking.connect(investor1).bookInvestor(propertyId, tomorrow, tomorrow + 6);

      // Verify booking
      for (let i = 0; i < 7; i++) {
        expect(await booking.bookedBy(propertyId, tomorrow + i)).to.equal(investor1.address);
      }

      expect(await booking.isRangeAvailable(propertyId, tomorrow, tomorrow + 6)).to.be.false;
      expect(await booking.isRangeAvailable(propertyId, tomorrow + 7, tomorrow + 10)).to.be.true;

      console.log("   ✅ Investor1 booked 7 days (free for investors)");
    });

    it("Step 9: 🌍 Public Booking (After Priority Window)", async function () {
      console.log("\n📋 Step 9: Public Booking (After Priority Window)");

      // Fast forward past investor priority window
      await ethers.provider.send("evm_increaseTime", [86401]);
      await ethers.provider.send("evm_mine");

      const propertyId = 1;
      const futureDay = Math.floor((Date.now() + 86400 * 10000) / (86400 * 1000)); // 10 days from now
      const opsBalanceBefore = await quote.balanceOf(ops.address);

      // Public user books 3 days at $300/day = $900
      await booking.connect(publicUser).bookPublic(propertyId, futureDay, futureDay + 2);

      const opsBalanceAfter = await quote.balanceOf(ops.address);
      const bookingFee = opsBalanceAfter - opsBalanceBefore;
      expect(bookingFee).to.equal(ethers.parseUnits("900", 6)); // 3 days * $300

      console.log("   ✅ Public user booked 3 days for $900");
    });

    it("Step 10: 🔄 Secondary Market Trading", async function () {
      console.log("\n📋 Step 10: Secondary Market Trading");

      const propertyId = 1;

      // Investor1 creates sell order: 100 shares at $110 each (10% premium)
      await otc.connect(investor1).createAsk(
        propertyId,
        100,
        quote.getAddress(),
        ethers.parseUnits("110", 6)
      );

      const askId = 1;
      const ask = await otc.asks(askId);
      expect(ask.amount).to.equal(100);
      expect(ask.pricePerShare).to.equal(ethers.parseUnits("110", 6));

      // Investor2 buys 50 shares from the ask
      const investor2BalanceBefore = await quote.balanceOf(investor2.address);
      const investor1SharesBefore = await shares.balanceOf(investor1.address, propertyId);
      const otcAddress = await otc.getAddress();
      const escrowBefore = await shares.balanceOf(otcAddress, propertyId);

      await otc.connect(investor2).fillAsk(askId, 50);

      // Check balances after trade
      const investor2BalanceAfter = await quote.balanceOf(investor2.address);
      const investor1SharesAfter = await shares.balanceOf(investor1.address, propertyId);
      const investor2SharesAfter = await shares.balanceOf(investor2.address, propertyId);
      const escrowAfter = await shares.balanceOf(otcAddress, propertyId);

      // Investor2 paid 50 * $110 = $5500 + 0.5% fee = $5527.5 (fee paid on top by buyer)
      const paid = investor2BalanceBefore - investor2BalanceAfter;
      expect(paid).to.equal(ethers.parseUnits("5527.5", 6));

      // Share transfers: seller's balance unchanged (already escrowed), escrow reduced, buyer received 50
      expect(escrowBefore).to.equal(100);
      expect(escrowAfter).to.equal(50);
      expect(investor1SharesAfter).to.equal(investor1SharesBefore);
      expect(investor2SharesAfter).to.equal(250); // 200 + 50 bought

      console.log("   ✅ Secondary trade: 50 shares @ $110 each (10% premium)");
      console.log("   ✅ Platform fee: $27.5 (0.5%)");
    });

    it("Step 11: 📊 Final Portfolio Summary", async function () {
      console.log("\n📋 Step 11: Final Portfolio Summary");

      const propertyId = 1;

      // Check final share balances
      const investor1Shares = await shares.balanceOf(investor1.address, propertyId);
      const investor2Shares = await shares.balanceOf(investor2.address, propertyId);
      const totalSupply = await shares.totalSupply(propertyId);

      console.log("\n🏆 FINAL PORTFOLIO SUMMARY:");
      console.log("=" .repeat(50));
      console.log(`🏠 Property: Da Nang Villa ($500k value)`);
      console.log(`📊 Total Shares Issued: ${totalSupply}`);
      console.log(`👤 Investor1: ${investor1Shares} shares (${(Number(investor1Shares) * 100 / Number(totalSupply)).toFixed(1)}%)`);
      console.log(`👤 Investor2: ${investor2Shares} shares (${(Number(investor2Shares) * 100 / Number(totalSupply)).toFixed(1)}%)`);
      
      // Check revenue balances
      const investor1Revenue = await revenue.balanceOf(investor1.address);
      const investor2Revenue = await revenue.balanceOf(investor2.address);
      console.log(`💰 Investor1 Revenue Earned: $${ethers.formatUnits(investor1Revenue, 6)}`);
      console.log(`💰 Investor2 Revenue Earned: $${ethers.formatUnits(investor2Revenue, 6)}`);

      // Check booking status
      const tomorrow = Math.floor((Date.now() + 86400 * 1000) / (86400 * 1000));
      const bookedBy = await booking.bookedBy(propertyId, tomorrow);
      console.log(`📅 Tomorrow's Booking: ${bookedBy === investor1.address ? 'Investor1' : 'Available'}`);

      // Check OTC market
      const activeAsk = await otc.asks(1);
      console.log(`🔄 Active OTC Orders: ${activeAsk.remaining} shares @ $${ethers.formatUnits(activeAsk.pricePerShare, 6)}`);

      console.log("=" .repeat(50));
      console.log("✅ PalmChain Platform Test Complete!");

      // Final assertions (include escrowed shares in OTC contract)
      const otcAddress = await otc.getAddress();
      const escrowShares = await shares.balanceOf(otcAddress, propertyId);
      expect(Number(investor1Shares) + Number(investor2Shares) + Number(escrowShares)).to.equal(Number(totalSupply));
      expect(investor1Revenue + investor2Revenue).to.equal(ethers.parseUnits("15000", 6));
    });
  });
});
