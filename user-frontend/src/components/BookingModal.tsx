'use client';

import React, { useState } from 'react';
import { Modal, DatePicker, Button, Alert, Space, Spin, App } from 'antd';
import { CalendarOutlined } from '@ant-design/icons';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import dayjs, { Dayjs } from 'dayjs';

const { RangePicker } = DatePicker;

// BookingCalendar ABI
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
    "name": "isRangeAvailable",
    "inputs": [
      { "name": "propertyId", "type": "uint256" },
      { "name": "dayStart", "type": "uint32" },
      { "name": "dayEnd", "type": "uint32" }
    ],
    "outputs": [{ "name": "", "type": "bool" }],
    "stateMutability": "view"
  }
] as const;

const BOOKING_CALENDAR_ADDRESS = process.env.NEXT_PUBLIC_BOOKING_CALENDAR_ADDRESS as `0x${string}`;

interface BookingModalProps {
  visible: boolean;
  onClose: () => void;
  propertyId: number;
  propertyTokenId: number;
  propertyName: string;
  userShares: number;
}

// 将日期转换为 dayIndex（从 Unix epoch 开始的天数）
const dateToDayIndex = (date: Dayjs): number => {
  return Math.floor(date.valueOf() / (1000 * 60 * 60 * 24));
};

export const BookingModal: React.FC<BookingModalProps> = ({
  visible,
  onClose,
  propertyId,
  propertyTokenId,
  propertyName,
  userShares,
}) => {
  const { message } = App.useApp();
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [booking, setBooking] = useState(false);

  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isSuccess: isConfirmed } = useWaitForTransactionReceipt({ hash });

  // 处理预订
  const handleBook = async () => {
    if (!dateRange) {
      message.error('Please select check-in and check-out dates');
      return;
    }

    const [checkIn, checkOut] = dateRange;
    const dayStart = dateToDayIndex(checkIn);
    const dayEnd = dateToDayIndex(checkOut);

    try {
      setBooking(true);
      message.loading({ content: 'Booking property...', key: 'book' });

      await writeContract({
        address: BOOKING_CALENDAR_ADDRESS,
        abi: BOOKING_CALENDAR_ABI,
        functionName: 'bookInvestor',
        args: [BigInt(propertyTokenId), dayStart, dayEnd],
      });

      message.success({ content: 'Booking transaction submitted!', key: 'book' });
    } catch (error: any) {
      console.error('❌ Booking failed:', error);
      message.error({ content: error.message || 'Booking failed', key: 'book' });
      setBooking(false);
    }
  };

  // 监听交易确认
  React.useEffect(() => {
    if (isConfirmed) {
      message.success('Booking confirmed! Check "My Bookings" page.');
      setBooking(false);
      setDateRange(null);
      onClose();
    }
  }, [isConfirmed]);

  // 禁用过去的日期
  const disabledDate = (current: Dayjs) => {
    return current && current < dayjs().startOf('day');
  };

  return (
    <Modal
      title={
        <Space>
          <CalendarOutlined />
          <span>Book Property</span>
        </Space>
      }
      open={visible}
      onCancel={onClose}
      footer={[
        <Button key="cancel" onClick={onClose} disabled={booking}>
          Cancel
        </Button>,
        <Button
          key="book"
          type="primary"
          onClick={handleBook}
          loading={booking || isPending}
          disabled={!dateRange}
        >
          {booking || isPending ? 'Booking...' : 'Confirm Booking'}
        </Button>,
      ]}
      width={600}
    >
      <div className="space-y-4">
        {/* 房产信息 */}
        <Alert
          message={`Booking: ${propertyName}`}
          description={`You own ${userShares} shares of this property. As an investor, you can book for FREE!`}
          type="info"
          showIcon
        />

        {/* 日期选择 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Select Dates
          </label>
          <RangePicker
            style={{ width: '100%' }}
            size="large"
            format="YYYY-MM-DD"
            disabledDate={disabledDate}
            value={dateRange}
            onChange={(dates) => setDateRange(dates as [Dayjs, Dayjs] | null)}
            placeholder={['Check-in', 'Check-out']}
          />
        </div>

        {/* 预订详情 */}
        {dateRange && (
          <div className="bg-gray-50 p-4 rounded-lg">
            <h4 className="font-semibold mb-2">Booking Details</h4>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Check-in:</span>
                <span className="font-medium">{dateRange[0].format('YYYY-MM-DD')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Check-out:</span>
                <span className="font-medium">{dateRange[1].format('YYYY-MM-DD')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Duration:</span>
                <span className="font-medium">
                  {dateRange[1].diff(dateRange[0], 'day') + 1} nights
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t">
                <span className="text-gray-600">Total Cost:</span>
                <span className="font-bold text-green-600 text-lg">FREE (Investor Benefit)</span>
              </div>
            </div>
          </div>
        )}

        {/* 提示 */}
        <Alert
          message="Investor Priority Booking"
          description="As a shareholder, you have priority access to book this property. The booking will be recorded on-chain and cannot be tampered with."
          type="success"
          showIcon
        />
      </div>
    </Modal>
  );
};

