#!/bin/bash

# Configuration script for PalmChain deployed contracts

echo "🔧 Configuring PalmChain with deployed contracts..."

# Create or update .env file in root directory
cat > .env << EOF
# U2U Testnet Contracts (Already Deployed)
PROPERTY_NFT_ADDRESS=
KYC_REGISTRY_ADDRESS=0xfA5b73Df970393bc5952FC4e14b7D04384D0a22f
REVENUE_TOKEN_ADDRESS=0xeD954C4bC309f41C838E875FAc10bd567F01e3b9
PROPERTY_SHARES_ADDRESS=0xD7e886ADbB40174c1E379238d4e39A345f07019B
OFFERING_MANAGER_ADDRESS=0x07C1E2588295b73bD0b98F2806AbF13E748b6cC3
BOOKING_CALENDAR_ADDRESS=0xE5Eb108E850304c458F9B548aD5195738C4e77bd
OTC_EXCHANGE_ADDRESS=0x04A903665f595Cbff23100EFb7baB3A1059d92C2

# Add your private key for deployment
PRIVATE_KEY=

# Optional: Custom RPC endpoints
U2U_TESTNET_RPC=https://rpc-nebulas-testnet.u2u.xyz
U2U_MAINNET_RPC=https://rpc-mainnet.u2u.xyz

# Fee configuration
FEE_RECEIVER=0x5ce38CfB6698c437d76436DF6d5f30355FDE6a8c
FEE_BPS=50
EOF

# Check if .env.local exists in web directory
if [ ! -f "web/.env.local" ]; then
    echo "❌ web/.env.local not found. Please ensure Supabase is configured."
    exit 1
fi

# Add PropertyNFT address to web/.env.local when available
echo "
# Smart Contract Addresses (U2U Testnet)
NEXT_PUBLIC_PROPERTY_NFT_ADDRESS=" >> web/.env.local

echo "✅ Contract addresses configured in .env"
echo ""
echo "📋 Next steps:"
echo "1. Deploy PropertyNFT contract:"
echo "   npx hardhat run scripts/deploy-property-nft.js --network u2uTestnet"
echo ""
echo "2. Update PROPERTY_NFT_ADDRESS in .env with the deployed address"
echo ""
echo "3. Update NEXT_PUBLIC_PROPERTY_NFT_ADDRESS in web/.env.local"
echo ""
echo "4. Add your PRIVATE_KEY to .env for deployments"
echo ""
echo "✨ Already deployed contracts:"
echo "- KYCRegistry: 0xfA5b73Df970393bc5952FC4e14b7D04384D0a22f"
echo "- RevenueToken: 0xeD954C4bC309f41C838E875FAc10bd567F01e3b9"
echo "- PropertyShares: 0xD7e886ADbB40174c1E379238d4e39A345f07019B"
echo "- OfferingManager: 0x07C1E2588295b73bD0b98F2806AbF13E748b6cC3"
echo "- BookingCalendar: 0xE5Eb108E850304c458F9B548aD5195738C4e77bd"
echo "- OTCExchange: 0x04A903665f595Cbff23100EFb7baB3A1059d92C2"