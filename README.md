# PalmChain Timeshare Real Estate (Hardhat contracts)

This repository contains Solidity smart contracts for a Vietnam real‑estate timeshare tokenization platform (MVP):

- PropertyNFT: 1 ERC721 per property for on‑chain provenance and legal docs linkage
- PropertyShares: ERC1155 fractional shares per propertyId with built‑in revenue distribution (pull‑claim)
- KYCRegistry: on‑chain KYC/AML approvals used across modules
- OfferingManager: primary sale in USDT/U2U (any ERC20), mints shares, enforces min/max, KYC and time window
- BookingCalendar: daily slot booking with investor priority window; public bookings pay a flat per‑day price
- OTCExchange: simple secondary market (asks) with escrowed shares and fee in quote token

## Solidity versions
- Pragma: ^0.8.23
- Uses OpenZeppelin Contracts

## Install & Initialize (requires Node.js)

If you want me to initialize the Hardhat project and install deps automatically, please confirm. Otherwise, run:

```bash
npm init -y
npm install --save-dev hardhat @nomicfoundation/hardhat-toolbox
npm install @openzeppelin/contracts
npx hardhat # choose "Create a TypeScript project" or JS
```

Update your hardhat.config to include the contracts path if needed and Solidity ^0.8.23.

## Suggested deployment order

1) Deploy KYCRegistry
2) Deploy PropertyNFT
3) Deploy PropertyShares with:
   - baseURI (e.g., https://ipfs.io/ipfs/<cid>/)
   - admin address
   - revenueToken (e.g., USDT ERC20 address on your chain)
4) Deploy OfferingManager(admin, shares, kyc)
5) Deploy BookingCalendar(admin, shares, kyc)
6) Deploy OTCExchange(admin, shares, feeReceiver, feeBps)

Then grant roles:
- PropertyShares: grant MINTER_ROLE to OfferingManager
- PropertyNFT: grant MINTER_ROLE to your admin/operator that mints properties
- OfferingManager/BookingCalendar/OTCExchange: OPERATOR_ROLE to your ops account(s)

## Basic usage

- Mint a property NFT with PropertyNFT.safeMint(to, metadataURI, legalDocsURI, appraisedValue)
- Configure primary sale in OfferingManager.configureOffering(propertyId, quoteToken, pricePerShare, start, end, minPerTx, maxPerWallet, beneficiary, active)
- Investors buy shares via OfferingManager.buy(propertyId, amount)
- Operator deposits rental revenue to PropertyShares.depositRevenue(propertyId, amount)
- Investors call PropertyShares.claim(propertyId) to withdraw their share of revenue
- Investors book time via BookingCalendar.bookInvestor(propertyId, dayStart, dayEnd)
- Public users book via BookingCalendar.bookPublic (after investorOnlyUntil), paying per‑day price
- Secondary market: create ask in OTCExchange.createAsk, buyers fill via OTCExchange.fillAsk

## Notes & assumptions (MVP)

- Revenue distribution uses a cumulative per‑share model; pending rewards are safely tracked and claimable across transfers
- One global revenue token (e.g., USDT) is supported for PropertyShares; this can be extended per property
- Booking uses whole days as unit with a simple availability map; seasonality/dynamic pricing can be layered on later
- KYC is a binary flag per address. For region‑specific compliance, extend the registry to store jurisdiction metadata
- This code is designed to be modular and auditable. For production, add comprehensive tests and audits

## Testing

After initializing Hardhat, add tests in `test/` and run:

```bash
npx hardhat test
```

---

If you’d like, I can:
- Initialize Hardhat here and install dependencies
- Add deployment scripts
- Write unit tests for the main flows (offering, revenue, booking, OTC)



## U2U networks & deployment

U2U official RPCs (from docs):
- Mainnet (Solaris): chainId 39, RPC https://rpc-mainnet.u2u.xyz
- Testnet (Nebulas): chainId 2484, RPC https://rpc-nebulas-testnet.u2u.xyz
- Devnet: chainId 1001, RPC https://rpc-devnet.u2u.xyz

Hardhat is preconfigured with these networks. To deploy:

1) Create an .env file

```bash
cp .env.sample .env
# edit .env and set PRIVATE_KEY and (optionally) U2U_*_RPC, FEE_RECEIVER, FEE_BPS
```

2) Deploy to U2U Testnet (recommended first):

```bash
npx hardhat run scripts/deploy-u2u.js --network u2uTestnet
```

3) (Optional) Deploy to Devnet/Mainnet:

```bash
npx hardhat run scripts/deploy-u2u.js --network u2uDevnet
npx hardhat run scripts/deploy-u2u.js --network u2uMainnet
```

The script deploys KYCRegistry, a mock USDC (for demo revenue), PropertyShares, OfferingManager, BookingCalendar, and OTCExchange. It also grants MINTER_ROLE on PropertyShares to OfferingManager and prints addresses plus next-step commands for configuring an offering and booking.

