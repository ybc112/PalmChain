'use client';

import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Statistic, Table, Button, Tag, Progress, App, Spin, Empty, Tabs, Typography, Space, Tooltip } from 'antd';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt, usePublicClient } from 'wagmi';
import { useRouter } from 'next/navigation';
import {
  HomeOutlined,
  DollarOutlined,
  TrophyOutlined,
  RiseOutlined,
  WalletOutlined,
  LinkOutlined,
  ReloadOutlined,
  GiftOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { supabase } from '@/lib/supabase';
import AppHeader from '@/components/AppHeader';
import { Layout } from 'antd';
import { ethers } from 'ethers';
import { PROPERTY_SHARES_ABI } from '@/lib/contracts/property-abi';
import { formatUnits } from 'viem';

const PROPERTY_SHARES_ADDRESS = process.env.NEXT_PUBLIC_PROPERTY_SHARES_ADDRESS as `0x${string}`;

const { Content } = Layout;
const { Title, Text } = Typography;

interface PropertyPosition {
  property_id: number;
  property_name: string;
  property_location: string;
  property_image: string;
  shares_owned: number;
  total_shares: number;
  ownership_percentage: number;
  investment_amount: number;
  current_value: number;
  price_per_share: number;
  pending_revenue: number; // 从链上读取的待领取收益
  on_chain_balance: number; // 从链上读取的真实余额
}

interface RevenueRecord {
  id: string;
  property_id: number;
  property_name: string;
  cycle_name: string;
  amount: number;
  claimed: boolean;
  claim_date?: string;
  created_at: string;
}

const PortfolioPage: React.FC = () => {
  const { message } = App.useApp();
  const { address, isConnected } = useAccount();
  const router = useRouter();
  const publicClient = usePublicClient();
  const [loading, setLoading] = useState(false);
  const [positions, setPositions] = useState<PropertyPosition[]>([]);
  const [revenues, setRevenues] = useState<RevenueRecord[]>([]);
  const [stats, setStats] = useState({
    totalInvested: 0,
    currentValue: 0,
    totalRevenue: 0,
    unclaimedRevenue: 0,
    propertiesOwned: 0,
  });
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // 工具：规范化图片 URL（支持数组、JSON 字符串、ipfs://）
  const normalizeImage = (img: any): string | null => {
    try {
      if (!img) return null;
      let s: any = img;
      if (Array.isArray(s)) s = s[0];
      if (typeof s === 'string') {
        let v = s.trim();
        if (v.startsWith('[')) {
          try { const arr = JSON.parse(v); if (Array.isArray(arr) && arr.length) v = arr[0]; } catch {}
        }
        if (v.startsWith('ipfs://')) v = v.replace('ipfs://', 'https://ipfs.io/ipfs/');
        if (/^https?:\/\//.test(v)) return v;
      }
      return null;
    } catch { return null; }
  };

  // 加载投资组合数据
  const loadPortfolio = async () => {
    if (!address || !PROPERTY_SHARES_ADDRESS) return;

    try {
      setLoading(true);

      // 1. 查询用户的持仓（修复字段名：balance 而不是 shares_owned）
      const { data: positionsData, error: positionsError } = await supabase
        .from('property_shares_positions')
        .select(`
          property_id,
          balance,
          properties:property_id (
            id,
            name,
            location,
            images,
            property_token_id,
            total_shares,
            price_per_share
          )
        `)
        .eq('investor_address', address.toLowerCase())
        .gt('balance', 0);

      if (positionsError) {
        console.error('❌ Positions query error:', positionsError);
        throw positionsError;
      }

      // 2. 查询用户的购买记录以计算投资金额
      const { data: purchasesData, error: purchasesError } = await supabase
        .from('offering_purchases')
        .select('property_id, shares_amount, cost_amount')
        .eq('buyer_address', address.toLowerCase());

      if (purchasesError) {
        console.error('❌ Purchases query error:', purchasesError);
        throw purchasesError;
      }

      // 计算每个房产的投资金额
      const investmentByProperty: Record<number, number> = {};
      purchasesData?.forEach((p: any) => {
        if (!investmentByProperty[p.property_id]) {
          investmentByProperty[p.property_id] = 0;
        }
        investmentByProperty[p.property_id] += parseFloat(p.cost_amount || '0');
      });

      // 3. 格式化持仓数据并从链上读取真实余额和待领取收益
      const formattedPositions: PropertyPosition[] = [];

      for (const p of positionsData || []) {
        const propRaw: any = (p as any).properties;
        const property = Array.isArray(propRaw) ? propRaw[0] : propRaw;
        const dbBalance = Number(p.balance || 0);
        const totalShares = Number(property?.total_shares || 1);
        const pricePerShare = parseFloat(property?.price_per_share || '0');
        const investmentAmount = investmentByProperty[p.property_id] || 0;

        // 使用 token_id 读取链上数据
        const tokenId = Number(property?.property_token_id ?? p.property_id);

        // 从链上读取真实余额
        let onChainBalance = dbBalance;
        let pendingRevenue = 0;

        try {
          if (publicClient) {
            // 读取链上余额
            const balanceResult = await publicClient.readContract({
              address: PROPERTY_SHARES_ADDRESS,
              abi: PROPERTY_SHARES_ABI,
              functionName: 'balanceOf',
              args: [address, BigInt(tokenId)],
            }) as bigint;
            onChainBalance = Number(balanceResult);

            // 读取待领取收益
            const pendingResult = await publicClient.readContract({
              address: PROPERTY_SHARES_ADDRESS,
              abi: PROPERTY_SHARES_ABI,
              functionName: 'pendingRevenue',
              args: [address, BigInt(tokenId)],
            }) as bigint;

            // 假设收益代币是 6 位小数（USDT/USDC）
            pendingRevenue = Number(formatUnits(pendingResult, 6));
          }
        } catch (error) {
          console.warn(`⚠️ Failed to read on-chain data for token ${tokenId} (db property ${p.property_id}):`, error);
        }

        const currentValue = onChainBalance * pricePerShare;
        const ownershipPercentage = (onChainBalance / totalShares) * 100;

        const imageUrl = normalizeImage(property?.images);

        formattedPositions.push({
          property_id: p.property_id,
          property_name: property?.name || 'Unknown',
          property_location: property?.location || 'Unknown',
          property_image: imageUrl || '',
          shares_owned: onChainBalance,
          total_shares: totalShares,
          ownership_percentage: ownershipPercentage,
          investment_amount: investmentAmount,
          current_value: currentValue,
          price_per_share: pricePerShare,
          pending_revenue: pendingRevenue,
          on_chain_balance: onChainBalance,
        });
      }

      setPositions(formattedPositions);

      // 4. 计算统计数据（使用链上的待领取收益）
      const totalInvested = formattedPositions.reduce((sum, p) => sum + p.investment_amount, 0);
      const currentValue = formattedPositions.reduce((sum, p) => sum + p.current_value, 0);
      const unclaimedRevenue = formattedPositions.reduce((sum, p) => sum + p.pending_revenue, 0);

      setStats({
        totalInvested,
        currentValue,
        totalRevenue: 0, // TODO: 从链上查询已领取的总收益
        unclaimedRevenue,
        propertiesOwned: formattedPositions.length,
      });

      console.log('✅ Portfolio loaded:', {
        positions: formattedPositions.length,
        totalInvested,
        currentValue,
        unclaimedRevenue,
      });

    } catch (error) {
      console.error('❌ Failed to load portfolio:', error);
      message.error('Failed to load portfolio data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isConnected && address && publicClient) {
      loadPortfolio();
    }
  }, [isConnected, address, publicClient]);

  // 领取收益
  const { writeContractAsync } = useWriteContract();
  const [claimingPropertyId, setClaimingPropertyId] = useState<number | null>(null);

  const handleClaimRevenue = async (propertyId: number) => {
    if (!address || !PROPERTY_SHARES_ADDRESS) {
      message.error('Please connect your wallet');
      return;
    }

    try {
      setClaimingPropertyId(propertyId);
      message.loading({ content: 'Claiming revenue...', key: 'claim' });

      // 调用合约的 claim 函数
      const hash = await writeContractAsync({
        address: PROPERTY_SHARES_ADDRESS,
        abi: PROPERTY_SHARES_ABI,
        functionName: 'claim',
        args: [BigInt(propertyId)],
      });

      console.log('✅ Claim transaction hash:', hash);
      message.loading({ content: 'Waiting for confirmation...', key: 'claim' });

      // 等待交易确认
      if (publicClient) {
        const receipt = await publicClient.waitForTransactionReceipt({ hash });
        console.log('✅ Claim confirmed:', receipt);

        message.success({ content: 'Revenue claimed successfully!', key: 'claim' });

        // 重新加载数据
        await loadPortfolio();
      }
    } catch (error: any) {
      console.error('❌ Failed to claim revenue:', error);
      message.error({
        content: `Failed to claim revenue: ${error.message || 'Unknown error'}`,
        key: 'claim'
      });
    } finally {
      setClaimingPropertyId(null);
    }
  };

  // 持仓表格列
  const positionColumns: ColumnsType<PropertyPosition> = [
    {
      title: 'Property',
      key: 'property',
      render: (_, record) => (
        <div className="flex items-center space-x-3">
          {record.property_image && (
            <img
              src={record.property_image}
              alt={record.property_name}
              className="w-12 h-12 rounded object-cover"
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
            />
          )}
          <div>
            <div className="font-semibold">{record.property_name}</div>
            <div className="text-xs text-gray-500">{record.property_location}</div>
          </div>
        </div>
      ),
    },
    {
      title: 'Shares Owned',
      key: 'shares',
      render: (_, record) => (
        <div>
          <div className="font-semibold">{record.shares_owned.toLocaleString()}</div>
          <div className="text-xs text-gray-500">
            {record.ownership_percentage.toFixed(2)}% ownership
          </div>
        </div>
      ),
    },
    {
      title: 'Investment',
      dataIndex: 'investment_amount',
      key: 'investment',
      render: (amount: number) => (
        <div className="font-semibold">${amount.toFixed(2)}</div>
      ),
    },
    {
      title: 'Current Value',
      dataIndex: 'current_value',
      key: 'value',
      render: (value: number, record) => {
        const profit = value - record.investment_amount;
        const profitPercent = record.investment_amount > 0
          ? (profit / record.investment_amount) * 100
          : 0;
        return (
          <div>
            <div className="font-semibold">${value.toFixed(2)}</div>
            {record.investment_amount > 0 && (
              <div className={`text-xs ${profit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {profit >= 0 ? '+' : ''}{profitPercent.toFixed(2)}%
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Pending Revenue',
      key: 'pending_revenue',
      render: (_, record) => (
        <div>
          <div className="font-semibold text-orange-600">
            ${record.pending_revenue.toFixed(2)}
          </div>
          {record.pending_revenue > 0 && (
            <Button
              type="link"
              size="small"
              icon={<GiftOutlined />}
              loading={claimingPropertyId === record.property_id}
              onClick={() => handleClaimRevenue(record.property_id)}
              className="p-0 h-auto"
            >
              Claim
            </Button>
          )}
        </div>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => (
        <Space>
          <Button
            size="small"
            icon={<LinkOutlined />}
            onClick={() => router.push(`/property/${record.property_id}`)}
          >
            View
          </Button>
        </Space>
      ),
    },
  ];

  // 一键领取所有收益
  const handleClaimAll = async () => {
    const propertiesWithRevenue = positions.filter(p => p.pending_revenue > 0);

    if (propertiesWithRevenue.length === 0) {
      message.info('No revenue to claim');
      return;
    }

    try {
      message.loading({ content: `Claiming revenue from ${propertiesWithRevenue.length} properties...`, key: 'claim-all' });

      // 批量领取
      for (const position of propertiesWithRevenue) {
        await handleClaimRevenue(position.property_id);
      }

      message.success({ content: 'All revenue claimed successfully!', key: 'claim-all' });
    } catch (error: any) {
      console.error('❌ Failed to claim all revenue:', error);
      message.error({ content: 'Failed to claim all revenue', key: 'claim-all' });
    }
  };

  // 防止 hydration 错误
  if (!mounted) {
    return (
      <Layout className="min-h-screen bg-gray-50">
        <AppHeader />
        <Content className="pt-16">
          <div className="max-w-7xl mx-auto px-4 py-8">
            <Spin spinning={true} />
          </div>
        </Content>
      </Layout>
    );
  }

  if (!isConnected) {
    return (
      <Layout className="min-h-screen">
        <AppHeader />
        <Content className="pt-16">
          <div className="max-w-7xl mx-auto px-4 py-12">
            <Card>
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Please connect your wallet to view your portfolio"
              >
                <Button type="primary" icon={<WalletOutlined />}>
                  Connect Wallet
                </Button>
              </Empty>
            </Card>
          </div>
        </Content>
      </Layout>
    );
  }

  return (
    <Layout className="min-h-screen bg-gray-50">
      <AppHeader />
      <Content className="pt-16">
        <div className="max-w-7xl mx-auto px-4 py-8">
          {/* 页面标题 */}
          <div className="mb-6">
            <Title level={2}>
              <TrophyOutlined className="mr-2" />
              My Portfolio
            </Title>
            <Text type="secondary">Track your real estate investments and earnings</Text>
          </div>

          {/* 统计卡片 */}
          <Row gutter={[16, 16]} className="mb-6">
            <Col xs={24} sm={12} lg={6}>
              <Card>
                <Statistic
                  title="Properties Owned"
                  value={stats.propertiesOwned}
                  prefix={<HomeOutlined />}
                  valueStyle={{ color: '#1890ff' }}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Card>
                <Statistic
                  title="Total Invested"
                  value={stats.totalInvested}
                  precision={2}
                  prefix="$"
                  valueStyle={{ color: '#1890ff' }}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Card>
                <Statistic
                  title="Current Value"
                  value={stats.currentValue}
                  precision={2}
                  prefix="$"
                  valueStyle={{ color: '#3f8600' }}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Card>
                <Statistic
                  title="Unclaimed Revenue"
                  value={stats.unclaimedRevenue}
                  precision={2}
                  prefix="$"
                  valueStyle={{ color: '#cf1322' }}
                />
                {stats.unclaimedRevenue > 0 && (
                  <Button
                    type="primary"
                    size="small"
                    icon={<GiftOutlined />}
                    onClick={handleClaimAll}
                    loading={claimingPropertyId !== null}
                    className="mt-2"
                    block
                  >
                    Claim All
                  </Button>
                )}
              </Card>
            </Col>
          </Row>

          {/* 持仓列表 */}
          <Card
            title={
              <Space>
                <HomeOutlined />
                <span>My Properties ({positions.length})</span>
              </Space>
            }
            extra={
              <Button
                icon={<ReloadOutlined />}
                onClick={loadPortfolio}
                loading={loading}
              >
                Refresh
              </Button>
            }
          >
            <Spin spinning={loading}>
              {positions.length === 0 ? (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="No properties owned yet. Start investing in the marketplace!"
                >
                  <Button type="primary" onClick={() => router.push('/')}>
                    Browse Properties
                  </Button>
                </Empty>
              ) : (
                <Table
                  columns={positionColumns}
                  dataSource={positions}
                  rowKey="property_id"
                  pagination={false}
                  scroll={{ x: 1000 }}
                />
              )}
            </Spin>
          </Card>
        </div>
      </Content>
    </Layout>
  );
};

// 包装组件以提供 App context
const PortfolioPageWrapper: React.FC = () => {
  return (
    <App>
      <PortfolioPage />
    </App>
  );
};

export default PortfolioPageWrapper;

