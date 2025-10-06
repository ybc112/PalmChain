'use client';

import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WagmiProvider } from 'wagmi';
import { ConfigProvider, App } from 'antd';
import enUS from 'antd/locale/en_US';
import { wagmiConfig } from '@/lib/wagmi-config';

// 创建 QueryClient 实例
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000, // 1 分钟
      retry: 1,
    },
  },
});

// Ant Design 主题配置（用户前端使用更现代的绿色主题）
const antdTheme = {
  token: {
    colorPrimary: '#22c55e', // 绿色主题
    borderRadius: 8,
    wireframe: false,
  },
  components: {
    Button: {
      borderRadius: 8,
      controlHeight: 40,
    },
    Card: {
      borderRadius: 12,
    },
    Input: {
      borderRadius: 8,
      controlHeight: 40,
    },
  },
};

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <ConfigProvider
          locale={enUS}
          theme={antdTheme}
        >
          <App>
            {children}
          </App>
        </ConfigProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
