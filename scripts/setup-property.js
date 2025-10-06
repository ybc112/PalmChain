const { ethers } = require("hardhat");
const { supabaseAdmin } = require("../web/lib/supabase-server");

// Contract addresses from deployment
const CONTRACTS = {
  PropertyNFT: process.env.PROPERTY_NFT_ADDRESS || "", // To be set after deployment
  PropertyShares: process.env.PROPERTY_SHARES_ADDRESS || "0xD7e886ADbB40174c1E379238d4e39A345f07019B",
  OfferingManager: process.env.OFFERING_MANAGER_ADDRESS || "0x07C1E2588295b73bD0b98F2806AbF13E748b6cC3",
  RevenueToken: process.env.REVENUE_TOKEN_ADDRESS || "0xeD954C4bC309f41C838E875FAc10bd567F01e3b9", // Mock USDC
};

// ABI for PropertyNFT safeMint function
const PROPERTY_NFT_ABI = [
  {
    "inputs": [
      {"internalType": "address", "name": "to", "type": "address"},
      {"internalType": "string", "name": "metadataURI", "type": "string"},
      {"internalType": "string", "name": "legalDocsURI", "type": "string"},
      {"internalType": "uint256", "name": "appraisedValue", "type": "uint256"}
    ],
    "name": "safeMint",
    "outputs": [{"internalType": "uint256", "name": "id", "type": "uint256"}],
    "stateMutability": "nonpayable",
    "type": "function"
  }
];

// ABI for OfferingManager configureOffering
const OFFERING_MANAGER_ABI = [
  {
    "inputs": [
      {"internalType": "uint256", "name": "propertyId", "type": "uint256"},
      {"internalType": "contract IERC20", "name": "quoteToken", "type": "address"},
      {"internalType": "uint256", "name": "pricePerShare", "type": "uint256"},
      {"internalType": "uint256", "name": "start", "type": "uint256"},
      {"internalType": "uint256", "name": "end", "type": "uint256"},
      {"internalType": "uint256", "name": "minPerTx", "type": "uint256"},
      {"internalType": "uint256", "name": "maxPerWallet", "type": "uint256"},
      {"internalType": "address", "name": "beneficiary", "type": "address"},
      {"internalType": "bool", "name": "active", "type": "bool"}
    ],
    "name": "configureOffering",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  }
];

async function setupProperty(propertyData) {
  console.log("\n🏠 Setting up property:", propertyData.name);
  
  const [deployer] = await ethers.getSigners();
  console.log("Using account:", deployer.address);

  // 1. Deploy PropertyNFT if not set
  let propertyNFTAddress = CONTRACTS.PropertyNFT;
  if (!propertyNFTAddress) {
    console.log("PropertyNFT not found, deploying...");
    const { deployPropertyNFT } = require("./deploy-property-nft");
    propertyNFTAddress = await deployPropertyNFT();
    CONTRACTS.PropertyNFT = propertyNFTAddress;
  }

  // 2. Connect to contracts
  const propertyNFT = new ethers.Contract(propertyNFTAddress, PROPERTY_NFT_ABI, deployer);
  const offeringManager = new ethers.Contract(CONTRACTS.OfferingManager, OFFERING_MANAGER_ABI, deployer);

  // 3. Mint PropertyNFT
  console.log("\n📝 Minting PropertyNFT...");
  const metadataURI = `ipfs://QmPalmChain/${propertyData.name.replace(/\s+/g, '_')}/metadata.json`;
  const legalDocsURI = `ipfs://QmPalmChain/${propertyData.name.replace(/\s+/g, '_')}/legal.pdf`;
  const appraisedValue = propertyData.appraisedValue || propertyData.totalShares * propertyData.pricePerShare;

  const mintTx = await propertyNFT.safeMint(
    deployer.address,
    metadataURI,
    legalDocsURI,
    appraisedValue
  );
  const receipt = await mintTx.wait();
  
  // Extract propertyId from events
  const event = receipt.logs.find(log => {
    try {
      const parsed = propertyNFT.interface.parseLog(log);
      return parsed && parsed.name === 'PropertyMinted';
    } catch {
      return false;
    }
  });
  
  const propertyId = event ? event.args[0] : receipt.logs.length; // Fallback to log count
  console.log("✅ PropertyNFT minted with ID:", propertyId);

  // 4. Configure Offering
  console.log("\n💰 Configuring offering...");
  const startTime = Math.floor(Date.now() / 1000); // Start now
  const endTime = startTime + (30 * 24 * 60 * 60); // 30 days
  const minPerTx = propertyData.minPerTx || 1;
  const maxPerWallet = propertyData.maxPerWallet || 100;

  const configureTx = await offeringManager.configureOffering(
    propertyId,
    CONTRACTS.RevenueToken, // USDC
    propertyData.pricePerShare,
    startTime,
    endTime,
    minPerTx,
    maxPerWallet,
    deployer.address, // beneficiary
    true // active
  );
  await configureTx.wait();
  console.log("✅ Offering configured");

  // 5. Update Supabase database
  if (supabaseAdmin && propertyData.databaseId) {
    console.log("\n🔄 Updating database...");
    try {
      const { error } = await supabaseAdmin
        .from('properties')
        .update({
          contract_address: propertyNFTAddress,
          metadata_uri: metadataURI,
          legal_docs_uri: legalDocsURI,
          appraised_value: appraisedValue,
          updated_at: new Date().toISOString()
        })
        .eq('id', propertyData.databaseId);

      if (error) {
        console.error("❌ Database update failed:", error);
      } else {
        console.log("✅ Database updated");
      }

      // Update sync_status
      await supabaseAdmin
        .from('sync_status')
        .upsert({
          contract_name: 'PropertyNFT',
          contract_address: propertyNFTAddress,
          last_synced_block: receipt.blockNumber,
          last_synced_at: new Date().toISOString()
        });
    } catch (error) {
      console.error("❌ Database operation failed:", error);
    }
  }

  console.log("\n✨ Property setup complete!");
  console.log("- Property ID:", propertyId);
  console.log("- NFT Contract:", propertyNFTAddress);
  console.log("- Metadata URI:", metadataURI);
  console.log("- Offering: Active");

  return {
    propertyId,
    nftAddress: propertyNFTAddress,
    metadataURI,
    legalDocsURI,
    transactionHash: receipt.transactionHash
  };
}

// Example usage
async function main() {
  // Example property data
  const exampleProperty = {
    databaseId: 1, // Supabase property ID
    name: "Gangnam Premium Residence",
    totalShares: 1000,
    pricePerShare: 100, // 100 USDC per share
    appraisedValue: 100000, // $100,000
    minPerTx: 10,
    maxPerWallet: 100
  };

  await setupProperty(exampleProperty);
}

// Export for use in other scripts
module.exports = { setupProperty, CONTRACTS };

// Execute if run directly
if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}