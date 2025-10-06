import { ethers } from 'ethers';

// KYC Registry ABI - 只包含需要的函数
const KYC_REGISTRY_ABI = [
  "function setKYC(address account, bool approved) external",
  "function setKYCBatch(address[] calldata accounts, bool approved) external", 
  "function isKYC(address account) external view returns (bool)",
  "function hasRole(bytes32 role, address account) external view returns (bool)",
  "event KYCUpdated(address indexed account, bool approved, address indexed operator)"
];

// 合约地址
const CONTRACT_ADDRESSES = {
  KYC_REGISTRY: process.env.NEXT_PUBLIC_KYC_REGISTRY_ADDRESS!,
  PROPERTY_SHARES: process.env.NEXT_PUBLIC_PROPERTY_SHARES_ADDRESS!,
  OFFERING_MANAGER: process.env.NEXT_PUBLIC_OFFERING_MANAGER_ADDRESS!,
  BOOKING_CALENDAR: process.env.NEXT_PUBLIC_BOOKING_CALENDAR_ADDRESS!,
  OTC_EXCHANGE: process.env.NEXT_PUBLIC_OTC_EXCHANGE_ADDRESS!,
  REVENUE_TOKEN: process.env.NEXT_PUBLIC_REVENUE_TOKEN_ADDRESS!,
};

// U2U 网络配置
const U2U_NETWORK = {
  chainId: '0x9B4', // 2484 in hex
  chainName: 'U2U Nebulas Testnet',
  nativeCurrency: {
    name: 'U2U',
    symbol: 'U2U',
    decimals: 18,
  },
  rpcUrls: ['https://rpc-nebulas-testnet.u2u.xyz'],
  blockExplorerUrls: ['https://nebulas-testnet.u2uscan.xyz'],
};

// 获取 Provider 和 Signer
export const getProvider = () => {
  if (typeof window !== 'undefined' && window.ethereum) {
    return new ethers.BrowserProvider(window.ethereum);
  }
  throw new Error('No ethereum provider found');
};

export const getSigner = async () => {
  const provider = getProvider();
  return await provider.getSigner();
};

// 检查并切换到 U2U 网络
export const switchToU2UNetwork = async () => {
  if (typeof window === 'undefined' || !window.ethereum) {
    throw new Error('No ethereum provider found');
  }

  try {
    // 尝试切换到 U2U 网络
    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: U2U_NETWORK.chainId }],
    });
  } catch (switchError: any) {
    // 如果网络不存在，添加网络
    if (switchError.code === 4902) {
      try {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [U2U_NETWORK],
        });
      } catch (addError) {
        throw new Error('Failed to add U2U network');
      }
    } else {
      throw new Error('Failed to switch to U2U network');
    }
  }
};

// 检查当前网络是否为 U2U
export const checkNetwork = async () => {
  const provider = getProvider();
  const network = await provider.getNetwork();
  return network.chainId === BigInt(2484); // U2U Nebulas testnet chain ID
};

// KYC Registry 合约交互
export class KYCRegistryContract {
  private contract: ethers.BaseContract;
  private signer: ethers.Signer | null = null;

  constructor() {
    const provider = getProvider();
    this.contract = new ethers.Contract(
      CONTRACT_ADDRESSES.KYC_REGISTRY,
      KYC_REGISTRY_ABI,
      provider
    );
  }

  // 连接签名者
  async connect() {
    this.signer = await getSigner();
    this.contract = this.contract.connect(this.signer);
    return this;
  }

  // 检查地址是否通过 KYC
  async isKYC(address: string): Promise<boolean> {
    try {
      return await this.contract.isKYC(address);
    } catch (error) {
      console.error('Failed to check KYC status:', error);
      throw error;
    }
  }

  // 设置单个地址的 KYC 状态
  async setKYC(address: string, approved: boolean) {
    if (!this.signer) {
      await this.connect();
    }

    try {
      const tx = await this.contract.setKYC(address, approved);
      console.log('KYC transaction sent:', tx.hash);
      
      const receipt = await tx.wait();
      console.log('KYC transaction confirmed:', receipt.hash);
      
      return {
        success: true,
        txHash: receipt.hash,
        blockNumber: receipt.blockNumber,
      };
    } catch (error: any) {
      console.error('Failed to set KYC status:', error);
      throw new Error(`Failed to set KYC status: ${error.message}`);
    }
  }

  // 批量设置 KYC 状态
  async setKYCBatch(addresses: string[], approved: boolean) {
    if (!this.signer) {
      await this.connect();
    }

    try {
      const tx = await this.contract.setKYCBatch(addresses, approved);
      console.log('Batch KYC transaction sent:', tx.hash);
      
      const receipt = await tx.wait();
      console.log('Batch KYC transaction confirmed:', receipt.hash);
      
      return {
        success: true,
        txHash: receipt.hash,
        blockNumber: receipt.blockNumber,
        processedAddresses: addresses.length,
      };
    } catch (error: any) {
      console.error('Failed to set batch KYC status:', error);
      throw new Error(`Failed to set batch KYC status: ${error.message}`);
    }
  }

  // 检查管理员权限
  async hasAdminRole(address: string): Promise<boolean> {
    try {
      const KYC_ADMIN_ROLE = ethers.id("KYC_ADMIN_ROLE");
      return await this.contract.hasRole(KYC_ADMIN_ROLE, address);
    } catch (error) {
      console.error('Failed to check admin role:', error);
      return false;
    }
  }

  // 监听 KYC 更新事件
  onKYCUpdated(callback: (account: string, approved: boolean, operator: string) => void) {
    this.contract.on('KYCUpdated', (account, approved, operator, event) => {
      callback(account, approved, operator);
    });
  }

  // 停止监听事件
  removeAllListeners() {
    this.contract.removeAllListeners();
  }
}

// 钱包连接工具
export const connectWallet = async () => {
  if (typeof window === 'undefined' || !window.ethereum) {
    throw new Error('Please install MetaMask or another Web3 wallet');
  }

  try {
    // 请求连接钱包
    const accounts = await window.ethereum.request({
      method: 'eth_requestAccounts',
    });

    if (accounts.length === 0) {
      throw new Error('No accounts found');
    }

    // 检查并切换到 U2U 网络
    await switchToU2UNetwork();

    return {
      address: accounts[0],
      isConnected: true,
    };
  } catch (error: any) {
    console.error('Failed to connect wallet:', error);
    throw new Error(`Failed to connect wallet: ${error.message}`);
  }
};

// 获取当前连接的账户
export const getCurrentAccount = async () => {
  if (typeof window === 'undefined' || !window.ethereum) {
    return null;
  }

  try {
    const accounts = await window.ethereum.request({
      method: 'eth_accounts',
    });
    return accounts.length > 0 ? accounts[0] : null;
  } catch (error) {
    console.error('Failed to get current account:', error);
    return null;
  }
};

// 格式化地址显示
export const formatAddress = (address: string) => {
  if (!address) return '';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
};

// 格式化交易哈希
export const formatTxHash = (hash: string) => {
  if (!hash) return '';
  return `${hash.slice(0, 10)}...${hash.slice(-8)}`;
};

// 获取区块浏览器链接
export const getExplorerLink = (hash: string, type: 'tx' | 'address' = 'tx') => {
  const baseUrl = 'https://testnet.u2uscan.xyz';
  return `${baseUrl}/${type}/${hash}`;
};

export type UserPermissions = {
  isDefaultAdmin: boolean;
  isKycAdmin: boolean;
  isMinter: boolean;
  isPauser: boolean;
  isOperator: boolean;
  hasAnyRole: boolean;
};

// 并行查询链上角色权限
export const getUserPermissions = async (address: string): Promise<UserPermissions> => {
  const provider = getProvider();

  // 使用 KYC Registry 合约的 hasRole
  const contract = new ethers.Contract(
    CONTRACT_ADDRESSES.KYC_REGISTRY,
    KYC_REGISTRY_ABI,
    provider
  );

  const DEFAULT_ADMIN_ROLE = ethers.id('DEFAULT_ADMIN_ROLE');
  const KYC_ADMIN_ROLE = ethers.id('KYC_ADMIN_ROLE');
  const MINTER_ROLE = ethers.id('MINTER_ROLE');
  const PAUSER_ROLE = ethers.id('PAUSER_ROLE');
  const OPERATOR_ROLE = ethers.id('OPERATOR_ROLE');

  const [
    isDefaultAdmin,
    isKycAdmin,
    isMinter,
    isPauser,
    isOperator,
  ] = await Promise.all([
    contract.hasRole(DEFAULT_ADMIN_ROLE, address).catch(() => false),
    contract.hasRole(KYC_ADMIN_ROLE, address).catch(() => false),
    contract.hasRole(MINTER_ROLE, address).catch(() => false),
    contract.hasRole(PAUSER_ROLE, address).catch(() => false),
    contract.hasRole(OPERATOR_ROLE, address).catch(() => false),
  ]);

  return {
    isDefaultAdmin: Boolean(isDefaultAdmin),
    isKycAdmin: Boolean(isKycAdmin),
    isMinter: Boolean(isMinter),
    isPauser: Boolean(isPauser),
    isOperator: Boolean(isOperator),
    hasAnyRole: Boolean(isDefaultAdmin || isKycAdmin || isMinter || isPauser || isOperator),
  };
};

// 根据权限确定用户角色（优先级：SUPER_ADMIN > KYC_ADMIN > OPERATOR > MINTER > PAUSER）
export const determineUserRole = (permissions: UserPermissions): { role: string; name: string } => {
  if (permissions.isDefaultAdmin) return { role: 'SUPER_ADMIN', name: 'Super Admin' };
  if (permissions.isKycAdmin) return { role: 'KYC_ADMIN', name: 'KYC Admin' };
  if (permissions.isOperator) return { role: 'OPERATOR', name: 'Operator' };
  if (permissions.isMinter) return { role: 'MINTER', name: 'Minter' };
  if (permissions.isPauser) return { role: 'PAUSER', name: 'Pauser' };
  return { role: 'VIEWER', name: 'Viewer' };
};

export { CONTRACT_ADDRESSES };