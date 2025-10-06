const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Gas Comprehensive Tests", function () {
  let admin, buyer1, buyer2, ops, seller;
  let quote, revenue, kyc, shares, offering, booking, otc, propertyNFT;

  beforeEach(async function () {
    [admin, buyer1, buyer2, ops, seller] = await ethers.getSigners();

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
    shares = await Shares.deploy("ipfs://base/", admin.address, revenue.getAddress());

    const Offering = await ethers.getContractFactory("OfferingManager");
    offering = await Offering.deploy(admin.address, shares.getAddress(), kyc.getAddress());

    const Booking = await ethers.getContractFactory("BookingCalendar");
    booking = await Booking.deploy(admin.address, shares.getAddress(), kyc.getAddress());

    const OTC = await ethers.getContractFactory("OTCExchange");
    otc = await OTC.deploy(admin.address, shares.getAddress(), ops.address, 50); // 0.5% fee

    // Grant roles
    const MINTER_ROLE = ethers.id("MINTER_ROLE");
    await shares.grantRole(MINTER_ROLE, offering.getAddress());

    // Setup KYC
    await kyc.setKYCBatch([buyer1.address, buyer2.address, seller.address], true);

    // Fund users
    await quote.mint(buyer1.address, ethers.parseUnits("10000", 6)); // 10k USDT
    await quote.mint(buyer2.address, ethers.parseUnits("5000", 6));  // 5k USDT
    await revenue.mint(admin.address, ethers.parseUnits("1000", 6)); // 1k USDC for revenue

    // Approvals
    await quote.connect(buyer1).approve(offering.getAddress(), ethers.MaxUint256);
    await quote.connect(buyer2).approve(offering.getAddress(), ethers.MaxUint256);
    await quote.connect(buyer2).approve(otc.getAddress(), ethers.MaxUint256);
    await quote.connect(buyer2).approve(booking.getAddress(), ethers.MaxUint256);
    await revenue.approve(shares.getAddress(), ethers.MaxUint256);
    await shares.connect(buyer1).setApprovalForAll(otc.getAddress(), true);
  });

  describe("Property NFT Operations", function () {
    it("should measure PropertyNFT.safeMint gas", async function () {
      await propertyNFT.safeMint(
        admin.address,
        "ipfs://metadata1",
        "ipfs://legal1",
        ethers.parseUnits("500000", 6) // $500k property
      );
    });
  });

  describe("Primary Offering Operations", function () {
    beforeEach(async function () {
      const now = Math.floor(Date.now() / 1000);
      await offering.configureOffering(
        1, // propertyId
        quote.getAddress(),
        ethers.parseUnits("100", 6), // $100 per share
        now - 60,
        now + 86400,
        1, // min 1 share
        0, // no max
        ops.address,
        true
      );
    });

    it("should measure OfferingManager.buy gas (small)", async function () {
      await offering.connect(buyer1).buy(1, 10); // 10 shares
    });

    it("should measure OfferingManager.buy gas (medium)", async function () {
      await offering.connect(buyer1).buy(1, 50); // 50 shares
    });

    it("should measure OfferingManager.buy gas (large)", async function () {
      await offering.connect(buyer1).buy(1, 100); // 100 shares
    });
  });

  describe("Revenue Distribution Operations", function () {
    beforeEach(async function () {
      const now = Math.floor(Date.now() / 1000);
      await offering.configureOffering(1, quote.getAddress(), ethers.parseUnits("100", 6), now - 60, now + 86400, 1, 0, ops.address, true);
      await offering.connect(buyer1).buy(1, 100);
      await offering.connect(buyer2).buy(1, 50);
    });

    it("should measure PropertyShares.depositRevenue gas", async function () {
      await shares.depositRevenue(1, ethers.parseUnits("150", 6)); // $150 revenue
    });

    it("should measure PropertyShares.claim gas (first claim)", async function () {
      await shares.depositRevenue(1, ethers.parseUnits("150", 6));
      await shares.connect(buyer1).claim(1);
    });

    it("should measure PropertyShares.claim gas (subsequent claim)", async function () {
      await shares.depositRevenue(1, ethers.parseUnits("150", 6));
      await shares.connect(buyer1).claim(1);
      await shares.depositRevenue(1, ethers.parseUnits("75", 6));
      await shares.connect(buyer1).claim(1);
    });

    it("should measure PropertyShares.claimBatch gas", async function () {
      await shares.depositRevenue(1, ethers.parseUnits("150", 6));
      await shares.connect(buyer1).claimBatch([1]);
    });
  });

  describe("Booking Calendar Operations", function () {
    beforeEach(async function () {
      const now = Math.floor(Date.now() / 1000);
      await offering.configureOffering(1, quote.getAddress(), ethers.parseUnits("100", 6), now - 60, now + 86400, 1, 0, ops.address, true);
      await offering.connect(buyer1).buy(1, 50);

      await booking.setConfig(
        1, // propertyId
        now + 3600, // investor priority for 1 hour
        quote.getAddress(),
        ethers.parseUnits("200", 6), // $200 per day
        ops.address
      );
    });

    it("should measure BookingCalendar.bookInvestor gas (single day)", async function () {
      const dayStart = Math.floor((Date.now() + 86400 * 1000) / (86400 * 1000)); // tomorrow
      await booking.connect(buyer1).bookInvestor(1, dayStart, dayStart);
    });

    it("should measure BookingCalendar.bookInvestor gas (week)", async function () {
      const dayStart = Math.floor((Date.now() + 86400 * 1000) / (86400 * 1000));
      await booking.connect(buyer1).bookInvestor(1, dayStart, dayStart + 6); // 7 days
    });

    it("should measure BookingCalendar.bookPublic gas", async function () {
      const dayStart = Math.floor((Date.now() + 86400 * 2000) / (86400 * 1000)); // day after tomorrow
      await ethers.provider.send("evm_increaseTime", [3601]);
      await ethers.provider.send("evm_mine");
      await booking.connect(buyer2).bookPublic(1, dayStart, dayStart);
    });

    it("should measure BookingCalendar.transferBooking gas", async function () {
      const dayStart = Math.floor((Date.now() + 86400 * 1000) / (86400 * 1000));
      await booking.connect(buyer1).bookInvestor(1, dayStart, dayStart);
      await booking.connect(buyer1).transferBooking(1, dayStart, buyer2.address);
    });

    it("should measure BookingCalendar.cancelBooking gas", async function () {
      const dayStart = Math.floor((Date.now() + 86400 * 1000) / (86400 * 1000));
      await booking.connect(buyer1).bookInvestor(1, dayStart, dayStart);
      await booking.connect(buyer1).cancelBooking(1, dayStart);
    });
  });

  describe("OTC Exchange Operations", function () {
    beforeEach(async function () {
      const now = Math.floor(Date.now() / 1000);
      await offering.configureOffering(1, quote.getAddress(), ethers.parseUnits("100", 6), now - 60, now + 86400, 1, 0, ops.address, true);
      await offering.connect(buyer1).buy(1, 100);
    });

    it("should measure OTCExchange.createAsk gas", async function () {
      await otc.connect(buyer1).createAsk(
        1, // propertyId
        20, // 20 shares
        quote.getAddress(),
        ethers.parseUnits("110", 6) // $110 per share (10% premium)
      );
    });

    it("should measure OTCExchange.fillAsk gas (partial)", async function () {
      await otc.connect(buyer1).createAsk(1, 20, quote.getAddress(), ethers.parseUnits("110", 6));
      await otc.connect(buyer2).fillAsk(1, 10); // buy 10 out of 20
    });

    it("should measure OTCExchange.fillAsk gas (full)", async function () {
      await otc.connect(buyer1).createAsk(1, 20, quote.getAddress(), ethers.parseUnits("110", 6));
      await otc.connect(buyer2).fillAsk(1, 20); // buy all 20
    });

    it("should measure OTCExchange.cancelAsk gas", async function () {
      await otc.connect(buyer1).createAsk(1, 20, quote.getAddress(), ethers.parseUnits("110", 6));
      await otc.connect(buyer1).cancelAsk(1);
    });
  });

  describe("Complex Workflow Gas Tests", function () {
    it("should measure complete investor journey gas", async function () {
      // 1. Configure offering
      const now = Math.floor(Date.now() / 1000);
      await offering.configureOffering(1, quote.getAddress(), ethers.parseUnits("100", 6), now - 60, now + 86400, 1, 0, ops.address, true);

      // 2. Buy shares
      await offering.connect(buyer1).buy(1, 50);

      // 3. Deposit revenue
      await shares.depositRevenue(1, ethers.parseUnits("100", 6));

      // 4. Claim revenue
      await shares.connect(buyer1).claim(1);

      // 5. Book time
      const dayStart = Math.floor((Date.now() + 86400 * 1000) / (86400 * 1000));
      await booking.setConfig(1, now + 3600, quote.getAddress(), ethers.parseUnits("200", 6), ops.address);
      await booking.connect(buyer1).bookInvestor(1, dayStart, dayStart);

      // 6. Sell on secondary market
      await otc.connect(buyer1).createAsk(1, 10, quote.getAddress(), ethers.parseUnits("110", 6));
    });
  });
});
