// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC721URIStorage} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";

/// @title Property NFT (1 per property)
/// @notice Represents the underlying real-world property on-chain.
contract PropertyNFT is ERC721URIStorage, AccessControl, Pausable {
    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");
    bytes32 public constant PAUSER_ROLE = keccak256("PAUSER_ROLE");

    uint256 private _nextId = 1;

    struct PropertyData {
        string legalDocsURI; // IPFS/URL to legal documents
        uint256 appraisedValue; // off-chain appraisal number (USD scaled 1e2 or 1e6 off-chain)
    }

    mapping(uint256 => PropertyData) public properties; // tokenId => data

    event PropertyMinted(uint256 indexed propertyId, address indexed to, string uri, string legalDocsURI);

    constructor(address admin) ERC721("PalmChain Property", "PALM-PROP") {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(MINTER_ROLE, admin);
        _grantRole(PAUSER_ROLE, admin);
    }

    function pause() external onlyRole(PAUSER_ROLE) { _pause(); }
    function unpause() external onlyRole(PAUSER_ROLE) { _unpause(); }

    function safeMint(
        address to,
        string calldata metadataURI,
        string calldata legalDocsURI,
        uint256 appraisedValue
    ) external onlyRole(MINTER_ROLE) returns (uint256 id) {
        id = _nextId++;
        // Effects before interactions to minimize reentrancy surface
        properties[id] = PropertyData({legalDocsURI: legalDocsURI, appraisedValue: appraisedValue});
        _safeMint(to, id);
        _setTokenURI(id, metadataURI);
        emit PropertyMinted(id, to, metadataURI, legalDocsURI);
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(AccessControl, ERC721URIStorage)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }

    // OZ v5 hook for ERC721
    function _update(address to, uint256 tokenId, address auth)
        internal
        override
        whenNotPaused
        returns (address)
    {
        return super._update(to, tokenId, auth);
    }
}

