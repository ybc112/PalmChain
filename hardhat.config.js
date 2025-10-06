require("dotenv").config();
require("@nomicfoundation/hardhat-toolbox");
require("hardhat-gas-reporter");

const pk = process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [];

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.28",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  networks: {
    hardhat: {
      // Local development network
    },
    u2uMainnet: {
      chainId: 39,
      url: process.env.U2U_MAINNET_RPC || "https://rpc-mainnet.u2u.xyz",
      accounts: pk,
    },
    u2uTestnet: {
      chainId: 2484,
      url: "https://rpc-nebulas-testnet.u2u.xyz",
      accounts: pk,
      timeout: 60000,
    },
    u2uDevnet: {
      chainId: 1001,
      url: process.env.U2U_DEVNET_RPC || "https://rpc-devnet.u2u.xyz",
      accounts: pk,
    },
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts"
  },
  gasReporter: {
    enabled: true,
    currency: "USD",
    gasPrice: 20, // gwei
    coinmarketcap: process.env.COINMARKETCAP_API_KEY, // optional for USD pricing
    outputFile: "gas-report.txt",
    noColors: false,
    excludeContracts: ["MockERC20"],
    src: "./contracts",
    showTimeSpent: true,
    showMethodSig: true
  }
};
