const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Gas Admin & Setup Operations", function () {
  let admin, user1, user2, user3;
  let kyc, shares, offering, booking, otc, propertyNFT;

  beforeEach(async function () {
    [admin, user1, user2, user3] = await ethers.getSigners();

    // Deploy contracts
    const KYC = await ethers.getContractFactory("KYCRegistry");
    kyc = await KYC.deploy(admin.address);

    const PropertyNFT = await ethers.getContractFactory("PropertyNFT");
    propertyNFT = await PropertyNFT.deploy(admin.address);

    const MockERC20 = await ethers.getContractFactory("MockERC20");
    const revenue = await MockERC20.deploy("USDC", "USDC", 6);

    const Shares = await ethers.getContractFactory("PropertyShares");
    shares = await Shares.deploy("ipfs://base/", admin.address, revenue.getAddress());

    const Offering = await ethers.getContractFactory("OfferingManager");
    offering = await Offering.deploy(admin.address, shares.getAddress(), kyc.getAddress());

    const Booking = await ethers.getContractFactory("BookingCalendar");
    booking = await Booking.deploy(admin.address, shares.getAddress(), kyc.getAddress());

    const OTC = await ethers.getContractFactory("OTCExchange");
    otc = await OTC.deploy(admin.address, shares.getAddress(), admin.address, 50);
  });

  describe("KYC Operations", function () {
    it("should measure KYCRegistry.setKYC gas (single)", async function () {
      await kyc.setKYC(user1.address, true);
    });

    it("should measure KYCRegistry.setKYCBatch gas (small batch)", async function () {
      await kyc.setKYCBatch([user1.address, user2.address], true);
    });

    it("should measure KYCRegistry.setKYCBatch gas (medium batch)", async function () {
      const users = [user1.address, user2.address, user3.address];
      await kyc.setKYCBatch(users, true);
    });

    it("should measure KYCRegistry.setKYCBatch gas (large batch)", async function () {
      // Generate 10 addresses for batch test
      const users = [];
      for (let i = 0; i < 10; i++) {
        users.push(ethers.Wallet.createRandom().address);
      }
      await kyc.setKYCBatch(users, true);
    });
  });

  describe("Role Management Operations", function () {
    it("should measure AccessControl.grantRole gas", async function () {
      const MINTER_ROLE = ethers.id("MINTER_ROLE");
      await shares.grantRole(MINTER_ROLE, user1.address);
    });

    it("should measure AccessControl.revokeRole gas", async function () {
      const MINTER_ROLE = ethers.id("MINTER_ROLE");
      await shares.grantRole(MINTER_ROLE, user1.address);
      await shares.revokeRole(MINTER_ROLE, user1.address);
    });

    it("should measure AccessControl.renounceRole gas", async function () {
      const MINTER_ROLE = ethers.id("MINTER_ROLE");
      await shares.grantRole(MINTER_ROLE, user1.address);
      await shares.connect(user1).renounceRole(MINTER_ROLE, user1.address);
    });
  });

  describe("Configuration Operations", function () {
    it("should measure OfferingManager.configureOffering gas", async function () {
      const MockERC20 = await ethers.getContractFactory("MockERC20");
      const quote = await MockERC20.deploy("USDT", "USDT", 6);
      
      const now = Math.floor(Date.now() / 1000);
      await offering.configureOffering(
        1, // propertyId
        quote.getAddress(),
        ethers.parseUnits("100", 6), // $100 per share
        now,
        now + 86400,
        1, // min 1 share
        1000, // max 1000 shares per wallet
        admin.address,
        true
      );
    });

    it("should measure BookingCalendar.setConfig gas", async function () {
      const MockERC20 = await ethers.getContractFactory("MockERC20");
      const quote = await MockERC20.deploy("USDT", "USDT", 6);
      
      const now = Math.floor(Date.now() / 1000);
      await booking.setConfig(
        1, // propertyId
        now + 3600, // investor priority for 1 hour
        quote.getAddress(),
        ethers.parseUnits("200", 6), // $200 per day
        admin.address
      );
    });

    it("should measure PropertyShares.setBaseURI gas", async function () {
      await shares.setBaseURI("ipfs://newbase/");
    });

    it("should measure PropertyShares.setRevenueToken gas", async function () {
      const MockERC20 = await ethers.getContractFactory("MockERC20");
      const newRevenue = await MockERC20.deploy("USDT", "USDT", 6);
      await shares.setRevenueToken(newRevenue.getAddress());
    });

    it("should measure OTCExchange.setFee gas", async function () {
      await otc.setFee(user1.address, 100); // 1% fee
    });
  });

  describe("Pause/Unpause Operations", function () {
    it("should measure pause gas", async function () {
      await shares.pause();
    });

    it("should measure unpause gas", async function () {
      await shares.pause();
      await shares.unpause();
    });
  });

  describe("Deployment Gas Costs", function () {
    it("should measure contract deployment gas", async function () {
      // This test shows deployment costs in the gas report
      const MockERC20 = await ethers.getContractFactory("MockERC20");
      await MockERC20.deploy("Test", "TEST", 18);

      const KYC = await ethers.getContractFactory("KYCRegistry");
      await KYC.deploy(admin.address);

      const PropertyNFT = await ethers.getContractFactory("PropertyNFT");
      await PropertyNFT.deploy(admin.address);

      const revenue = await MockERC20.deploy("USDC", "USDC", 6);
      const Shares = await ethers.getContractFactory("PropertyShares");
      await Shares.deploy("ipfs://base/", admin.address, revenue.getAddress());
    });
  });
});
