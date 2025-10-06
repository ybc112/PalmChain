// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

/// @title Fractional Property Shares (ERC1155)
/// @notice tokenId == propertyId (from PropertyNFT). Includes revenue distribution via "acc per share".
contract PropertyShares is ERC1155, AccessControl, Pausable, ReentrancyGuard {
    using Strings for uint256;
    using SafeERC20 for IERC20;

    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");
    bytes32 public constant PAUSER_ROLE = keccak256("PAUSER_ROLE");

    // Metadata base for tokenURI(id) = string(abi.encodePacked(baseURI, id))
    string public baseURI;

    // Total supply per propertyId
    mapping(uint256 => uint256) public totalSupply;

    // Revenue distribution (single ERC20 token for simplicity)
    IERC20 public revenueToken;
    uint256 private constant ACC_PRECISION = 1e18;

    mapping(uint256 => uint256) public accRevenuePerShare; // propertyId => accumulated per share (scaled)
    mapping(address => mapping(uint256 => uint256)) public rewardDebt; // user => propertyId => balance * acc at last update
    mapping(address => mapping(uint256 => uint256)) public owed; // user => propertyId => accumulated, not-yet-claimed

    event RevenueDeposited(uint256 indexed propertyId, uint256 amount, uint256 accPerShare);
    event RevenueClaimed(address indexed user, uint256 indexed propertyId, uint256 amount);

    constructor(string memory _baseURI, address admin, IERC20 _revenueToken)
        ERC1155("")
    {
        baseURI = _baseURI;
        revenueToken = _revenueToken;
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(MINTER_ROLE, admin);
        _grantRole(PAUSER_ROLE, admin);
    }

    function uri(uint256 id) public view override returns (string memory) {
        return string.concat(baseURI, id.toString());
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC1155, AccessControl)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }

    function setBaseURI(string calldata _baseURI) external onlyRole(DEFAULT_ADMIN_ROLE) { baseURI = _baseURI; }
    function setRevenueToken(IERC20 token) external onlyRole(DEFAULT_ADMIN_ROLE) { revenueToken = token; }

    function pause() external onlyRole(PAUSER_ROLE) { _pause(); }
    function unpause() external onlyRole(PAUSER_ROLE) { _unpause(); }

    // Mint/burn managed by OfferingManager or admin
    function mint(address to, uint256 id, uint256 amount) external onlyRole(MINTER_ROLE) {
        _updateUserRewards(to, id); // settle before balance change
        totalSupply[id] += amount;
        _mint(to, id, amount, "");
    }

    function burn(address from, uint256 id, uint256 amount) external {
        require(from == msg.sender || isApprovedForAll(from, msg.sender), "Not owner or approved");
        _updateUserRewards(from, id);
        totalSupply[id] -= amount;
        _burn(from, id, amount);
    }

    /// @notice Operator deposits revenue for a property; token must be approved to this contract.
    function depositRevenue(uint256 id, uint256 amount) external whenNotPaused nonReentrant {
        require(totalSupply[id] > 0, "No supply");
        require(amount > 0, "amount=0");
        revenueToken.safeTransferFrom(msg.sender, address(this), amount);
        accRevenuePerShare[id] += (amount * ACC_PRECISION) / totalSupply[id];
        emit RevenueDeposited(id, amount, accRevenuePerShare[id]);
    }

    function pendingRevenue(address user, uint256 id) public view returns (uint256) {
        uint256 bal = balanceOf(user, id);
        uint256 acc = accRevenuePerShare[id];
        uint256 debt = rewardDebt[user][id];
        uint256 entitled = (bal * acc) / ACC_PRECISION;
        uint256 delta = entitled > debt ? entitled - debt : 0;
        return owed[user][id] + delta;
    }

    function claim(uint256 id) public nonReentrant returns (uint256 amount) {
        amount = _claimOne(id);
    }

    function claimBatch(uint256[] calldata ids) external nonReentrant {
        for (uint256 i = 0; i < ids.length; i++) {
            _claimOne(ids[i]);
        }
    }

    function _claimOne(uint256 id) internal returns (uint256 amount) {
        // Settle to owed first, then pay
        _updateUserRewards(msg.sender, id);
        amount = owed[msg.sender][id];
        if (amount > 0) {
            owed[msg.sender][id] = 0;
            revenueToken.safeTransfer(msg.sender, amount);
            emit RevenueClaimed(msg.sender, id, amount);
        }
    }

    // Settle user before any balance changes to preserve fairness (OZ v5 hook)
    function _update(
        address from,
        address to,
        uint256[] memory ids,
        uint256[] memory values
    ) internal override whenNotPaused {
        if (from != address(0)) {
            for (uint256 i = 0; i < ids.length; i++) _updateUserRewards(from, ids[i]);
        }
        if (to != address(0)) {
            for (uint256 i = 0; i < ids.length; i++) _updateUserRewards(to, ids[i]);
        }
        super._update(from, to, ids, values);
    }

    function _updateUserRewards(address user, uint256 id) internal {
        if (user == address(0)) return;
        uint256 bal = balanceOf(user, id);
        uint256 acc = accRevenuePerShare[id];
        uint256 entitled = (bal * acc) / ACC_PRECISION;
        uint256 debt = rewardDebt[user][id];
        if (entitled > debt) {
            owed[user][id] += (entitled - debt);
        }
        rewardDebt[user][id] = entitled;
    }
}

