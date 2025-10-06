import { createConfig, http } from 'wagmi';
import { injected } from 'wagmi/connectors';
import { defineChain } from 'viem';

// U2U Network 主网配置
export const u2uMainnet = defineChain({
  id: 39,
  name: 'U2U Network',
  nativeCurrency: {
    decimals: 18,
    name: 'U2U',
    symbol: 'U2U',
  },
  rpcUrls: {
    default: {
      http: ['https://rpc-mainnet.u2u.xyz'],
    },
  },
  blockExplorers: {
    default: {
      name: 'U2U Explorer',
      url: 'https://u2uscan.xyz',
    },
  },
  contracts: {
    // 添加你的合约地址
    multicall3: {
      address: '0xca11bde05977b3631167028862be2a173976ca11',
      blockCreated: 1,
    },
  },
});

// U2U Network 测试网配置
export const u2uTestnet = defineChain({
  id: 2484,
  name: 'U2U Nebulas Testnet',
  nativeCurrency: {
    decimals: 18,
    name: 'U2U',
    symbol: 'U2U',
  },
  rpcUrls: {
    default: {
      http: ['https://rpc-nebulas-testnet.u2u.xyz'],
    },
  },
  blockExplorers: {
    default: {
      name: 'U2U Testnet Explorer',
      url: 'https://testnet.u2uscan.xyz',
    },
  },
  testnet: true,
});

// Wagmi 配置
export const wagmiConfig = createConfig({
  chains: [u2uMainnet, u2uTestnet],
  connectors: [injected()],
  transports: {
    [u2uMainnet.id]: http(u2uMainnet.rpcUrls.default.http[0]),
    [u2uTestnet.id]: http(u2uTestnet.rpcUrls.default.http[0]),
  },
});

// 网络切换助手
export const switchToU2UNetwork = async () => {
  if (typeof window !== 'undefined' && window.ethereum) {
    try {
      // 尝试切换到 U2U 主网
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: `0x${u2uMainnet.id.toString(16)}` }],
      });
    } catch (switchError: any) {
      // 如果网络不存在，添加网络
      if (switchError.code === 4902) {
        try {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [
              {
                chainId: `0x${u2uMainnet.id.toString(16)}`,
                chainName: u2uMainnet.name,
                nativeCurrency: u2uMainnet.nativeCurrency,
                rpcUrls: u2uMainnet.rpcUrls.default.http,
                blockExplorerUrls: [u2uMainnet.blockExplorers.default.url],
              },
            ],
          });
        } catch (addError) {
          console.error('添加 U2U 网络失败:', addError);
          throw addError;
        }
      } else {
        console.error('切换到 U2U 网络失败:', switchError);
        throw switchError;
      }
    }
  }
};

// 检查是否在 U2U 网络
export const isU2UNetwork = (chainId?: number) => {
  return chainId === u2uMainnet.id || chainId === u2uTestnet.id;
};