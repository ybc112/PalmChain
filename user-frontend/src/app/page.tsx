'use client';

import React, { useState, useEffect } from 'react';
import {
  Layout,
  Card,
  Row,
  Col,
  Input,
  Button,
  Tag,
  Progress,
  Space,
  Dropdown,
  Select,
  Empty,
  Spin,
  App,
} from 'antd';
import {
  SearchOutlined,
  HomeOutlined,
  WalletOutlined,
  UserOutlined,
  EnvironmentOutlined,
  RiseOutlined,
} from '@ant-design/icons';
import { supabase } from '@/lib/supabase';
import { useAccount, useConnect, useDisconnect } from 'wagmi';
import { injected } from 'wagmi/connectors';
import Link from 'next/link';

const { Header, Content, Footer } = Layout;
const { Search } = Input;
const { Option } = Select;

interface Property {
  id: number;
  name: string;
  description: string;
  location: string;
  totalShares: number;
  soldShares: number;
  pricePerShare: string;
  images: string[];
  status: string;
  expected_return_pct: number;
  property_token_id: number;
}

export default function HomePage() {
  const { message } = App.useApp(); // 使用App.useApp()获取message
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [sortBy, setSortBy] = useState<'price' | 'popularity' | 'return'>('popularity');
  const [mounted, setMounted] = useState(false); // ✅ 添加客户端挂载状态

  const { address, isConnected } = useAccount();
  const { connect } = useConnect();
  const { disconnect } = useDisconnect();

  // ✅ 等待客户端挂载完成
  useEffect(() => {
    setMounted(true);
  }, []);

  // Load active properties
  useEffect(() => {
    loadProperties();
  }, []);

  const loadProperties = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('properties')
        .select('*')
        .eq('status', 'active')
        .not('property_token_id', 'is', null)
        .order('id', { ascending: false });

      if (error) throw error;

      const list: Property[] = (data || []).map((r: any) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        location: r.location,
        totalShares: r.total_shares ?? 0,
        soldShares: r.sold_shares ?? 0,
        pricePerShare: String(r.price_per_share ?? '0'),
        images: r.images ?? [],
        status: r.status,
        expected_return_pct: r.expected_return_pct ?? 8,
        property_token_id: r.property_token_id,
      }));

      setProperties(list);
    } catch (error) {
      console.error('Failed to load properties:', error);
      message.error('Failed to load properties');
    } finally {
      setLoading(false);
    }
  };

  // Filter and sort
  const filteredProperties = properties
    .filter(p =>
      p.name.toLowerCase().includes(searchText.toLowerCase()) ||
      p.location.toLowerCase().includes(searchText.toLowerCase())
    )
    .sort((a, b) => {
      switch (sortBy) {
        case 'price':
          return parseFloat(a.pricePerShare) - parseFloat(b.pricePerShare);
        case 'return':
          return b.expected_return_pct - a.expected_return_pct;
        case 'popularity':
        default:
          return b.soldShares - a.soldShares;
      }
    });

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

  return (
    <Layout className="min-h-screen">
      {/* Header Navigation */}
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
              <Link href="/" className="text-gray-700 hover:text-emerald-600">Marketplace</Link>
              <Link href="/portfolio" className="text-gray-700 hover:text-emerald-600">My Portfolio</Link>
              <Link href="/bookings" className="text-gray-700 hover:text-emerald-600">Bookings</Link>
              <Link href="/otc" className="text-gray-700 hover:text-emerald-600">Trade</Link>
              <Link href="/kyc" className="text-gray-700 hover:text-emerald-600">KYC Verification</Link>
            </nav>
          </div>

          <Space>
            {/* ✅ 等待客户端挂载后再显示钱包状态，避免 hydration 错误 */}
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
                disabled={!mounted} // ✅ 挂载前禁用按钮
              >
                Connect Wallet
              </Button>
            )}
          </Space>
        </div>
      </Header>

      <Content style={{ marginTop: 64 }}>
        {/* Hero Banner */}
        <div className="bg-gradient-to-r from-emerald-500 to-teal-600 text-white py-20">
          <div className="max-w-7xl mx-auto px-4">
            <div className="text-center">
              <h1 className="text-5xl font-bold mb-4">Invest in Real Estate, Share the Returns</h1>
              <p className="text-xl mb-8 opacity-90">
                Making real estate investment transparent and accessible through blockchain technology
              </p>
              <div className="max-w-2xl mx-auto">
                <Search
                  placeholder="Search by property name or location..."
                  allowClear
                  enterButton="Search"
                  size="large"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  prefix={<SearchOutlined />}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Filter and Sort */}
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Featured Properties</h2>
              <p className="text-gray-600">Discover premium investment opportunities</p>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-gray-600">Sort by:</span>
              <Select
                value={sortBy}
                onChange={setSortBy}
                style={{ width: 150 }}
              >
                <Option value="popularity">Most Popular</Option>
                <Option value="price">Lowest Price</Option>
                <Option value="return">Highest Return</Option>
              </Select>
            </div>
          </div>

          {/* Property Cards */}
          {loading ? (
            <div className="text-center py-20">
              <Spin size="large" />
            </div>
          ) : filteredProperties.length === 0 ? (
            <Empty
              description="No properties available"
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
          ) : (
            <Row gutter={[24, 24]}>
              {filteredProperties.map((property) => {
                const progressPercent = Math.round((property.soldShares / property.totalShares) * 100);

                // ✅ 使用 base64 SVG 占位符，避免外部 URL 加载失败
                const placeholderImage = 'data:image/svg+xml;base64,' + btoa(`
                  <svg xmlns="http://www.w3.org/2000/svg" width="400" height="300">
                    <rect fill="#e5e7eb" width="400" height="300"/>
                    <text fill="#9ca3af" x="50%" y="50%" text-anchor="middle" dy=".3em" font-family="Arial, sans-serif" font-size="20">No Image Available</text>
                  </svg>
                `);

                const imageUrl = property.images[0]?.startsWith('ipfs://')
                  ? `https://gateway.pinata.cloud/ipfs/${property.images[0].replace('ipfs://', '')}`
                  : property.images[0] || placeholderImage;

                return (
                  <Col key={property.id} xs={24} sm={12} lg={8}>
                    <Card
                      hoverable
                      cover={
                        <div className="h-48 overflow-hidden">
                          <img
                            alt={property.name}
                            src={imageUrl}
                            className="w-full h-full object-cover hover:scale-110 transition-transform duration-300"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = placeholderImage;
                            }}
                          />
                        </div>
                      }
                      actions={[
                        <Link key="view" href={`/property/${property.id}`}>
                          <Button type="link">View Details</Button>
                        </Link>,
                        <Link key="buy" href={`/property/${property.id}?action=buy`}>
                          <Button type="primary">Invest Now</Button>
                        </Link>,
                      ]}
                    >
                      <div className="mb-3">
                        <h3 className="text-lg font-bold text-gray-900 mb-1">{property.name}</h3>
                        <div className="flex items-center text-gray-600 text-sm">
                          <EnvironmentOutlined className="mr-1" />
                          {property.location}
                        </div>
                      </div>

                      <div className="mb-3">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-2xl font-bold text-emerald-600">
                            ${property.pricePerShare}
                          </span>
                          <Tag color="green" icon={<RiseOutlined />}>
                            Est. {property.expected_return_pct}%
                          </Tag>
                        </div>
                        <div className="text-sm text-gray-600">per share</div>
                      </div>

                      <div className="mb-2">
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span className="text-gray-600">Shares Sold</span>
                          <span className="font-semibold text-gray-900">
                            {property.soldShares} / {property.totalShares}
                          </span>
                        </div>
                        <Progress
                          percent={progressPercent}
                          strokeColor="#22c55e"
                          showInfo={false}
                        />
                        <div className="text-xs text-gray-500 mt-1">
                          {progressPercent}% funded
                        </div>
                      </div>
                    </Card>
                  </Col>
                );
              })}
            </Row>
          )}
        </div>
      </Content>

      {/* Footer */}
      <Footer style={{ textAlign: 'center', marginTop: 64, background: '#f5f5f5' }}>
        <div className="max-w-7xl mx-auto">
          <div className="text-gray-600 mb-4">
            PalmChain - Blockchain-based Real Estate Investment Platform on U2U Network
          </div>
          <div className="text-gray-500 text-sm">
            © 2025 PalmChain. All rights reserved.
          </div>
        </div>
      </Footer>
    </Layout>
  );
}
