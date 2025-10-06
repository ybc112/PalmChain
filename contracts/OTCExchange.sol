// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ERC1155Holder} from "@openzeppelin/contracts/token/ERC1155/utils/ERC1155Holder.sol";

import {PropertyShares} from "./PropertyShares.sol";

/// @title Simple P2P Secondary Market (OTC) for Property Shares
/// @notice Escrow-based asks that can be bought partially or fully.
contract OTCExchange is AccessControl, Pausable, ERC1155Holder {
    using SafeERC20 for IERC20;

    bytes32 public constant OPERATOR_ROLE = keccak256("OPERATOR_ROLE");

    PropertyShares public immutable shares;
    address public feeReceiver;
    uint96 public feeBps; // e.g., 50 = 0.5%

    struct Ask {
        address seller;
        uint256 propertyId;
        uint256 amount;       // original amount
        uint256 remaining;    // remaining amount for sale
        IERC20 quoteToken;    // payment token
        uint256 pricePerShare;// in quote token
        bool active;
    }

    uint256 public nextAskId = 1;
    mapping(uint256 => Ask) public asks;

    event AskCreated(uint256 indexed askId, address indexed seller, uint256 indexed propertyId, uint256 amount, address quoteToken, uint256 pricePerShare);
    event AskFilled(uint256 indexed askId, address indexed buyer, uint256 amount, uint256 paid, uint256 fee);
    event AskCancelled(uint256 indexed askId);

    constructor(address admin, PropertyShares _shares, address _feeReceiver, uint96 _feeBps) {
        shares = _shares;
        feeReceiver = _feeReceiver;
        feeBps = _feeBps;
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(OPERATOR_ROLE, admin);
    }

    function setFee(address _receiver, uint96 _bps) external onlyRole(OPERATOR_ROLE) {
        require(_bps <= 2000, "fee too high");
        feeReceiver = _receiver;
        feeBps = _bps;
    }

    function pause() external onlyRole(OPERATOR_ROLE) { _pause(); }
    function unpause() external onlyRole(OPERATOR_ROLE) { _unpause(); }

    function createAsk(uint256 propertyId, uint256 amount, IERC20 quoteToken, uint256 pricePerShare) external whenNotPaused returns (uint256 askId) {
        require(amount > 0, "amount=0");
        require(address(quoteToken) != address(0), "token=0");
        askId = nextAskId++;
        asks[askId] = Ask({
            seller: msg.sender,
            propertyId: propertyId,
            amount: amount,
            remaining: amount,
            quoteToken: quoteToken,
            pricePerShare: pricePerShare,
            active: true
        });
        // Escrow shares
        shares.safeTransferFrom(msg.sender, address(this), propertyId, amount, "");
        emit AskCreated(askId, msg.sender, propertyId, amount, address(quoteToken), pricePerShare);
    }

    function fillAsk(uint256 askId, uint256 amount) external whenNotPaused {
        Ask storage a = asks[askId];
        require(a.active, "inactive");
        require(amount > 0 && amount <= a.remaining, "amount");
        uint256 cost = amount * a.pricePerShare;
        uint256 fee = (cost * feeBps) / 10_000;
        // Buyer pays cost to seller and fee to platform (cost + fee total)
        a.quoteToken.safeTransferFrom(msg.sender, a.seller, cost);
        if (fee > 0 && feeReceiver != address(0)) {
            a.quoteToken.safeTransferFrom(msg.sender, feeReceiver, fee);
        }
        a.remaining -= amount;
        if (a.remaining == 0) a.active = false;
        shares.safeTransferFrom(address(this), msg.sender, a.propertyId, amount, "");
        emit AskFilled(askId, msg.sender, amount, cost, fee);
    }

    function cancelAsk(uint256 askId) external {
        Ask storage a = asks[askId];
        require(a.active, "inactive");
        require(msg.sender == a.seller || hasRole(OPERATOR_ROLE, msg.sender), "no auth");
        a.active = false;
        if (a.remaining > 0) {
            uint256 rem = a.remaining;
            a.remaining = 0; // effects before interactions
            shares.safeTransferFrom(address(this), a.seller, a.propertyId, rem, "");
        }
        emit AskCancelled(askId);
    }
    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(AccessControl, ERC1155Holder)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}

