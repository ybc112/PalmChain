'use client';

import React, { useState, useEffect } from 'react';
import {
  Layout,
  Card,
  Button,
  Space,
  Tag,
  Progress,
  Row,
  Col,
  Statistic,
  Image,
  Descriptions,
  InputNumber,
  Modal,
  Spin,
  Alert,
  Divider,
  Carousel,
  App,
} from 'antd';
import {
  HomeOutlined,
  WalletOutlined,
  EnvironmentOutlined,
  RiseOutlined,
  DollarOutlined,
  TeamOutlined,
  ArrowLeftOutlined,
  ShoppingCartOutlined,
  CheckCircleOutlined,
  CalendarOutlined,
} from '@ant-design/icons';
import { supabase } from '@/lib/supabase';
import { useAccount, useConnect, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { injected } from 'wagmi/connectors';
import { parseEther } from 'viem';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { OFFERING_MANAGER_ABI, ERC20_ABI } from '@/lib/contracts/property-abi';
import { BookingModal } from '@/components/BookingModal';

const { Header, Content } = Layout;

const OFFERING_MANAGER_ADDRESS = process.env.NEXT_PUBLIC_OFFERING_MANAGER_ADDRESS as `0x${string}`;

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
  quoteToken: string;
  startTime: number;
  endTime: number;
  minPerTx: number;
  maxPerWallet: number;
}

export default function PropertyDetailPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const propertyId = params.id as string;
  const autoAction = searchParams.get('action');

  const [property, setProperty] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);
  const [buyModalVisible, setBuyModalVisible] = useState(false);
  const [bookingModalVisible, setBookingModalVisible] = useState(false);
  const [shareAmount, setShareAmount] = useState(1);
  const [purchasing, setPurchasing] = useState(false);
  const [onChainData, setOnChainData] = useState<{
    pricePerShare: bigint;
    quoteToken: string;
    decimals: number;
    priceFormatted: string;
    isKYC: boolean;
    userPurchased: bigint;
  } | null>(null);
  const [loadingChainData, setLoadingChainData] = useState(false);

  const { address, isConnected } = useAccount();
  const { connect } = useConnect();
  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isSuccess: isConfirmed } = useWaitForTransactionReceipt({ hash });

  const { message } = App.useApp();

  // Load property details
  useEffect(() => {
    if (propertyId) {
      loadPropertyDetails();
    }
  }, [propertyId]);

  // Auto-open buy modal
  useEffect(() => {
    if (autoAction === 'buy' && property) {
      setBuyModalVisible(true);
    }
  }, [autoAction, property]);

  // Load on-chain data when property and address are available
  useEffect(() => {
    console.log('🔍 useEffect triggered for loadOnChainData:', {
      hasProperty: !!property,
      propertyTokenId: property?.property_token_id,
      hasAddress: !!address,
      isConnected,
    });

    if (property && property.property_token_id && address && isConnected) {
      console.log('✅ Conditions met, loading on-chain data...');
      loadOnChainData();
    } else {
      console.warn('⚠️ Conditions not met for loading on-chain data:', {
        property: !!property,
        property_token_id: property?.property_token_id,
        address,
        isConnected,
      });
    }
  }, [property, address, isConnected]);

  // Watch transaction confirmation
  useEffect(() => {
    if (isConfirmed) {
      message.success('Purchase successful! Shares have been transferred to your wallet.');
      setBuyModalVisible(false);
      setPurchasing(false);
      loadPropertyDetails();
      if (property && property.property_token_id && address) {
        loadOnChainData();
      }
    }
  }, [isConfirmed]);

  const loadPropertyDetails = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('properties')
        .select('*')
        .eq('id', propertyId)
        .single();

      if (error) throw error;

      const prop: Property = {
        id: data.id,
        name: data.name,
        description: data.description,
        location: data.location,
        totalShares: data.total_shares ?? 0,
        soldShares: data.sold_shares ?? 0,
        pricePerShare: String(data.price_per_share ?? '0'),
        images: data.images ?? [],
        status: data.status,
        expected_return_pct: data.expected_return_pct ?? 8,
        property_token_id: data.property_token_id,
        quoteToken: data.quote_token ?? '',
        startTime: data.start_time ?? 0,
        endTime: data.end_time ?? 0,
        minPerTx: data.min_per_tx ?? 1,
        maxPerWallet: data.max_per_wallet ?? 1000,
      };

      setProperty(prop);
    } catch (error) {
      console.error('Failed to load property:', error);
      message.error('Failed to load property details');
    } finally {
      setLoading(false);
    }
  };

  // Load on-chain data (offering config, KYC status, user purchased amount)
  const loadOnChainData = async () => {
    if (!property || !property.property_token_id || !address) return;

    setLoadingChainData(true);
    try {
      const { ethers } = await import('ethers');
      const provider = new ethers.BrowserProvider(window.ethereum);

      // 0. Check KYC status first (independent of offering status)
      const kycRegistryAddress = process.env.NEXT_PUBLIC_KYC_REGISTRY_ADDRESS as `0x${string}`;
      const kycContract = new ethers.Contract(
        kycRegistryAddress,
        [{ type: 'function', name: 'isKYC', inputs: [{ name: 'account', type: 'address' }], outputs: [{ name: '', type: 'bool' }], stateMutability: 'view' }],
        provider
      );
      const isKYC = await kycContract.isKYC(address);

      // 1. Read offering config from chain
      const offeringContract = new ethers.Contract(
        OFFERING_MANAGER_ADDRESS,
        OFFERING_MANAGER_ABI,
        provider
      );

      const offering = await offeringContract.offerings(property.property_token_id);
      const pricePerShareBigInt = offering.pricePerShare;
      const quoteTokenAddress = offering.quoteToken;
      const isActive = offering.active;

      // Check if offering is configured
      if (quoteTokenAddress === ethers.ZeroAddress || !isActive) {
        console.warn('⚠️ Offering not configured for this property');
        message.warning('This property offering is not yet configured or not active');

        // Populate KYC independently so UI does not show false "KYC Required"
        setOnChainData({
          pricePerShare: 0n,
          quoteToken: ethers.ZeroAddress,
          decimals: 6, // Default to USDC decimals
          priceFormatted: property.pricePerShare || '0',
          isKYC,
          userPurchased: 0n,
        });
        setLoadingChainData(false);
        return;
      }

      // 2. Read quote token decimals
      const quoteTokenContract = new ethers.Contract(
        quoteTokenAddress,
        ERC20_ABI,
        provider
      );
      const decimals = await quoteTokenContract.decimals();


      // 4. Read user's purchased amount
      const userPurchased = await offeringContract.purchased(property.property_token_id, address);

      // 5. Format price for display
      const priceFormatted = ethers.formatUnits(pricePerShareBigInt, decimals);

      setOnChainData({
        pricePerShare: pricePerShareBigInt,
        quoteToken: quoteTokenAddress,
        decimals: Number(decimals),
        priceFormatted,
        isKYC,
        userPurchased,
      });

      console.log('📊 On-chain data loaded:', {
        pricePerShare: pricePerShareBigInt.toString(),
        priceFormatted,
        decimals,
        isKYC,
        userPurchased: userPurchased.toString(),
      });

    } catch (error) {
      console.error('❌ Failed to load on-chain data:', error);
      message.error('Failed to load on-chain data. Please refresh the page.');

      // Set minimal fallback data
      setOnChainData({
        pricePerShare: 0n,
        quoteToken: '0x0000000000000000000000000000000000000000',
        decimals: 6,
        priceFormatted: property.pricePerShare || '0',
        isKYC: false,
        userPurchased: 0n,
      });
    } finally {
      setLoadingChainData(false);
    }
  };

  const handleBuyShares = async () => {
    if (!isConnected || !address) {
      message.error('Please connect your wallet first');
      connect({ connector: injected() });
      return;
    }

    if (!property || !onChainData) {
      message.error('Property data not loaded. Please refresh the page.');
      return;
    }

    // Check if offering is configured
    const { ethers } = await import('ethers');
    if (onChainData.quoteToken === ethers.ZeroAddress || onChainData.pricePerShare === 0n) {
      message.error('This property offering is not yet configured. Please contact the administrator.');
      return;
    }

    // Check KYC status
    if (!onChainData.isKYC) {
      message.error('You must complete KYC verification before purchasing shares');
      return;
    }

    setPurchasing(true);
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();

      // Calculate total cost using on-chain price (already in wei)
      const totalCost = onChainData.pricePerShare * BigInt(shareAmount);

      console.log('💰 Purchase details:', {
        shareAmount,
        pricePerShare: onChainData.pricePerShare.toString(),
        totalCost: totalCost.toString(),
        decimals: onChainData.decimals,
        totalCostFormatted: ethers.formatUnits(totalCost, onChainData.decimals),
      });

      // Create quote token contract instance
      const quoteTokenContract = new ethers.Contract(
        onChainData.quoteToken,
        ERC20_ABI,
        signer
      );

      // 1. Check user balance
      const balance = await quoteTokenContract.balanceOf(address);
      console.log('💵 User balance:', ethers.formatUnits(balance, onChainData.decimals));

      if (balance < totalCost) {
        message.error(`Insufficient balance. You need ${ethers.formatUnits(totalCost, onChainData.decimals)} tokens.`);
        setPurchasing(false);
        return;
      }

      // 2. Check current allowance
      const allowance = await quoteTokenContract.allowance(address, OFFERING_MANAGER_ADDRESS);
      console.log('✅ Current allowance:', ethers.formatUnits(allowance, onChainData.decimals));

      // 3. Approve if needed
      if (allowance < totalCost) {
        message.info('Step 1/2: Approving tokens...');
        console.log('🔑 Requesting approval for:', ethers.formatUnits(totalCost, onChainData.decimals));

        const approveTx = await quoteTokenContract.approve(OFFERING_MANAGER_ADDRESS, totalCost);
        message.loading({ content: 'Waiting for approval confirmation...', key: 'approval' });

        const approveReceipt = await approveTx.wait();
        console.log('✅ Approval confirmed:', approveReceipt.hash);
        message.success({ content: 'Tokens approved successfully!', key: 'approval' });
      } else {
        console.log('✅ Sufficient allowance already exists');
      }

      // 4. Call buy function
      message.info('Step 2/2: Processing purchase...');
      console.log('🛒 Calling buy function:', {
        propertyId: property.property_token_id,
        shareAmount,
      });

      await writeContract({
        address: OFFERING_MANAGER_ADDRESS,
        abi: OFFERING_MANAGER_ABI,
        functionName: 'buy',
        args: [BigInt(property.property_token_id), BigInt(shareAmount)],
      });

      message.loading({ content: 'Transaction submitted. Waiting for confirmation...', key: 'purchase' });

    } catch (error: any) {
      console.error('❌ Purchase failed:', error);

      // Parse error message
      let errorMessage = 'Purchase failed';
      if (error.message) {
        if (error.message.includes('KYC required')) {
          errorMessage = 'KYC verification required';
        } else if (error.message.includes('inactive')) {
          errorMessage = 'This offering is not active';
        } else if (error.message.includes('not in window')) {
          errorMessage = 'Offering is not currently open';
        } else if (error.message.includes('below min')) {
          errorMessage = `Minimum purchase is ${property.minPerTx} shares`;
        } else if (error.message.includes('exceeds max')) {
          errorMessage = `Maximum purchase limit exceeded`;
        } else if (error.message.includes('user rejected')) {
          errorMessage = 'Transaction rejected by user';
        } else {
          errorMessage = error.message.slice(0, 100);
        }
      }

      message.error(errorMessage);
      setPurchasing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }

  if (!property) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Alert
          message="Property Not Found"
          description="The requested property does not exist."
          type="error"
          showIcon
        />
      </div>
    );
  }

  const progressPercent = Math.round((property.soldShares / property.totalShares) * 100);
  const availableShares = property.totalShares - property.soldShares;

  return (
    <Layout className="min-h-screen">
      {/* Header */}
      <Header className="bg-white shadow-sm" style={{ padding: '0 24px', height: 64 }}>
        <div className="max-w-7xl mx-auto flex items-center justify-between h-full">
          <Link href="/" className="flex items-center space-x-2">
            <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg flex items-center justify-center">
              <HomeOutlined className="text-white text-xl" />
            </div>
            <div>
              <div className="font-bold text-xl text-gray-900">PalmChain</div>
            </div>
          </Link>

          <Space>
            <Link href="/">
              <Button icon={<ArrowLeftOutlined />}>Back to Marketplace</Button>
            </Link>
            {isConnected && address ? (
              <Button type="default" icon={<WalletOutlined />}>
                {address.slice(0, 6)}...{address.slice(-4)}
              </Button>
            ) : (
              <Button
                type="primary"
                icon={<WalletOutlined />}
                onClick={() => connect({ connector: injected() })}
              >
                Connect Wallet
              </Button>
            )}
          </Space>
        </div>
      </Header>

      <Content style={{ padding: '24px' }}>
        <div className="max-w-7xl mx-auto">
          <Row gutter={[24, 24]}>
            {/* Left: Images */}
            <Col xs={24} lg={14}>
              <Card>
                {property.images && property.images.length > 0 ? (
                  <Carousel autoplay>
                    {property.images.map((img, index) => {
                      // ✅ 使用 base64 SVG 占位符
                      const placeholderImage = 'data:image/svg+xml;base64,' + btoa(`
                        <svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">
                          <rect fill="#e5e7eb" width="800" height="600"/>
                          <text fill="#9ca3af" x="50%" y="50%" text-anchor="middle" dy=".3em" font-family="Arial, sans-serif" font-size="24">Image Unavailable</text>
                        </svg>
                      `);

                      const imageUrl = img.startsWith('ipfs://')
                        ? `https://gateway.pinata.cloud/ipfs/${img.replace('ipfs://', '')}`
                        : img;
                      return (
                        <div key={index}>
                          <div className="h-96 overflow-hidden rounded-lg">
                            <img
                              src={imageUrl}
                              alt={`${property.name} - ${index + 1}`}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = placeholderImage;
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </Carousel>
                ) : (
                  <div className="h-96 flex items-center justify-center bg-gray-100 rounded-lg">
                    <span className="text-gray-400">No images available</span>
                  </div>
                )}

                <Divider />

                <div>
                  <h3 className="text-xl font-bold mb-4">Property Description</h3>
                  <p className="text-gray-700 whitespace-pre-wrap">
                    {property.description || 'No description available.'}
                  </p>
                </div>
              </Card>
            </Col>

            {/* Right: Details and Purchase */}
            <Col xs={24} lg={10}>
              <Card>
                <div className="mb-4">
                  <Tag color="green" icon={<CheckCircleOutlined />}>
                    {property.status.toUpperCase()}
                  </Tag>
                </div>

                <h1 className="text-3xl font-bold text-gray-900 mb-2">{property.name}</h1>

                <div className="flex items-center text-gray-600 mb-4">
                  <EnvironmentOutlined className="mr-2" />
                  <span className="text-lg">{property.location}</span>
                </div>

                <Divider />

                {/* Price and Stats */}
                <Row gutter={[16, 16]}>
                  <Col span={12}>
                    <Statistic
                      title="Price per Share"
                      value={onChainData ? onChainData.priceFormatted : property.pricePerShare}
                      prefix="$"
                      valueStyle={{ color: '#22c55e', fontSize: '32px' }}
                      loading={loadingChainData}
                    />
                    {!isConnected && (
                      <div className="text-xs text-gray-500 mt-1">
                        Connect wallet for live price
                      </div>
                    )}
                  </Col>
                  <Col span={12}>
                    <Statistic
                      title="Expected Return"
                      value={property.expected_return_pct}
                      suffix="%"
                      prefix={<RiseOutlined />}
                      valueStyle={{ color: '#1890ff', fontSize: '32px' }}
                    />
                  </Col>
                </Row>

                <Divider />

                {/* KYC Status Alert */}
                {isConnected && onChainData && !onChainData.isKYC && (
                  <>
                    <Alert
                      message="KYC Required"
                      description="You must complete KYC verification before purchasing property shares."
                      type="warning"
                      showIcon
                      className="mb-4"
                      action={
                        <Space>
                          <Button
                            type="default"
                            size="small"
                            loading={loadingChainData}
                            onClick={() => {
                              if (property && property.property_token_id && address) {
                                loadOnChainData();
                              }
                            }}
                          >
                            Refresh Status
                          </Button>
                          <Link href="/kyc">
                            <Button type="primary" size="small">
                              Apply Now
                            </Button>
                          </Link>
                        </Space>
                      }
                    />
                  </>
                )}

                {/* Offering Not Configured Alert */}
                {isConnected && onChainData && (onChainData.quoteToken === '0x0000000000000000000000000000000000000000' || onChainData.pricePerShare === 0n) && (
                  <>
                    <Alert
                      message="Offering Not Available"
                      description="This property offering has not been configured yet. Please check back later or contact the administrator."
                      type="error"
                      showIcon
                      className="mb-4"
                      action={
                        <Button
                          type="default"
                          size="small"
                          loading={loadingChainData}
                          onClick={() => {
                            if (property && property.property_token_id && address) {
                              loadOnChainData();
                            }
                          }}
                        >
                          Refresh
                        </Button>
                      }
                    />
                  </>
                )}

                {/* User Purchase Info */}
                {isConnected && onChainData && onChainData.userPurchased > 0n && (
                  <>
                    <Alert
                      message={`You own ${onChainData.userPurchased.toString()} shares of this property`}
                      type="info"
                      showIcon
                      className="mb-4"
                    />
                  </>
                )}

                {/* Progress */}
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-gray-700 font-semibold">Shares Sold</span>
                    <span className="text-gray-900 font-bold">
                      {property.soldShares} / {property.totalShares}
                    </span>
                  </div>
                  <Progress
                    percent={progressPercent}
                    strokeColor="#22c55e"
                    size={12}
                  />
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-sm text-gray-600">{progressPercent}% funded</span>
                    <span className="text-sm text-gray-600">{availableShares} shares remaining</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <Space direction="vertical" style={{ width: '100%' }} size="middle">
                  {/* Buy Button */}
                  <Button
                    type="primary"
                    size="large"
                    block
                    icon={<ShoppingCartOutlined />}
                    onClick={() => setBuyModalVisible(true)}
                    disabled={
                      availableShares === 0 ||
                      (isConnected && onChainData && (
                        onChainData.quoteToken === '0x0000000000000000000000000000000000000000' ||
                        onChainData.pricePerShare === 0n
                      ))
                    }
                  >
                    {availableShares === 0
                      ? 'Sold Out'
                      : isConnected && onChainData && (onChainData.quoteToken === '0x0000000000000000000000000000000000000000' || onChainData.pricePerShare === 0n)
                      ? 'Offering Not Available'
                      : 'Invest Now'}
                  </Button>

                  {/* Book Button - Only show if user owns shares */}
                  {isConnected && onChainData && onChainData.userPurchased > 0n && (
                    <Button
                      size="large"
                      block
                      icon={<CalendarOutlined />}
                      onClick={() => setBookingModalVisible(true)}
                      style={{
                        backgroundColor: '#52c41a',
                        borderColor: '#52c41a',
                        color: 'white',
                      }}
                    >
                      Book Property (FREE for Investors)
                    </Button>
                  )}
                </Space>

                <Divider />

                {/* Key Information */}
                <Descriptions column={1} bordered size="small">
                  <Descriptions.Item label="Total Value">
                    ${(property.totalShares * parseFloat(property.pricePerShare)).toLocaleString()}
                  </Descriptions.Item>
                  <Descriptions.Item label="Min. Purchase">
                    {property.minPerTx} shares
                  </Descriptions.Item>
                  <Descriptions.Item label="Max. per Wallet">
                    {property.maxPerWallet} shares
                  </Descriptions.Item>
                  <Descriptions.Item label="Property ID">
                    #{property.property_token_id}
                  </Descriptions.Item>
                </Descriptions>
              </Card>
            </Col>
          </Row>
        </div>
      </Content>

      {/* Purchase Modal */}
      <Modal
        title="Purchase Property Shares"
        open={buyModalVisible}
        onCancel={() => !purchasing && setBuyModalVisible(false)}
        footer={null}
        width={500}
      >
        <div className="py-4">
          <Alert
            message="Investment Information"
            description="You are about to purchase fractional ownership shares of this property. Please review the details carefully."
            type="info"
            showIcon
            className="mb-4"
          />

          <div className="mb-4">
            <label className="block text-gray-700 font-semibold mb-2">
              Number of Shares
            </label>
            <InputNumber
              min={property.minPerTx}
              max={Math.min(availableShares, property.maxPerWallet)}
              value={shareAmount}
              onChange={(val) => setShareAmount(val || 1)}
              style={{ width: '100%' }}
              size="large"
            />
            <div className="text-sm text-gray-600 mt-1">
              Min: {property.minPerTx} | Max: {Math.min(availableShares, property.maxPerWallet)}
            </div>
          </div>

          <Divider />

          <div className="mb-4">
            <div className="flex items-center justify-between text-lg mb-2">
              <span className="text-gray-700">Price per Share:</span>
              <span className="font-semibold">
                ${onChainData ? onChainData.priceFormatted : property.pricePerShare}
              </span>
            </div>
            <div className="flex items-center justify-between text-xl">
              <span className="text-gray-900 font-bold">Total Amount:</span>
              <span className="text-emerald-600 font-bold">
                ${onChainData
                  ? (parseFloat(onChainData.priceFormatted) * shareAmount).toFixed(2)
                  : (parseFloat(property.pricePerShare) * shareAmount).toFixed(2)
                }
              </span>
            </div>
            {onChainData && (
              <div className="text-xs text-gray-500 mt-2">
                Token: {onChainData.quoteToken.slice(0, 6)}...{onChainData.quoteToken.slice(-4)}
              </div>
            )}
          </div>

          <Button
            type="primary"
            size="large"
            block
            icon={<ShoppingCartOutlined />}
            onClick={handleBuyShares}
            loading={purchasing || isPending}
            disabled={
              !isConnected ||
              !onChainData ||
              (onChainData && !onChainData.isKYC) ||
              (onChainData && (onChainData.quoteToken === '0x0000000000000000000000000000000000000000' || onChainData.pricePerShare === 0n))
            }
          >
            {!isConnected
              ? 'Connect Wallet to Purchase'
              : !onChainData
              ? 'Loading...'
              : onChainData.quoteToken === '0x0000000000000000000000000000000000000000' || onChainData.pricePerShare === 0n
              ? 'Offering Not Available'
              : !onChainData.isKYC
              ? 'KYC Required'
              : 'Confirm Purchase'}
          </Button>

          {hash && (
            <div className="mt-4 text-center text-sm text-gray-600">
              Transaction submitted. Waiting for confirmation...
            </div>
          )}
        </div>
      </Modal>

      {/* Booking Modal */}
      {property && onChainData && (
        <BookingModal
          visible={bookingModalVisible}
          onClose={() => setBookingModalVisible(false)}
          propertyId={property.id}
          propertyTokenId={property.property_token_id || 0}
          propertyName={property.name}
          userShares={Number(onChainData.userPurchased || 0n)}
        />
      )}
    </Layout>
  );
}
