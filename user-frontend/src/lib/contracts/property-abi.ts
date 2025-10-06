// PropertyNFT Contract ABI - 用于铸造房产 NFT
export const PROPERTY_NFT_ABI = [
  {
    name: 'safeMint',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'metadataURI', type: 'string' },
      { name: 'legalDocsURI', type: 'string' },
      { name: 'appraisedValue', type: 'uint256' }
    ],
    outputs: [{ name: 'id', type: 'uint256' }]
  },
  {
    name: 'PropertyMinted',
    type: 'event',
    inputs: [
      { indexed: true, name: 'propertyId', type: 'uint256' },
      { indexed: true, name: 'to', type: 'address' },
      { indexed: false, name: 'uri', type: 'string' },
      { indexed: false, name: 'legalDocsURI', type: 'string' }
    ]
  },
  {
    name: 'hasRole',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: 'role', type: 'bytes32' },
      { name: 'account', type: 'address' }
    ],
    outputs: [{ name: '', type: 'bool' }]
  }
] as const;

// PropertyShares Contract ABI
export const PROPERTY_SHARES_ABI = [
  {
    "type": "function",
    "name": "mint",
    "inputs": [
      { "name": "to", "type": "address" },
      { "name": "id", "type": "uint256" },
      { "name": "amount", "type": "uint256" }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "burn",
    "inputs": [
      { "name": "from", "type": "address" },
      { "name": "id", "type": "uint256" },
      { "name": "amount", "type": "uint256" }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "totalSupply",
    "inputs": [{ "name": "id", "type": "uint256" }],
    "outputs": [{ "name": "", "type": "uint256" }],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "balanceOf",
    "inputs": [
      { "name": "account", "type": "address" },
      { "name": "id", "type": "uint256" }
    ],
    "outputs": [{ "name": "", "type": "uint256" }],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "depositRevenue",
    "inputs": [
      { "name": "id", "type": "uint256" },
      { "name": "amount", "type": "uint256" }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "pendingRevenue",
    "inputs": [
      { "name": "user", "type": "address" },
      { "name": "id", "type": "uint256" }
    ],
    "outputs": [{ "name": "", "type": "uint256" }],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "claim",
    "inputs": [{ "name": "id", "type": "uint256" }],
    "outputs": [{ "name": "amount", "type": "uint256" }],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "accRevenuePerShare",
    "inputs": [{ "name": "id", "type": "uint256" }],
    "outputs": [{ "name": "", "type": "uint256" }],
    "stateMutability": "view"
  },
  {
    "type": "event",
    "name": "RevenueDeposited",
    "inputs": [
      { "name": "propertyId", "type": "uint256", "indexed": true },
      { "name": "amount", "type": "uint256", "indexed": false },
      { "name": "accPerShare", "type": "uint256", "indexed": false }
    ]
  },
  {
    "type": "event",
    "name": "RevenueClaimed",
    "inputs": [
      { "name": "user", "type": "address", "indexed": true },
      { "name": "propertyId", "type": "uint256", "indexed": true },
      { "name": "amount", "type": "uint256", "indexed": false }
    ]
  }
] as const;

// OfferingManager Contract ABI
export const OFFERING_MANAGER_ABI = [
  {
    "type": "function",
    "name": "configureOffering",
    "inputs": [
      { "name": "propertyId", "type": "uint256" },
      { "name": "quoteToken", "type": "address" },
      { "name": "pricePerShare", "type": "uint256" },
      { "name": "start", "type": "uint256" },
      { "name": "end", "type": "uint256" },
      { "name": "minPerTx", "type": "uint256" },
      { "name": "maxPerWallet", "type": "uint256" },
      { "name": "beneficiary", "type": "address" },
      { "name": "active", "type": "bool" }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "buy",
    "inputs": [
      { "name": "propertyId", "type": "uint256" },
      { "name": "shareAmount", "type": "uint256" }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "offerings",
    "inputs": [{ "name": "propertyId", "type": "uint256" }],
    "outputs": [
      { "name": "quoteToken", "type": "address" },
      { "name": "pricePerShare", "type": "uint256" },
      { "name": "start", "type": "uint256" },
      { "name": "end", "type": "uint256" },
      { "name": "minPerTx", "type": "uint256" },
      { "name": "maxPerWallet", "type": "uint256" },
      { "name": "beneficiary", "type": "address" },
      { "name": "active", "type": "bool" }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "purchased",
    "inputs": [
      { "name": "propertyId", "type": "uint256" },
      { "name": "user", "type": "address" }
    ],
    "outputs": [{ "name": "", "type": "uint256" }],
    "stateMutability": "view"
  },
  {
    "type": "event",
    "name": "OfferingConfigured",
    "inputs": [
      { "name": "propertyId", "type": "uint256", "indexed": true },
      { "name": "quoteToken", "type": "address", "indexed": false },
      { "name": "pricePerShare", "type": "uint256", "indexed": false }
    ]
  },
  {
    "type": "event",
    "name": "Purchased",
    "inputs": [
      { "name": "propertyId", "type": "uint256", "indexed": true },
      { "name": "buyer", "type": "address", "indexed": true },
      { "name": "sharesAmount", "type": "uint256", "indexed": false },
      { "name": "paid", "type": "uint256", "indexed": false }
    ]
  }
] as const;

// ERC20 Token ABI (for approval and balance checks)
export const ERC20_ABI = [
  {
    "type": "function",
    "name": "approve",
    "inputs": [
      { "name": "spender", "type": "address" },
      { "name": "amount", "type": "uint256" }
    ],
    "outputs": [{ "name": "", "type": "bool" }],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "allowance",
    "inputs": [
      { "name": "owner", "type": "address" },
      { "name": "spender", "type": "address" }
    ],
    "outputs": [{ "name": "", "type": "uint256" }],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "balanceOf",
    "inputs": [{ "name": "account", "type": "address" }],
    "outputs": [{ "name": "", "type": "uint256" }],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "decimals",
    "inputs": [],
    "outputs": [{ "name": "", "type": "uint8" }],
    "stateMutability": "view"
  },
  {
    "type": "event",
    "name": "Approval",
    "inputs": [
      { "name": "owner", "type": "address", "indexed": true },
      { "name": "spender", "type": "address", "indexed": true },
      { "name": "value", "type": "uint256", "indexed": false }
    ]
  }
] as const;