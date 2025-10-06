const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying PropertyNFT with account:", deployer.address);

  // Deploy PropertyNFT if not already deployed
  const PropertyNFT = await ethers.getContractFactory("PropertyNFT");
  const propertyNFT = await PropertyNFT.deploy(deployer.address);
  await propertyNFT.waitForDeployment();
  
  const propertyNFTAddress = await propertyNFT.getAddress();
  console.log("PropertyNFT deployed to:", propertyNFTAddress);

  // Grant MINTER_ROLE to deployer (if needed for testing)
  const MINTER_ROLE = ethers.id("MINTER_ROLE");
  const hasRole = await propertyNFT.hasRole(MINTER_ROLE, deployer.address);
  if (!hasRole) {
    const tx = await propertyNFT.grantRole(MINTER_ROLE, deployer.address);
    await tx.wait();
    console.log("Granted MINTER_ROLE to deployer");
  }

  return propertyNFTAddress;
}

// Execute if run directly
if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

module.exports = { deployPropertyNFT: main };