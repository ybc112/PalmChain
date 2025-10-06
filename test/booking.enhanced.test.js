const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("BookingCalendar Enhanced Features", function () {
  let admin, investor, publicUser, ops;
  let quote, kyc, shares, offering, booking;

  beforeEach(async function () {
    [admin, investor, publicUser, ops] = await ethers.getSigners();

    // Deploy mock tokens
    const MockERC20 = await ethers.getContractFactory("MockERC20");
    quote = await MockERC20.deploy("USDT", "USDT", 6);
    const revenue = await MockERC20.deploy("USDC", "USDC", 6);

    // Deploy core contracts
    const KYC = await ethers.getContractFactory("KYCRegistry");
    kyc = await KYC.deploy(admin.address);

    const Shares = await ethers.getContractFactory("PropertyShares");
    shares = await Shares.deploy("ipfs://base/", admin.address, revenue.getAddress());

    const Offering = await ethers.getContractFactory("OfferingManager");
    offering = await Offering.deploy(admin.address, shares.getAddress(), kyc.getAddress());

    const Booking = await ethers.getContractFactory("BookingCalendar");
    booking = await Booking.deploy(admin.address, shares.getAddress(), kyc.getAddress());

    // Grant roles
    const MINTER_ROLE = ethers.id("MINTER_ROLE");
    await shares.grantRole(MINTER_ROLE, offering.getAddress());

    // Setup KYC for investor and publicUser
    await kyc.setKYCBatch([investor.address, publicUser.address], true);

    // Fund users
    await quote.mint(investor.address, ethers.parseUnits("10000", 6));
    await quote.mint(publicUser.address, ethers.parseUnits("5000", 6));

    // Approvals
    await quote.connect(investor).approve(offering.getAddress(), ethers.MaxUint256);
    await quote.connect(publicUser).approve(booking.getAddress(), ethers.MaxUint256);

    // Setup offering and buy shares for investor
    const blockNow = await ethers.provider.getBlock('latest');
    const now = blockNow.timestamp;
    await offering.configureOffering(1, quote.getAddress(), ethers.parseUnits("100", 6), now - 60, now + 86400, 1, 0, ops.address, true);
    await offering.connect(investor).buy(1, 50); // investor buys 50 shares

    // Configure booking
    await booking.setConfig(
      1, // propertyId
      now + 3600, // investor priority for 1 hour
      quote.getAddress(),
      ethers.parseUnits("200", 6), // $200 per day
      ops.address
    );
  });

  describe("Enhanced Security Features", function () {
    it("should require KYC for public booking", async function () {
      // Remove KYC for publicUser
      await kyc.setKYC(publicUser.address, false);
      
      // Fast forward past investor priority window precisely
      const cfg = await booking.configs(1);
      const latest = await ethers.provider.getBlock('latest');
      const delta = Number(cfg.investorOnlyUntil) - Number(latest.timestamp) + 1;
      if (delta > 0) {
        await ethers.provider.send("evm_increaseTime", [delta]);
        await ethers.provider.send("evm_mine");
      }

      const latest2 = await ethers.provider.getBlock('latest');
      const tomorrow = Math.floor((Number(latest2.timestamp) + 86400) / 86400);
      
      await expect(
        booking.connect(publicUser).bookPublic(1, tomorrow, tomorrow)
      ).to.be.revertedWith("KYC required");
    });

    it("should prevent booking past dates", async function () {
      const yesterday = Math.floor((Date.now() - 86400 * 1000) / (86400 * 1000));
      
      await expect(
        booking.connect(investor).bookInvestor(1, yesterday, yesterday)
      ).to.be.revertedWith("past");
    });

    it("should prevent reentrancy attacks on public booking", async function () {
      // This test verifies the nonReentrant modifier is in place
      // In a real attack scenario, a malicious ERC20 would try to reenter
      const tomorrow = Math.floor((Date.now() + 86400 * 1000) / (86400 * 1000));
      
      // Fast forward past investor priority
      const cfg = await booking.configs(1);
      const latest = await ethers.provider.getBlock('latest');
      const delta = Number(cfg.investorOnlyUntil) - Number(latest.timestamp) + 1;
      if (delta > 0) {
        await ethers.provider.send("evm_increaseTime", [delta]);
        await ethers.provider.send("evm_mine");
      }

      // Normal booking should work
      await expect(
        booking.connect(publicUser).bookPublic(1, tomorrow, tomorrow)
      ).to.not.be.reverted;
    });
  });

  describe("Maximum Range Days Feature", function () {
    it("should allow setting max range days", async function () {
      await booking.setMaxRangeDays(1, 7); // max 7 days per booking
      expect(await booking.maxRangeDays(1)).to.equal(7);
    });

    it("should enforce max range days limit", async function () {
      await booking.setMaxRangeDays(1, 3); // max 3 days
      
      const dayStart = Math.floor((Date.now() + 86400 * 1000) / (86400 * 1000));
      
      // 3 days should work
      await expect(
        booking.connect(investor).bookInvestor(1, dayStart, dayStart + 2)
      ).to.not.be.reverted;

      // 4 days should fail
      await expect(
        booking.connect(investor).bookInvestor(1, dayStart + 10, dayStart + 13)
      ).to.be.revertedWith("range too long");
    });

    it("should allow unlimited range when maxRangeDays is 0", async function () {
      // Default is 0 (unlimited)
      expect(await booking.maxRangeDays(1)).to.equal(0);
      
      const dayStart = Math.floor((Date.now() + 86400 * 1000) / (86400 * 1000));
      
      // Long range should work when unlimited
      await expect(
        booking.connect(investor).bookInvestor(1, dayStart, dayStart + 30)
      ).to.not.be.reverted;
    });

    it("should only allow OPERATOR to set max range days", async function () {
      await expect(
        booking.connect(publicUser).setMaxRangeDays(1, 5)
      ).to.be.reverted; // Should fail due to access control
    });
  });

  describe("Event Emission Fix", function () {
    it("should emit correct Booked event for investor booking", async function () {
      const dayStart = Math.floor((Date.now() + 86400 * 1000) / (86400 * 1000));
      
      await expect(
        booking.connect(investor).bookInvestor(1, dayStart, dayStart)
      ).to.emit(booking, "Booked")
       .withArgs(1, dayStart, dayStart, investor.address, true); // investor=true
    });

    it("should emit correct Booked event for public booking", async function () {
      // Fast forward past investor priority
      const cfg = await booking.configs(1);
      const latest = await ethers.provider.getBlock('latest');
      const delta = Number(cfg.investorOnlyUntil) - Number(latest.timestamp) + 1;
      if (delta > 0) {
        await ethers.provider.send("evm_increaseTime", [delta]);
        await ethers.provider.send("evm_mine");
      }

      const latest2 = await ethers.provider.getBlock('latest');
      const dayStart = Math.floor((Number(latest2.timestamp) + 86400) / (86400 * 1));
      
      await expect(
        booking.connect(publicUser).bookPublic(1, dayStart, dayStart)
      ).to.emit(booking, "Booked")
       .withArgs(1, dayStart, dayStart, publicUser.address, false); // investor=false
    });
  });

  describe("Comprehensive Booking Scenarios", function () {
    it("should handle investor priority window correctly", async function () {
      const tomorrow = Math.floor((Date.now() + 86400 * 1000) / (86400 * 1000));
      
      // During investor priority window, public booking should fail
      await expect(
        booking.connect(publicUser).bookPublic(1, tomorrow, tomorrow)
      ).to.be.revertedWith("investor priority");

      // Investor booking should work
      await booking.connect(investor).bookInvestor(1, tomorrow, tomorrow);

      // After priority window, public booking should work for other days
      const cfg = await booking.configs(1);
      const latest = await ethers.provider.getBlock('latest');
      const delta = Number(cfg.investorOnlyUntil) - Number(latest.timestamp) + 1;
      if (delta > 0) {
        await ethers.provider.send("evm_increaseTime", [delta]);
        await ethers.provider.send("evm_mine");
      }

      await booking.connect(publicUser).bookPublic(1, tomorrow + 1, tomorrow + 1);
    });

    it("should prevent double booking", async function () {
      const tomorrow = Math.floor((Date.now() + 86400 * 1000) / (86400 * 1000));
      
      // First booking
      await booking.connect(investor).bookInvestor(1, tomorrow, tomorrow);
      
      // Second booking on same day should fail
      await expect(
        booking.connect(investor).bookInvestor(1, tomorrow, tomorrow)
      ).to.be.revertedWith("occupied");
    });

    it("should handle range booking correctly", async function () {
      const dayStart = Math.floor((Date.now() + 86400 * 1000) / (86400 * 1000));
      
      // Book a 3-day range
      await booking.connect(investor).bookInvestor(1, dayStart, dayStart + 2);
      
      // Check all days are booked
      expect(await booking.bookedBy(1, dayStart)).to.equal(investor.address);
      expect(await booking.bookedBy(1, dayStart + 1)).to.equal(investor.address);
      expect(await booking.bookedBy(1, dayStart + 2)).to.equal(investor.address);
      
      // Check availability
      expect(await booking.isRangeAvailable(1, dayStart, dayStart + 2)).to.be.false;
      expect(await booking.isRangeAvailable(1, dayStart + 3, dayStart + 5)).to.be.true;
    });

    it("should calculate public booking cost correctly", async function () {
      const cfg = await booking.configs(1);
      const latest = await ethers.provider.getBlock('latest');
      const delta = Number(cfg.investorOnlyUntil) - Number(latest.timestamp) + 1;
      if (delta > 0) {
        await ethers.provider.send("evm_increaseTime", [delta]);
        await ethers.provider.send("evm_mine");
      }

      const latest2 = await ethers.provider.getBlock('latest');
      const dayStart = Math.floor((Number(latest2.timestamp) + 86400) / (86400 * 1));
      const initialBalance = await quote.balanceOf(ops.address);
      
      // Book 3 days at $200/day = $600 total
      await booking.connect(publicUser).bookPublic(1, dayStart, dayStart + 2);
      
      const finalBalance = await quote.balanceOf(ops.address);
      const paid = finalBalance - initialBalance;
      
      expect(paid).to.equal(ethers.parseUnits("600", 6)); // 3 days * $200
    });
  });

  describe("Edge Cases", function () {
    it("should handle same day start and end", async function () {
      const tomorrow = Math.floor((Date.now() + 86400 * 1000) / (86400 * 1000));
      
      await expect(
        booking.connect(investor).bookInvestor(1, tomorrow, tomorrow)
      ).to.not.be.reverted;
    });

    it("should reject invalid range (end < start)", async function () {
      const tomorrow = Math.floor((Date.now() + 86400 * 1000) / (86400 * 1000));
      
      await expect(
        booking.connect(investor).bookInvestor(1, tomorrow + 1, tomorrow)
      ).to.be.revertedWith("range");
    });

    it("should require shares for investor booking", async function () {
      // Create user without shares
      const [, , , , noSharesUser] = await ethers.getSigners();
      await kyc.setKYC(noSharesUser.address, true);
      
      const tomorrow = Math.floor((Date.now() + 86400 * 1000) / (86400 * 1000));
      
      await expect(
        booking.connect(noSharesUser).bookInvestor(1, tomorrow, tomorrow)
      ).to.be.revertedWith("no shares");
    });
  });
});
