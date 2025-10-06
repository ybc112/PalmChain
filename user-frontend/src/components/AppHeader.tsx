'use client';

import React, { useState, useEffect } from 'react';
import { Layout, Button, Space, Dropdown } from 'antd';
import {
  HomeOutlined,
  WalletOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useAccount, useConnect, useDisconnect } from 'wagmi';
import { injected } from 'wagmi/connectors';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const { Header } = Layout;

export default function AppHeader() {
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();

  const { address, isConnected } = useAccount();
  const { connect } = useConnect();
  const { disconnect } = useDisconnect();

  useEffect(() => {
    setMounted(true);
  }, []);

  const userMenuItems = [
    {
      key: 'portfolio',
      icon: <HomeOutlined />,
      label: <Link href="/portfolio">My Portfolio</Link>,
    },
    {
      key: 'bookings',
      icon: <UserOutlined />,
      label: <Link href="/bookings">My Bookings</Link>,
    },
    {
      key: 'kyc',
      icon: <UserOutlined />,
      label: <Link href="/kyc/status">KYC Status</Link>,
    },
    {
      type: 'divider' as const,
    },
    {
      key: 'disconnect',
      icon: <WalletOutlined />,
      label: 'Disconnect Wallet',
      onClick: () => disconnect(),
    },
  ];

  const isActive = (path: string) => {
    if (path === '/') {
      return pathname === '/';
    }
    return pathname?.startsWith(path);
  };

  return (
    <Header className="bg-white shadow-sm fixed w-full z-10" style={{ padding: '0 24px', height: 64 }}>
      <div className="max-w-7xl mx-auto flex items-center justify-between h-full">
        <div className="flex items-center space-x-8">
          <Link href="/" className="flex items-center space-x-2">
            <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg flex items-center justify-center">
              <HomeOutlined className="text-white text-xl" />
            </div>
            <div>
              <div className="font-bold text-xl text-gray-900">PalmChain</div>
              <div className="text-xs text-gray-500">Real Estate Investment</div>
            </div>
          </Link>
          <nav className="hidden md:flex items-center space-x-6">
            <Link 
              href="/" 
              className={`${isActive('/') && !pathname?.includes('/property') && !pathname?.includes('/portfolio') && !pathname?.includes('/bookings') && !pathname?.includes('/otc') && !pathname?.includes('/kyc') ? 'text-emerald-600 font-semibold' : 'text-gray-700'} hover:text-emerald-600 transition-colors`}
            >
              Marketplace
            </Link>
            <Link 
              href="/portfolio" 
              className={`${isActive('/portfolio') ? 'text-emerald-600 font-semibold' : 'text-gray-700'} hover:text-emerald-600 transition-colors`}
            >
              My Portfolio
            </Link>
            <Link 
              href="/bookings" 
              className={`${isActive('/bookings') ? 'text-emerald-600 font-semibold' : 'text-gray-700'} hover:text-emerald-600 transition-colors`}
            >
              Bookings
            </Link>
            <Link 
              href="/otc" 
              className={`${isActive('/otc') ? 'text-emerald-600 font-semibold' : 'text-gray-700'} hover:text-emerald-600 transition-colors`}
            >
              Trade
            </Link>
            <Link 
              href="/kyc" 
              className={`${isActive('/kyc') ? 'text-emerald-600 font-semibold' : 'text-gray-700'} hover:text-emerald-600 transition-colors`}
            >
              KYC Verification
            </Link>
          </nav>
        </div>

        <Space>
          {mounted && isConnected && address ? (
            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
              <Button type="default" icon={<WalletOutlined />}>
                {address.slice(0, 6)}...{address.slice(-4)}
              </Button>
            </Dropdown>
          ) : (
            <Button
              type="primary"
              icon={<WalletOutlined />}
              onClick={() => connect({ connector: injected() })}
              disabled={!mounted}
            >
              Connect Wallet
            </Button>
          )}
        </Space>
      </div>
    </Header>
  );
}

