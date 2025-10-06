'use client';

import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Tag, Empty, App, Spin, Typography, Space, Tooltip, Modal, Descriptions, Alert } from 'antd';
import { useAccount, useWriteContract, usePublicClient } from 'wagmi';
import { Layout } from 'antd';
import {
  CalendarOutlined,
  HomeOutlined,
  EyeOutlined,
  WalletOutlined,
  ReloadOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { supabase } from '@/lib/supabase';
import type { Booking } from '@/lib/supabase';
import AppHeader from '@/components/AppHeader';
import dayjs from 'dayjs';
import Link from 'next/link';

// 导入合约 ABI
const BOOKING_CALENDAR_ABI = [
  {
    "type": "function",
    "name": "bookInvestor",
    "inputs": [
      { "name": "propertyId", "type": "uint256" },
      { "name": "dayStart", "type": "uint32" },
      { "name": "dayEnd", "type": "uint32" }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "bookPublic",
    "inputs": [
      { "name": "propertyId", "type": "uint256" },
      { "name": "dayStart", "type": "uint32" },
      { "name": "dayEnd", "type": "uint32" }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "cancelBooking",
    "inputs": [
      { "name": "propertyId", "type": "uint256" },
      { "name": "day", "type": "uint32" }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "bookedBy",
    "inputs": [
      { "name": "propertyId", "type": "uint256" },
      { "name": "day", "type": "uint32" }
    ],
    "outputs": [{ "name": "", "type": "address" }],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "isRangeAvailable",
    "inputs": [
      { "name": "propertyId", "type": "uint256" },
      { "name": "dayStart", "type": "uint32" },
      { "name": "dayEnd", "type": "uint32" }
    ],
    "outputs": [{ "name": "", "type": "bool" }],
    "stateMutability": "view"
  },
  {
    "type": "event",
    "name": "Booked",
    "inputs": [
      { "name": "propertyId", "type": "uint256", "indexed": true },
      { "name": "dayStart", "type": "uint32", "indexed": false },
      { "name": "dayEnd", "type": "uint32", "indexed": false },
      { "name": "by", "type": "address", "indexed": true },
      { "name": "investor", "type": "bool", "indexed": false }
    ]
  },
  {
    "type": "event",
    "name": "BookingCancelled",
    "inputs": [
      { "name": "propertyId", "type": "uint256", "indexed": true },
      { "name": "day", "type": "uint32", "indexed": false },
      { "name": "by", "type": "address", "indexed": false }
    ]
  }
] as const;

const BOOKING_CALENDAR_ADDRESS = process.env.NEXT_PUBLIC_BOOKING_CALENDAR_ADDRESS as `0x${string}`;

const { Content } = Layout;
const { Title, Text } = Typography;

interface BookingWithProperty extends Booking {
  property_name?: string;
  property_location?: string;
  property_image?: string;
  on_chain_status?: 'active' | 'cancelled' | 'unknown';
}

// 辅助函数：将日期转换为 dayIndex（从 Unix epoch 开始的天数）
const dateToDayIndex = (date: string): number => {
  return Math.floor(new Date(date).getTime() / (1000 * 60 * 60 * 24));
};

const BookingsPage: React.FC = () => {
  const { message } = App.useApp();
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const [bookings, setBookings] = useState<BookingWithProperty[]>([]);
  const [loading, setLoading] = useState(false);
  const [detailsVisible, setDetailsVisible] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<BookingWithProperty | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [myProperties, setMyProperties] = useState<any[]>([]);

  useEffect(() => {
    setMounted(true);
  }, []);

  // 加载用户持有的房产（可以预订的）
  const loadMyProperties = async () => {
    if (!address) return;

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
            images,
            property_token_id
          )
        `)
        .eq('investor_address', address.toLowerCase())
        .gt('balance', 0);

      if (error) {
        console.error('❌ Properties query error:', error);
        return;
      }

      const formatted = (data || []).map((p: any) => {
        const propRaw = p.properties;
        const property = Array.isArray(propRaw) ? propRaw[0] : propRaw;
        return {
          property_id: p.property_id,
          name: property?.name || 'Unknown',
          location: property?.location || 'Unknown',
          image: property?.images?.[0] || '',
          shares: Number(p.balance || 0),
        };
      });

      setMyProperties(formatted);
    } catch (error) {
      console.error('❌ Failed to load properties:', error);
    }
  };

  // 加载用户的预订记录
  const loadBookings = async () => {
    if (!address || !BOOKING_CALENDAR_ADDRESS) return;

    try {
      setLoading(true);

      const { data, error } = await supabase
        .from('bookings')
        .select(`
          *,
          properties:property_id (
            name,
            location,
            images
          )
        `)
        .eq('user_address', address.toLowerCase())
        .order('created_at', { ascending: false });

      if (error) {
        console.error('❌ Bookings query error:', error);
        throw error;
      }

      // 格式化预订数据并验证链上状态
      const formattedBookings: BookingWithProperty[] = [];

      for (const b of data || []) {
        let onChainStatus: 'active' | 'cancelled' | 'unknown' = 'unknown';

        // 验证链上状态（检查第一天的预订）
        if (publicClient && b.status === 'active') {
          try {
            const dayIndex = dateToDayIndex(b.start_date);
            const bookedByAddress = await publicClient.readContract({
              address: BOOKING_CALENDAR_ADDRESS,
              abi: BOOKING_CALENDAR_ABI,
              functionName: 'bookedBy',
              args: [BigInt(b.property_id), dayIndex],
            }) as `0x${string}`;

            if (bookedByAddress.toLowerCase() === address.toLowerCase()) {
              onChainStatus = 'active';
            } else if (bookedByAddress === '0x0000000000000000000000000000000000000000') {
              onChainStatus = 'cancelled';
            }
          } catch (error) {
            console.warn(`⚠️ Failed to verify on-chain status for booking ${b.id}:`, error);
          }
        }

        formattedBookings.push({
          ...b,
          property_name: b.properties?.name || 'Unknown Property',
          property_location: b.properties?.location || 'Unknown Location',
          property_image: b.properties?.images?.[0] || '',
          on_chain_status: onChainStatus,
        });
      }

      setBookings(formattedBookings);
      console.log('✅ Bookings loaded:', formattedBookings.length);
    } catch (error) {
      console.error('❌ Failed to load bookings:', error);
      message.error('Failed to load bookings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isConnected && address && publicClient) {
      loadBookings();
      loadMyProperties();
    }
  }, [isConnected, address, publicClient]);

  // 取消预订（链上 + 数据库）
  const handleCancelBooking = async (bookingId: string) => {
    const booking = bookings.find(b => b.id === bookingId);
    if (!booking || !address || !BOOKING_CALENDAR_ADDRESS) {
      message.error('Booking not found');
      return;
    }

    Modal.confirm({
      title: 'Cancel Booking',
      content: (
        <div>
          <p>Are you sure you want to cancel this booking?</p>
          <Alert
            message="This will cancel the booking on-chain for all days in the range"
            type="warning"
            showIcon
            className="mt-2"
          />
        </div>
      ),
      okText: 'Yes, Cancel',
      okType: 'danger',
      cancelText: 'No',
      onOk: async () => {
        try {
          setCancellingId(bookingId);
          message.loading({ content: 'Cancelling booking on-chain...', key: 'cancel' });

          // 计算日期范围
          const startDayIndex = dateToDayIndex(booking.start_date);
          const endDayIndex = dateToDayIndex(booking.end_date);

          // 逐天取消链上预订
          for (let day = startDayIndex; day <= endDayIndex; day++) {
            const hash = await writeContractAsync({
              address: BOOKING_CALENDAR_ADDRESS,
              abi: BOOKING_CALENDAR_ABI,
              functionName: 'cancelBooking',
              args: [BigInt(booking.property_id), day],
            });

            console.log(`✅ Cancelled day ${day}, tx hash:`, hash);

            // 等待交易确认
            if (publicClient) {
              await publicClient.waitForTransactionReceipt({ hash });
            }
          }

          message.loading({ content: 'Updating database...', key: 'cancel' });

          // 更新数据库状态
          const { error } = await supabase
            .from('bookings')
            .update({
              status: 'cancelled',
              updated_at: new Date().toISOString(),
            })
            .eq('id', bookingId);

          if (error) throw error;

          message.success({ content: 'Booking cancelled successfully!', key: 'cancel' });
          await loadBookings();
        } catch (error: any) {
          console.error('❌ Failed to cancel booking:', error);
          message.error({
            content: `Failed to cancel booking: ${error.message || 'Unknown error'}`,
            key: 'cancel'
          });
        } finally {
          setCancellingId(null);
        }
      },
    });
  };

  // 表格列定义
  const columns: ColumnsType<BookingWithProperty> = [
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
      title: 'Check-in',
      dataIndex: 'start_date',
      key: 'start_date',
      render: (date: string) => dayjs(date).format('MMM DD, YYYY'),
    },
    {
      title: 'Check-out',
      dataIndex: 'end_date',
      key: 'end_date',
      render: (date: string) => dayjs(date).format('MMM DD, YYYY'),
    },
    {
      title: 'Duration',
      dataIndex: 'total_days',
      key: 'total_days',
      render: (days: number) => `${days} ${days === 1 ? 'night' : 'nights'}`,
    },
    {
      title: 'Type',
      dataIndex: 'booking_type',
      key: 'booking_type',
      render: (type: string) => (
        <Tag color={type === 'investor' ? 'blue' : 'green'}>
          {type === 'investor' ? 'Investor' : 'Public'}
        </Tag>
      ),
    },
    {
      title: 'Total Cost',
      dataIndex: 'total_cost',
      key: 'total_cost',
      render: (cost: string) => (
        <div className="font-semibold">${parseFloat(cost || '0').toFixed(2)}</div>
      ),
    },
    {
      title: 'Status',
      key: 'status',
      render: (_, record) => {
        const colors = {
          active: 'blue',
          completed: 'green',
          cancelled: 'red',
          no_show: 'orange',
        };

        // 显示链上状态警告
        const showWarning = record.status === 'active' &&
                           record.on_chain_status === 'cancelled';

        return (
          <Space direction="vertical" size="small">
            <Tag color={colors[record.status as keyof typeof colors]}>
              {record.status.toUpperCase()}
            </Tag>
            {showWarning && (
              <Tag color="orange" className="text-xs">
                ⚠️ Cancelled on-chain
              </Tag>
            )}
          </Space>
        );
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => (
        <Space>
          <Tooltip title="View Details">
            <Button
              icon={<EyeOutlined />}
              size="small"
              onClick={() => {
                setSelectedBooking(record);
                setDetailsVisible(true);
              }}
            />
          </Tooltip>
          {record.status === 'active' && dayjs(record.start_date).isAfter(dayjs()) && (
            <Tooltip title="Cancel Booking">
              <Button
                icon={<CloseCircleOutlined />}
                size="small"
                danger
                loading={cancellingId === record.id}
                onClick={() => handleCancelBooking(record.id)}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  if (!isConnected) {
    return (
      <Layout className="min-h-screen">
        <AppHeader />
        <Content className="pt-16">
          <div className="max-w-7xl mx-auto px-4 py-12">
            <Card>
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Please connect your wallet to view your bookings"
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

  // 计算统计数据
  const stats = {
    total: bookings.length,
    active: bookings.filter(b => b.status === 'active').length,
    completed: bookings.filter(b => b.status === 'completed').length,
    cancelled: bookings.filter(b => b.status === 'cancelled').length,
    upcoming: bookings.filter(b => b.status === 'active' && dayjs(b.start_date).isAfter(dayjs())).length,
  };

  return (
    <Layout className="min-h-screen bg-gray-50">
      <AppHeader />
      <Content className="pt-16">
        <div className="max-w-7xl mx-auto px-4 py-8">
          {/* 页面标题 */}
          <div className="mb-6 flex items-center justify-between">
            <div>
              <Title level={2}>
                <CalendarOutlined className="mr-2" />
                My Bookings
              </Title>
              <Text type="secondary">Manage your property reservations</Text>
            </div>
            <Space>
              <Button icon={<ReloadOutlined />} onClick={loadBookings} loading={loading}>
                Refresh
              </Button>
            </Space>
          </div>

          {/* 可预订的房产提示 */}
          {myProperties.length > 0 && bookings.length === 0 && (
            <Alert
              message="You can book your properties!"
              description={
                <div>
                  <p>You own shares in {myProperties.length} {myProperties.length === 1 ? 'property' : 'properties'}. As an investor, you can book them for free!</p>
                  <div className="mt-2">
                    <strong>Your Properties:</strong>
                    <ul className="mt-1">
                      {myProperties.map((p: any) => (
                        <li key={p.property_id}>
                          {p.name} ({p.shares} shares) - <Link href={`/property/${p.property_id}`} className="text-blue-600">View & Book</Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <p className="mt-2 text-sm text-gray-600">
                    💡 Tip: Go to the property details page to book your stay.
                  </p>
                </div>
              }
              type="info"
              showIcon
              className="mb-6"
            />
          )}

          {/* 统计卡片 */}
          {bookings.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
              <Card>
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900">{stats.total}</div>
                  <div className="text-sm text-gray-500">Total</div>
                </div>
              </Card>
              <Card>
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">{stats.active}</div>
                  <div className="text-sm text-gray-500">Active</div>
                </div>
              </Card>
              <Card>
                <div className="text-center">
                  <div className="text-2xl font-bold text-orange-600">{stats.upcoming}</div>
                  <div className="text-sm text-gray-500">Upcoming</div>
                </div>
              </Card>
              <Card>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">{stats.completed}</div>
                  <div className="text-sm text-gray-500">Completed</div>
                </div>
              </Card>
              <Card>
                <div className="text-center">
                  <div className="text-2xl font-bold text-red-600">{stats.cancelled}</div>
                  <div className="text-sm text-gray-500">Cancelled</div>
                </div>
              </Card>
            </div>
          )}

          {/* 预订列表 */}
          <Card>
            <Spin spinning={loading}>
              <Table
                columns={columns}
                dataSource={bookings}
                rowKey="id"
                pagination={{
                  pageSize: 10,
                  showSizeChanger: true,
                  showTotal: (total) => `Total ${total} bookings`,
                }}
                locale={{
                  emptyText: (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description="No bookings yet. Start exploring properties in the marketplace!"
                    >
                      <Button type="primary" icon={<HomeOutlined />} href="/">
                        Browse Properties
                      </Button>
                    </Empty>
                  ),
                }}
              />
            </Spin>
          </Card>

          {/* 详情弹窗 */}
          <Modal
            title="Booking Details"
            open={detailsVisible}
            onCancel={() => setDetailsVisible(false)}
            footer={[
              <Button key="close" onClick={() => setDetailsVisible(false)}>
                Close
              </Button>,
              selectedBooking?.status === 'active' &&
                dayjs(selectedBooking.start_date).isAfter(dayjs()) && (
                  <Button
                    key="cancel"
                    danger
                    loading={cancellingId === selectedBooking.id}
                    onClick={() => {
                      handleCancelBooking(selectedBooking.id);
                      setDetailsVisible(false);
                    }}
                  >
                    Cancel Booking
                  </Button>
                ),
            ]}
            width={700}
          >
            {selectedBooking && (
              <div>
                {/* 链上状态警告 */}
                {selectedBooking.status === 'active' &&
                 selectedBooking.on_chain_status === 'cancelled' && (
                  <Alert
                    message="On-chain Status Mismatch"
                    description="This booking appears cancelled on-chain but active in the database. Please refresh or contact support."
                    type="warning"
                    showIcon
                    className="mb-4"
                  />
                )}

                {/* 房产信息 */}
                {selectedBooking.property_image && (
                  <img
                    src={selectedBooking.property_image}
                    alt={selectedBooking.property_name}
                    className="w-full h-48 object-cover rounded-lg mb-4"
                  />
                )}

                <Descriptions bordered column={2}>
                  <Descriptions.Item label="Property" span={2}>
                    <div>
                      <div className="font-semibold">{selectedBooking.property_name}</div>
                      <div className="text-sm text-gray-500">{selectedBooking.property_location}</div>
                    </div>
                  </Descriptions.Item>
                  <Descriptions.Item label="Booking ID" span={2}>
                    <Text copyable className="font-mono text-xs">
                      {selectedBooking.id}
                    </Text>
                  </Descriptions.Item>
                  <Descriptions.Item label="Check-in">
                    {dayjs(selectedBooking.start_date).format('YYYY-MM-DD')}
                  </Descriptions.Item>
                  <Descriptions.Item label="Check-out">
                    {dayjs(selectedBooking.end_date).format('YYYY-MM-DD')}
                  </Descriptions.Item>
                  <Descriptions.Item label="Duration">
                    {selectedBooking.total_days} {selectedBooking.total_days === 1 ? 'night' : 'nights'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Booking Type">
                    <Tag color={selectedBooking.booking_type === 'investor' ? 'blue' : 'green'}>
                      {selectedBooking.booking_type === 'investor' ? 'Investor' : 'Public'}
                    </Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label="Daily Rate">
                    ${parseFloat(selectedBooking.daily_rate || '0').toFixed(2)}
                  </Descriptions.Item>
                  <Descriptions.Item label="Total Cost">
                    <span className="font-semibold text-lg">
                      ${parseFloat(selectedBooking.total_cost || '0').toFixed(2)}
                    </span>
                  </Descriptions.Item>
                  <Descriptions.Item label="Status" span={2}>
                    <Tag
                      color={
                        selectedBooking.status === 'active'
                          ? 'blue'
                          : selectedBooking.status === 'completed'
                          ? 'green'
                          : selectedBooking.status === 'cancelled'
                          ? 'red'
                          : 'orange'
                      }
                    >
                      {selectedBooking.status.toUpperCase()}
                    </Tag>
                  </Descriptions.Item>
                  {selectedBooking.tx_hash && (
                    <Descriptions.Item label="Transaction Hash" span={2}>
                      <Text copyable className="font-mono text-xs">
                        {selectedBooking.tx_hash}
                      </Text>
                    </Descriptions.Item>
                  )}
                  <Descriptions.Item label="Booked At" span={2}>
                    {dayjs(selectedBooking.created_at).format('YYYY-MM-DD HH:mm:ss')}
                  </Descriptions.Item>
                </Descriptions>
              </div>
            )}
          </Modal>
        </div>
      </Content>
    </Layout>
  );
};

// 包装组件以提供 App context
const BookingsPageWrapper: React.FC = () => {
  return (
    <App>
      <BookingsPage />
    </App>
  );
};

export default BookingsPageWrapper;

