// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

/// @title KYC/AML Registry
/// @notice Simple on-chain registry to mark addresses as KYC-approved.
contract KYCRegistry is AccessControl {
    bytes32 public constant KYC_ADMIN_ROLE = keccak256("KYC_ADMIN_ROLE");

    mapping(address => bool) private _kyc;

    event KYCUpdated(address indexed account, bool approved, address indexed operator);

    constructor(address admin) {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(KYC_ADMIN_ROLE, admin);
    }

    function setKYC(address account, bool approved) external onlyRole(KYC_ADMIN_ROLE) {
        _kyc[account] = approved;
        emit KYCUpdated(account, approved, msg.sender);
    }

    function setKYCBatch(address[] calldata accounts, bool approved) external onlyRole(KYC_ADMIN_ROLE) {
        for (uint256 i = 0; i < accounts.length; i++) {
            _kyc[accounts[i]] = approved;
            emit KYCUpdated(accounts[i], approved, msg.sender);
        }
    }

    function isKYC(address account) external view returns (bool) {
        return _kyc[account];
    }
}

