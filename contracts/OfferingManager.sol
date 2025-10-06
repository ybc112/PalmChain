// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

import {PropertyShares} from "./PropertyShares.sol";
import {KYCRegistry} from "./KYCRegistry.sol";

/// @title Primary Offering Manager
/// @notice Handles initial sale of property shares for accepted ERC20s (USDT/U2U).
contract OfferingManager is AccessControl, Pausable {
    using SafeERC20 for IERC20;

    bytes32 public constant OPERATOR_ROLE = keccak256("OPERATOR_ROLE");

    PropertyShares public immutable shares;
    KYCRegistry public immutable kyc;

    struct Offering {
        IERC20 quoteToken;        // payment token (e.g., USDT/U2U)
        uint256 pricePerShare;    // in quoteToken smallest units
        uint256 start;            // start timestamp
        uint256 end;              // end timestamp
        uint256 minPerTx;         // minimum shares per purchase
        uint256 maxPerWallet;     // max cumulative shares per wallet
        address beneficiary;      // where funds go
        bool active;              // on/off switch
    }

    // propertyId => offering
    mapping(uint256 => Offering) public offerings;
    // propertyId => user => purchased amount (cumulative)
    mapping(uint256 => mapping(address => uint256)) public purchased;

    event OfferingConfigured(uint256 indexed propertyId, address quoteToken, uint256 pricePerShare);
    event Purchased(uint256 indexed propertyId, address indexed buyer, uint256 sharesAmount, uint256 paid);

    constructor(address admin, PropertyShares _shares, KYCRegistry _kyc) {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(OPERATOR_ROLE, admin);
        shares = _shares;
        kyc = _kyc;
    }

    function pause() external onlyRole(OPERATOR_ROLE) { _pause(); }
    function unpause() external onlyRole(OPERATOR_ROLE) { _unpause(); }

    function configureOffering(
        uint256 propertyId,
        IERC20 quoteToken,
        uint256 pricePerShare,
        uint256 start,
        uint256 end,
        uint256 minPerTx,
        uint256 maxPerWallet,
        address beneficiary,
        bool active
    ) external onlyRole(OPERATOR_ROLE) {
        require(address(quoteToken) != address(0), "token=0");
        require(beneficiary != address(0), "benef=0");
        offerings[propertyId] = Offering({
            quoteToken: quoteToken,
            pricePerShare: pricePerShare,
            start: start,
            end: end,
            minPerTx: minPerTx,
            maxPerWallet: maxPerWallet,
            beneficiary: beneficiary,
            active: active
        });
        emit OfferingConfigured(propertyId, address(quoteToken), pricePerShare);
    }

    function buy(uint256 propertyId, uint256 shareAmount) external whenNotPaused {
        Offering memory ofr = offerings[propertyId];
        require(ofr.active, "inactive");
        require(block.timestamp >= ofr.start && block.timestamp <= ofr.end, "not in window");
        require(shareAmount >= ofr.minPerTx, "below min");
        uint256 newPurchased = purchased[propertyId][msg.sender] + shareAmount;
        require(ofr.maxPerWallet == 0 || newPurchased <= ofr.maxPerWallet, "exceeds max");
        require(kyc.isKYC(msg.sender), "KYC required");

        uint256 cost = shareAmount * ofr.pricePerShare;
        ofr.quoteToken.safeTransferFrom(msg.sender, ofr.beneficiary, cost);
        purchased[propertyId][msg.sender] = newPurchased;
        shares.mint(msg.sender, propertyId, shareAmount);
        emit Purchased(propertyId, msg.sender, shareAmount, cost);
    }
}

