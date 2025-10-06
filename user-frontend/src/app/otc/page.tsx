'use client';

import React, { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Button,
  Tag,
  Empty,
  App,
  Spin,
  Typography,
  Space,
  Modal,
  Form,
  InputNumber,
  Select,
  Statistic,
  Tabs,
  Descriptions,
  Alert,
} from 'antd';
import { useAccount, useWriteContract, usePublicClient } from 'wagmi';
import { Layout } from 'antd';
import {
  ShoppingOutlined,
  PlusOutlined,
  WalletOutlined,
  ReloadOutlined,
  SwapOutlined,
  DollarOutlined,
  HomeOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { supabase } from '@/lib/supabase';
import AppHeader from '@/components/AppHeader';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { formatUnits, parseUnits } from 'viem';

dayjs.extend(relativeTime);

// OTC Exchange ABI
const OTC_EXCHANGE_ABI = [
  {
    "type": "function",
    "name": "createAsk",
    "inputs": [
      { "name": "propertyId", "type": "uint256" },
      { "name": "amount", "type": "uint256" },
      { "name": "quoteToken", "type": "address" },
      { "name": "pricePerShare", "type": "uint256" }
    ],
    "outputs": [{ "name": "askId", "type": "uint256" }],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "fillAsk",
    "inputs": [
      { "name": "askId", "type": "uint256" },
      { "name": "amount", "type": "uint256" }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "cancelAsk",
    "inputs": [{ "name": "askId", "type": "uint256" }],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "asks",
    "inputs": [{ "name": "askId", "type": "uint256" }],
    "outputs": [
      { "name": "seller", "type": "address" },
      { "name": "propertyId", "type": "uint256" },
      { "name": "amount", "type": "uint256" },
      { "name": "remaining", "type": "uint256" },
      { "name": "quoteToken", "type": "address" },
      { "name": "pricePerShare", "type": "uint256" },
      { "name": "active", "type": "bool" }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "nextAskId",
    "inputs": [],
    "outputs": [{ "name": "", "type": "uint256" }],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "feeBps",
    "inputs": [],
    "outputs": [{ "name": "", "type": "uint96" }],
    "stateMutability": "view"
  },
  {
    "type": "event",
    "name": "AskCreated",
    "inputs": [
      { "name": "askId", "type": "uint256", "indexed": true },
      { "name": "seller", "type": "address", "indexed": true },
      { "name": "propertyId", "type": "uint256", "indexed": true },
      { "name": "amount", "type": "uint256", "indexed": false },
      { "name": "quoteToken", "type": "address", "indexed": false },
      { "name": "pricePerShare", "type": "uint256", "indexed": false }
    ]
  },
  {
    "type": "event",
    "name": "AskFilled",
    "inputs": [
      { "name": "askId", "type": "uint256", "indexed": true },
      { "name": "buyer", "type": "address", "indexed": true },
      { "name": "amount", "type": "uint256", "indexed": false },
      { "name": "paid", "type": "uint256", "indexed": false },
      { "name": "fee", "type": "uint256", "indexed": false }
    ]
  },
  {
    "type": "event",
    "name": "AskCancelled",
    "inputs": [
      { "name": "askId", "type": "uint256", "indexed": true }
    ]
  }
] as const;

// ERC20 Approve ABI
const ERC20_ABI = [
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
  }
] as const;

// PropertyShares setApprovalForAll ABI
const PROPERTY_SHARES_ABI = [
  {
    "type": "function",
    "name": "setApprovalForAll",
    "inputs": [
      { "name": "operator", "type": "address" },
      { "name": "approved", "type": "bool" }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "isApprovedForAll",
    "inputs": [
      { "name": "account", "type": "address" },
      { "name": "operator", "type": "address" }
    ],
    "outputs": [{ "name": "", "type": "bool" }],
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
  }
] as const;

const OTC_EXCHANGE_ADDRESS = process.env.NEXT_PUBLIC_OTC_EXCHANGE_ADDRESS as `0x${string}`;
const PROPERTY_SHARES_ADDRESS = process.env.NEXT_PUBLIC_PROPERTY_SHARES_ADDRESS as `0x${string}`;
const REVENUE_TOKEN_ADDRESS = process.env.NEXT_PUBLIC_REVENUE_TOKEN_ADDRESS as `0x${string}`;

const { Content } = Layout;
const { Title, Text } = Typography;

interface OTCOrder {
  ask_id: number;
  property_id: number;
  seller_address: string;
  quote_token: string;
  quote_token_symbol?: string;
  original_amount: string;
  remaining_amount: string;
  price_per_share: string;
  status: 'open' | 'filled' | 'cancelled' | 'partial';
  created_at: string;
  property_name?: string;
  property_location?: string;
  is_my_listing?: boolean;
  total_price?: number;
  fee_bps?: number;
}

const OTCPage: React.FC = () => {
  const { message } = App.useApp();
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();

  const [orders, setOrders] = useState<OTCOrder[]>([]);
  const [myOrders, setMyOrders] = useState<OTCOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [form] = Form.useForm();
  const [myProperties, setMyProperties] = useState<any[]>([]);
  const [processingAskId, setProcessingAskId] = useState<number | null>(null);
  const [feeBps, setFeeBps] = useState<number>(50); // 默认 0.5%
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // 加载平台手续费
  const loadFeeBps = async () => {
    if (!publicClient || !OTC_EXCHANGE_ADDRESS) return;

    try {
      const fee = await publicClient.readContract({
        address: OTC_EXCHANGE_ADDRESS,
        abi: OTC_EXCHANGE_ABI,
        functionName: 'feeBps',
      }) as bigint;

      setFeeBps(Number(fee));
    } catch (error) {
      console.warn('Failed to load fee:', error);
    }
  };

  // 加载市场挂单（从数据库 + 链上验证）
  const loadOrders = async () => {
    if (!OTC_EXCHANGE_ADDRESS) return;

    try {
      setLoading(true);

      const { data, error } = await supabase
        .from('otc_orders')
        .select(`
          *,
          properties:property_id (
            name,
            location
          )
        `)
        .in('status', ['open', 'partial'])
        .order('created_at', { ascending: false });

      if (error) {
        console.error('❌ Query error:', error);
        throw error;
      }

      // 格式化并验证链上状态
      const formattedOrders: OTCOrder[] = [];

      for (const order of data || []) {
        // 从链上读取最新状态
        let onChainData: any = null;
        if (publicClient && order.ask_id) {
          try {
            onChainData = await publicClient.readContract({
              address: OTC_EXCHANGE_ADDRESS,
              abi: OTC_EXCHANGE_ABI,
              functionName: 'asks',
              args: [BigInt(order.ask_id)],
            });
          } catch (error) {
            console.warn(`⚠️ Failed to read ask ${order.ask_id}:`, error);
          }
        }

        // 如果链上数据存在，使用链上的 remaining 和 active 状态
        const remaining = onChainData
          ? onChainData[3].toString() // remaining (整数，不是 18 位小数)
          : order.remaining_amount;

        const active = onChainData ? onChainData[6] : order.status === 'open' || order.status === 'partial';

        // 只显示活跃的订单
        if (active && parseFloat(remaining) > 0) {
          formattedOrders.push({
            ...order,
            remaining_amount: remaining,
            property_name: order.properties?.name || 'Unknown Property',
            property_location: order.properties?.location || 'Unknown Location',
            total_price: parseFloat(remaining) * parseFloat(order.price_per_share || '0'),
            is_my_listing: address ? order.seller_address.toLowerCase() === address.toLowerCase() : false,
          });
        }
      }

      setOrders(formattedOrders);
      console.log('✅ Orders loaded:', formattedOrders.length);
    } catch (error) {
      console.error('❌ Failed to load orders:', error);
      message.error('Failed to load OTC orders');
    } finally {
      setLoading(false);
    }
  };

  // 加载我的挂单
  const loadMyOrders = async () => {
    if (!address || !OTC_EXCHANGE_ADDRESS) return;

    try {
      const { data, error } = await supabase
        .from('otc_orders')
        .select(`
          *,
          properties:property_id (
            name,
            location
          )
        `)
        .eq('seller_address', address.toLowerCase())
        .order('created_at', { ascending: false });

      if (error) throw error;

      // 格式化并验证链上状态
      const formattedOrders: OTCOrder[] = [];

      for (const order of data || []) {
        let onChainData: any = null;
        if (publicClient && order.ask_id) {
          try {
            onChainData = await publicClient.readContract({
              address: OTC_EXCHANGE_ADDRESS,
              abi: OTC_EXCHANGE_ABI,
              functionName: 'asks',
              args: [BigInt(order.ask_id)],
            });
          } catch (error) {
            console.warn(`⚠️ Failed to read ask ${order.ask_id}:`, error);
          }
        }

        const remaining = onChainData
          ? onChainData[3].toString() // remaining (整数，不是 18 位小数)
          : order.remaining_amount;

        const active = onChainData ? onChainData[6] : order.status === 'open' || order.status === 'partial';

        formattedOrders.push({
          ...order,
          remaining_amount: remaining,
          status: !active ? 'cancelled' : parseFloat(remaining) === 0 ? 'filled' : parseFloat(remaining) < parseFloat(order.original_amount) ? 'partial' : 'open',
          property_name: order.properties?.name || 'Unknown Property',
          property_location: order.properties?.location || 'Unknown Location',
          total_price: parseFloat(remaining) * parseFloat(order.price_per_share || '0'),
          is_my_listing: true,
        });
      }

      setMyOrders(formattedOrders);
    } catch (error) {
      console.error('❌ Failed to load my orders:', error);
    }
  };

  // 加载我的持仓（用于创建挂单）
  const loadMyProperties = async () => {
    if (!address || !publicClient || !PROPERTY_SHARES_ADDRESS) return;

    try {
      const { data, error } = await supabase
        .from('property_shares_positions')
        .select(`
          property_id,
          balance,
          properties:property_id (
            id,
            name,
            location,
            price_per_share,
            property_token_id
          )
        `)
        .eq('investor_address', address.toLowerCase())
        .gt('balance', 0);

      if (error) throw error;

      // 读取链上余额验证
      const propertiesWithBalance = [];
      for (const p of data || []) {
        try {
          // 使用 property_token_id 而不是 property_id
          const tokenId = p.properties?.property_token_id;
          if (!tokenId && tokenId !== 0) {
            console.warn(`Property ${p.property_id} has no property_token_id`);
            continue;
          }

          const balance = await publicClient.readContract({
            address: PROPERTY_SHARES_ADDRESS,
            abi: PROPERTY_SHARES_ABI,
            functionName: 'balanceOf',
            args: [address, BigInt(tokenId)],
          }) as bigint;

          console.log(`🔍 Property ${p.property_id} (token ${tokenId}) balance:`, balance.toString());

          if (balance > BigInt(0)) {
            propertiesWithBalance.push({
              ...p,
              balance: balance.toString(), // PropertyShares 是整数，不是 18 位小数
              property_token_id: tokenId,
            });
          }
        } catch (error) {
          console.warn(`Failed to read balance for property ${p.property_id}:`, error);
        }
      }

      setMyProperties(propertiesWithBalance);
    } catch (error) {
      console.error('❌ Failed to load properties:', error);
    }
  };

  useEffect(() => {
    loadFeeBps();
    loadOrders();
    if (isConnected && address && publicClient) {
      loadMyOrders();
      loadMyProperties();
    }
  }, [isConnected, address, publicClient]);

  // 创建挂单（链上）
  const handleCreateListing = async (values: any) => {
    console.log('🔵 handleCreateListing called with values:', values);
    console.log('🔵 Contract addresses:', {
      OTC_EXCHANGE_ADDRESS,
      PROPERTY_SHARES_ADDRESS,
      REVENUE_TOKEN_ADDRESS,
    });

    if (!address || !publicClient || !OTC_EXCHANGE_ADDRESS || !PROPERTY_SHARES_ADDRESS) {
      console.error('❌ Missing required data:', {
        address,
        publicClient: !!publicClient,
        OTC_EXCHANGE_ADDRESS,
        PROPERTY_SHARES_ADDRESS,
      });
      message.error('Contract addresses not configured');
      return;
    }

    try {
      message.loading({ content: 'Creating ask order...', key: 'create' });

      // 1. 检查是否已授权 PropertyShares 给 OTCExchange
      const isApproved = await publicClient.readContract({
        address: PROPERTY_SHARES_ADDRESS,
        abi: PROPERTY_SHARES_ABI,
        functionName: 'isApprovedForAll',
        args: [address, OTC_EXCHANGE_ADDRESS],
      }) as boolean;

      if (!isApproved) {
        message.loading({ content: 'Approving PropertyShares...', key: 'create' });

        const approveHash = await writeContractAsync({
          address: PROPERTY_SHARES_ADDRESS,
          abi: PROPERTY_SHARES_ABI,
          functionName: 'setApprovalForAll',
          args: [OTC_EXCHANGE_ADDRESS, true],
        });

        await publicClient.waitForTransactionReceipt({ hash: approveHash });
        console.log('✅ PropertyShares approved');
      }

      // 2. 获取 property_token_id
      const selectedProperty = myProperties.find(p => p.property_id === values.property_id);
      if (!selectedProperty || !selectedProperty.property_token_id) {
        message.error({ content: 'Property token ID not found', key: 'create' });
        return;
      }

      const propertyTokenId = selectedProperty.property_token_id;
      console.log('🔵 Using property_token_id:', propertyTokenId);

      // 3. 调用 createAsk
      message.loading({ content: 'Creating ask on-chain...', key: 'create' });

      // PropertyShares 是整数，不需要 parseUnits
      const amount = BigInt(Math.floor(values.shares_amount));
      const pricePerShare = parseUnits(values.price_per_share.toString(), 6); // USDC 6 decimals
      const quoteToken = values.quote_token || REVENUE_TOKEN_ADDRESS;

      console.log('🔵 createAsk params:', {
        propertyTokenId,
        amount: amount.toString(),
        quoteToken,
        pricePerShare: pricePerShare.toString(),
      });

      const hash = await writeContractAsync({
        address: OTC_EXCHANGE_ADDRESS,
        abi: OTC_EXCHANGE_ABI,
        functionName: 'createAsk',
        args: [BigInt(propertyTokenId), amount, quoteToken, pricePerShare],
      });

      console.log('✅ Transaction hash:', hash);

      message.loading({ content: 'Waiting for confirmation...', key: 'create' });
      const receipt = await publicClient.waitForTransactionReceipt({ hash });

      // 3. 从事件中提取 askId
      let askId: number | null = null;

      for (const log of receipt.logs) {
        try {
          // 尝试解析 AskCreated 事件
          if (log.topics[0] === '0x...') { // AskCreated event signature
            // askId 是第一个 indexed 参数
            askId = Number(log.topics[1]);
            console.log('✅ Ask ID:', askId);
            break;
          }
        } catch (error) {
          // 忽略解析错误
        }
      }

      message.success({ content: `Ask order created! Ask ID: ${askId}`, key: 'create' });
      setCreateModalVisible(false);
      form.resetFields();

      // 刷新数据（indexer 会自动插入数据库）
      setTimeout(() => {
        loadOrders();
        loadMyOrders();
      }, 2000);
    } catch (error: any) {
      console.error('❌ Failed to create ask:', error);
      message.error({
        content: `Failed to create ask: ${error.message || 'Unknown error'}`,
        key: 'create'
      });
    }
  };

  // 购买挂单（链上）
  const handleBuyOrder = async (order: OTCOrder) => {
    if (!address || !publicClient || !OTC_EXCHANGE_ADDRESS) {
      message.warning('Please connect your wallet first');
      return;
    }

    // 计算费用
    const cost = parseFloat(order.remaining_amount) * parseFloat(order.price_per_share);
    const fee = (cost * feeBps) / 10000;
    const total = cost + fee;

    Modal.confirm({
      title: 'Confirm Purchase',
      content: (
        <div>
          <p>You are about to purchase:</p>
          <Descriptions column={1} size="small" bordered>
            <Descriptions.Item label="Property">{order.property_name}</Descriptions.Item>
            <Descriptions.Item label="Shares">{parseFloat(order.remaining_amount).toFixed(2)}</Descriptions.Item>
            <Descriptions.Item label="Price per Share">${parseFloat(order.price_per_share).toFixed(2)}</Descriptions.Item>
            <Descriptions.Item label="Cost">${cost.toFixed(2)}</Descriptions.Item>
            <Descriptions.Item label="Platform Fee ({feeBps / 100}%)">${fee.toFixed(2)}</Descriptions.Item>
            <Descriptions.Item label="Total">${total.toFixed(2)}</Descriptions.Item>
            <Descriptions.Item label="Quote Token">{order.quote_token_symbol || 'USDC'}</Descriptions.Item>
          </Descriptions>
          <Alert
            message="You need to approve the quote token before purchasing"
            type="info"
            showIcon
            className="mt-2"
          />
        </div>
      ),
      okText: 'Confirm Purchase',
      cancelText: 'Cancel',
      width: 600,
      onOk: async () => {
        try {
          setProcessingAskId(order.ask_id);
          message.loading({ content: 'Processing purchase...', key: 'buy' });

          // 1. 检查并授权 quote token
          const totalAmount = parseUnits(total.toFixed(6), 6); // USDC 6 decimals

          const allowance = await publicClient.readContract({
            address: order.quote_token as `0x${string}`,
            abi: ERC20_ABI,
            functionName: 'allowance',
            args: [address, OTC_EXCHANGE_ADDRESS],
          }) as bigint;

          if (allowance < totalAmount) {
            message.loading({ content: 'Approving quote token...', key: 'buy' });

            const approveHash = await writeContractAsync({
              address: order.quote_token as `0x${string}`,
              abi: ERC20_ABI,
              functionName: 'approve',
              args: [OTC_EXCHANGE_ADDRESS, totalAmount * BigInt(2)], // 授权 2 倍以备后用
            });

            await publicClient.waitForTransactionReceipt({ hash: approveHash });
            console.log('✅ Quote token approved');
          }

          // 2. 调用 fillAsk
          message.loading({ content: 'Filling ask on-chain...', key: 'buy' });

          // PropertyShares 是整数，不需要 parseUnits
          const amount = BigInt(Math.floor(parseFloat(order.remaining_amount)));
          const hash = await writeContractAsync({
            address: OTC_EXCHANGE_ADDRESS,
            abi: OTC_EXCHANGE_ABI,
            functionName: 'fillAsk',
            args: [BigInt(order.ask_id), amount],
          });

          console.log('✅ Transaction hash:', hash);

          message.loading({ content: 'Waiting for confirmation...', key: 'buy' });
          await publicClient.waitForTransactionReceipt({ hash });

          message.success({ content: 'Purchase successful!', key: 'buy' });

          // 刷新数据
          setTimeout(() => {
            loadOrders();
            loadMyOrders();
          }, 2000);
        } catch (error: any) {
          console.error('❌ Failed to purchase:', error);
          message.error({
            content: `Failed to purchase: ${error.message || 'Unknown error'}`,
            key: 'buy'
          });
        } finally {
          setProcessingAskId(null);
        }
      },
    });
  };

  // 取消挂单（链上）
  const handleCancelOrder = async (askId: number) => {
    if (!address || !publicClient || !OTC_EXCHANGE_ADDRESS) {
      message.error('Contract not configured');
      return;
    }

    Modal.confirm({
      title: 'Cancel Ask Order',
      content: 'Are you sure you want to cancel this ask order? Your shares will be returned.',
      okText: 'Yes, Cancel',
      okType: 'danger',
      cancelText: 'No',
      onOk: async () => {
        try {
          setProcessingAskId(askId);
          message.loading({ content: 'Cancelling ask...', key: 'cancel' });

          const hash = await writeContractAsync({
            address: OTC_EXCHANGE_ADDRESS,
            abi: OTC_EXCHANGE_ABI,
            functionName: 'cancelAsk',
            args: [BigInt(askId)],
          });

          console.log('✅ Transaction hash:', hash);

          message.loading({ content: 'Waiting for confirmation...', key: 'cancel' });
          await publicClient.waitForTransactionReceipt({ hash });

          message.success({ content: 'Ask cancelled successfully!', key: 'cancel' });

          // 刷新数据
          setTimeout(() => {
            loadOrders();
            loadMyOrders();
          }, 2000);
        } catch (error: any) {
          console.error('❌ Failed to cancel ask:', error);
          message.error({
            content: `Failed to cancel: ${error.message || 'Unknown error'}`,
            key: 'cancel'
          });
        } finally {
          setProcessingAskId(null);
        }
      },
    });
  };

  // 市场挂单表格列
  const marketColumns: ColumnsType<OTCOrder> = [
    {
      title: 'Ask ID',
      dataIndex: 'ask_id',
      key: 'ask_id',
      width: 80,
    },
    {
      title: 'Property',
      key: 'property',
      render: (_, record) => (
        <div>
          <div className="font-semibold">{record.property_name}</div>
          <div className="text-xs text-gray-500">{record.property_location}</div>
        </div>
      ),
    },
    {
      title: 'Seller',
      dataIndex: 'seller_address',
      key: 'seller',
      render: (addr: string, record) => (
        <div>
          <Text copyable={{ text: addr }} className="font-mono text-xs">
            {addr.slice(0, 6)}...{addr.slice(-4)}
          </Text>
          {record.is_my_listing && (
            <Tag color="blue" className="ml-2">You</Tag>
          )}
        </div>
      ),
    },
    {
      title: 'Available Shares',
      dataIndex: 'remaining_amount',
      key: 'shares',
      render: (amount: string) => parseFloat(amount).toFixed(2),
    },
    {
      title: 'Price per Share',
      dataIndex: 'price_per_share',
      key: 'price',
      render: (price: string) => `$${parseFloat(price).toFixed(2)}`,
    },
    {
      title: 'Total Price',
      key: 'total',
      render: (_, record) => (
        <div className="font-semibold">
          ${(parseFloat(record.remaining_amount) * parseFloat(record.price_per_share)).toFixed(2)}
        </div>
      ),
    },
    {
      title: 'Quote Token',
      dataIndex: 'quote_token_symbol',
      key: 'token',
      render: (symbol: string) => symbol || 'USDC',
    },
    {
      title: 'Listed',
      dataIndex: 'created_at',
      key: 'date',
      render: (date: string) => dayjs(date).fromNow(),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => (
        <Space>
          {!record.is_my_listing ? (
            <Button
              type="primary"
              size="small"
              icon={<ShoppingOutlined />}
              loading={processingAskId === record.ask_id}
              onClick={() => handleBuyOrder(record)}
            >
              Buy
            </Button>
          ) : (
            <Button
              danger
              size="small"
              icon={<CloseCircleOutlined />}
              loading={processingAskId === record.ask_id}
              onClick={() => handleCancelOrder(record.ask_id)}
            >
              Cancel
            </Button>
          )}
        </Space>
      ),
    },
  ];

  // 我的挂单表格列
  const myOrdersColumns: ColumnsType<OTCOrder> = [
    ...marketColumns.slice(0, -1),
    {
      title: 'Original Amount',
      dataIndex: 'original_amount',
      key: 'original',
      render: (amount: string) => parseFloat(amount).toFixed(2),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const colors = {
          open: 'blue',
          partial: 'orange',
          filled: 'green',
          cancelled: 'red',
        };
        return (
          <Tag color={colors[status as keyof typeof colors]}>
            {status.toUpperCase()}
          </Tag>
        );
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => (
        (record.status === 'open' || record.status === 'partial') && (
          <Button
            danger
            size="small"
            icon={<CloseCircleOutlined />}
            loading={processingAskId === record.ask_id}
            onClick={() => handleCancelOrder(record.ask_id)}
          >
            Cancel
          </Button>
        )
      ),
    },
  ];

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
                description="Please connect your wallet to access OTC trading"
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
          <div className="mb-6 flex items-center justify-between">
            <div>
              <Title level={2}>
                <SwapOutlined className="mr-2" />
                OTC Trading
              </Title>
              <Text type="secondary">Buy and sell property shares peer-to-peer</Text>
            </div>
            <Space>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => {
                  if (myProperties.length === 0) {
                    message.warning('You need to own property shares to create a listing');
                    return;
                  }
                  setCreateModalVisible(true);
                }}
              >
                Create Listing
              </Button>
              <Button
                icon={<ReloadOutlined />}
                onClick={() => {
                  loadOrders();
                  loadMyOrders();
                }}
                loading={loading}
              >
                Refresh
              </Button>
            </Space>
          </div>

          {/* 统计卡片 */}
          {orders.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <Card>
                <Statistic
                  title="Active Orders"
                  value={orders.length}
                  prefix={<ShoppingOutlined />}
                />
              </Card>
              <Card>
                <Statistic
                  title="My Orders"
                  value={myOrders.length}
                  prefix={<HomeOutlined />}
                />
              </Card>
              <Card>
                <Statistic
                  title="Platform Fee"
                  value={`${feeBps / 100}%`}
                  prefix={<DollarOutlined />}
                />
              </Card>
              <Card>
                <Statistic
                  title="Total Volume"
                  value={orders.reduce((sum, o) => sum + (o.total_price || 0), 0).toFixed(2)}
                  prefix="$"
                />
              </Card>
            </div>
          )}

          {/* 提示信息 */}
          <Alert
            message="OTC Trading - Peer-to-Peer Property Shares Exchange"
            description="Create ask orders to sell your property shares, or buy from existing orders. All transactions are secured by smart contracts with escrow."
            type="info"
            showIcon
            closable
            className="mb-4"
          />

          {/* Tabs */}
          <Card>
            <Tabs
              defaultActiveKey="market"
              items={[
                {
                  key: 'market',
                  label: (
                    <span>
                      <ShoppingOutlined />
                      Market ({orders.length})
                    </span>
                  ),
                  children: (
                    <Spin spinning={loading}>
                      <Table
                        columns={marketColumns}
                        dataSource={orders}
                        rowKey="ask_id"
                        pagination={{
                          pageSize: 10,
                          showSizeChanger: true,
                        }}
                        locale={{
                          emptyText: 'No active orders available',
                        }}
                      />
                    </Spin>
                  ),
                },
                {
                  key: 'my-orders',
                  label: (
                    <span>
                      <HomeOutlined />
                      My Orders ({myOrders.length})
                    </span>
                  ),
                  children: (
                    <Table
                      columns={myOrdersColumns}
                      dataSource={myOrders}
                      rowKey="ask_id"
                      pagination={{ pageSize: 10 }}
                      locale={{
                        emptyText: 'You have no orders yet',
                      }}
                    />
                  ),
                },
              ]}
            />
          </Card>

          {/* 创建挂单弹窗 */}
          <Modal
            title="Create Ask Order"
            open={createModalVisible}
            onCancel={() => {
              setCreateModalVisible(false);
              form.resetFields();
            }}
            footer={null}
            width={600}
          >
            <Alert
              message="Create an ask order to sell your property shares"
              description="Your shares will be escrowed in the OTC Exchange contract until the order is filled or cancelled."
              type="info"
              showIcon
              className="mb-4"
            />

            <Form
              form={form}
              layout="vertical"
              onFinish={handleCreateListing}
            >
              <Form.Item
                name="property_id"
                label="Select Property"
                rules={[{ required: true, message: 'Please select a property' }]}
              >
                <Select
                  placeholder="Choose a property you own"
                  onChange={(value) => {
                    const property = myProperties.find(p => p.property_id === value);
                    if (property) {
                      form.setFieldsValue({
                        price_per_share: parseFloat(property.properties.price_per_share),
                      });
                    }
                  }}
                >
                  {myProperties.map((p: any) => (
                    <Select.Option key={p.property_id} value={p.property_id}>
                      {p.properties.name} ({parseFloat(p.balance).toFixed(2)} shares available)
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item
                name="shares_amount"
                label="Number of Shares"
                rules={[
                  { required: true, message: 'Please enter number of shares' },
                  {
                    validator: (_, value) => {
                      const propertyId = form.getFieldValue('property_id');
                      const property = myProperties.find(p => p.property_id === propertyId);
                      if (property && value > parseFloat(property.balance)) {
                        return Promise.reject(`You only have ${parseFloat(property.balance).toFixed(2)} shares`);
                      }
                      return Promise.resolve();
                    },
                  },
                ]}
              >
                <InputNumber
                  min={0.01}
                  step={0.01}
                  style={{ width: '100%' }}
                  placeholder="Enter number of shares to sell"
                />
              </Form.Item>

              <Form.Item
                name="price_per_share"
                label="Price per Share (USDC)"
                rules={[{ required: true, message: 'Please enter price per share' }]}
              >
                <InputNumber
                  min={0.01}
                  step={0.01}
                  precision={2}
                  style={{ width: '100%' }}
                  placeholder="Enter price per share"
                  prefix="$"
                />
              </Form.Item>

              <Form.Item
                name="quote_token"
                label="Quote Token"
                initialValue={REVENUE_TOKEN_ADDRESS}
              >
                <Select disabled>
                  <Select.Option value={REVENUE_TOKEN_ADDRESS}>USDC</Select.Option>
                </Select>
              </Form.Item>

              <Alert
                message={`Platform fee: ${feeBps / 100}% (paid by buyer)`}
                type="warning"
                showIcon
                className="mb-4"
              />

              <Form.Item>
                <Space className="w-full justify-end">
                  <Button onClick={() => setCreateModalVisible(false)}>
                    Cancel
                  </Button>
                  <Button type="primary" htmlType="submit">
                    Create Ask Order
                  </Button>
                </Space>
              </Form.Item>
            </Form>
          </Modal>
        </div>
      </Content>
    </Layout>
  );
};

// 包装组件以提供 App context
const OTCPageWrapper: React.FC = () => {
  return (
    <App>
      <OTCPage />
    </App>
  );
};

export default OTCPageWrapper;

