// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";


import {PropertyShares} from "./PropertyShares.sol";
import {KYCRegistry} from "./KYCRegistry.sol";

/// @title Booking Calendar for Timeshare Usage
/// @notice Simple daily-slot booking with investor priority window and public booking.
contract BookingCalendar is AccessControl, Pausable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    bytes32 public constant OPERATOR_ROLE = keccak256("OPERATOR_ROLE");

    PropertyShares public immutable shares;
    KYCRegistry public immutable kyc;

    struct BookingConfig {
        uint64 investorOnlyUntil; // timestamp; before this, only investors can book
        IERC20 quoteToken;        // payment token for public bookings
        uint256 pricePerDay;      // flat price per day in quote token (MVP)
        address beneficiary;      // receiver of public booking payments
    }

    // propertyId => config
    mapping(uint256 => BookingConfig) public configs;

    // Optional per-property safety cap to prevent huge ranges in a single tx (0 = unlimited)
    mapping(uint256 => uint16) public maxRangeDays;

    /// @notice Set maximum days allowed per single booking tx for a property (0 = unlimited)
    function setMaxRangeDays(uint256 propertyId, uint16 maxDays) external onlyRole(OPERATOR_ROLE) {
        maxRangeDays[propertyId] = maxDays;
    }

    // propertyId => dayIndex => bookedBy
    mapping(uint256 => mapping(uint32 => address)) public bookedBy;

    event ConfigUpdated(uint256 indexed propertyId, uint64 investorOnlyUntil, address quoteToken, uint256 pricePerDay);
    event Booked(uint256 indexed propertyId, uint32 dayStart, uint32 dayEnd, address indexed by, bool investor);
    event BookingTransferred(uint256 indexed propertyId, uint32 day, address from, address to);
    event BookingCancelled(uint256 indexed propertyId, uint32 day, address by);

    constructor(address admin, PropertyShares _shares, KYCRegistry _kyc) {
        shares = _shares;
        kyc = _kyc;
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(OPERATOR_ROLE, admin);
    }

    function setConfig(
        uint256 propertyId,
        uint64 investorOnlyUntil,
        IERC20 quoteToken,
        uint256 pricePerDay,
        address beneficiary
    ) external onlyRole(OPERATOR_ROLE) {
        require(beneficiary != address(0), "benef=0");
        configs[propertyId] = BookingConfig({
            investorOnlyUntil: investorOnlyUntil,
            quoteToken: quoteToken,
            pricePerDay: pricePerDay,
            beneficiary: beneficiary
        });
        emit ConfigUpdated(propertyId, investorOnlyUntil, address(quoteToken), pricePerDay);
    }

    function pause() external onlyRole(OPERATOR_ROLE) { _pause(); }
    function unpause() external onlyRole(OPERATOR_ROLE) { _unpause(); }

    function _dayIndex(uint256 ts) internal pure returns (uint32) { return uint32(ts / 1 days); }

    function isRangeAvailable(uint256 propertyId, uint32 dayStart, uint32 dayEnd) public view returns (bool) {
        for (uint32 d = dayStart; d <= dayEnd; d++) {
            if (bookedBy[propertyId][d] != address(0)) return false;
        }
        return true;
    }

    function _bookRange(uint256 propertyId, uint32 dayStart, uint32 dayEnd, address user, bool investor) internal {
        require(dayEnd >= dayStart, "range");
        uint32 today = _dayIndex(block.timestamp);
        require(dayStart >= today, "past");
        uint256 len = uint256(dayEnd) - uint256(dayStart) + 1;
        uint16 cap = maxRangeDays[propertyId];
        require(cap == 0 || len <= cap, "range too long");
        require(isRangeAvailable(propertyId, dayStart, dayEnd), "occupied");
        for (uint32 d = dayStart; d <= dayEnd; d++) {
            bookedBy[propertyId][d] = user;
        }
        emit Booked(propertyId, dayStart, dayEnd, user, investor);
    }

    /// @notice Investor booking; requires holding >0 shares and KYC.
    function bookInvestor(uint256 propertyId, uint32 dayStart, uint32 dayEnd) external whenNotPaused {
        require(kyc.isKYC(msg.sender), "KYC required");
        require(shares.balanceOf(msg.sender, propertyId) > 0, "no shares");
        // Investors can always book; operators can tune priority via front-end or investorOnly window for public
        _bookRange(propertyId, dayStart, dayEnd, msg.sender, true);
    }

    /// @notice Public booking after investor-only window. Pays flat price per day to beneficiary.
    function bookPublic(uint256 propertyId, uint32 dayStart, uint32 dayEnd) external whenNotPaused nonReentrant {
        BookingConfig memory cfg = configs[propertyId];
        require(block.timestamp > cfg.investorOnlyUntil, "investor priority");
        require(kyc.isKYC(msg.sender), "KYC required");
        require(address(cfg.quoteToken) != address(0) && cfg.pricePerDay > 0, "config");
        uint256 daysCount = uint256(dayEnd) - uint256(dayStart) + 1;
        uint256 cost = daysCount * cfg.pricePerDay;
        cfg.quoteToken.safeTransferFrom(msg.sender, cfg.beneficiary, cost);
        _bookRange(propertyId, dayStart, dayEnd, msg.sender, false);
    }

    function transferBooking(uint256 propertyId, uint32 day, address to) external whenNotPaused {
        require(to != address(0), "to=0");
        require(bookedBy[propertyId][day] == msg.sender, "not owner");
        bookedBy[propertyId][day] = to;
        emit BookingTransferred(propertyId, day, msg.sender, to);
    }

    function cancelBooking(uint256 propertyId, uint32 day) external whenNotPaused {
        require(bookedBy[propertyId][day] == msg.sender || hasRole(OPERATOR_ROLE, msg.sender), "no auth");
        bookedBy[propertyId][day] = address(0);
        emit BookingCancelled(propertyId, day, msg.sender);
    }
}

