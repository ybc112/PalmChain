'use client';

import React, { useState, useEffect } from 'react';
import {
  Layout,
  Card,
  Button,
  Space,
  Tag,
  Alert,
  Descriptions,
  Timeline,
  Spin,
  Empty,
  Result,
  App,
} from 'antd';
import {
  HomeOutlined,
  WalletOutlined,
  ArrowLeftOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  FileTextOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { useAccount, useConnect } from 'wagmi';
import { injected } from 'wagmi/connectors';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AppHeader from '@/components/AppHeader';

const { Header, Content } = Layout;

export default function KYCStatusPage() {
  const [loading, setLoading] = useState(true);
  const [application, setApplication] = useState<any>(null);
  const [onChainStatus, setOnChainStatus] = useState<boolean | null>(null);

  const { address, isConnected } = useAccount();
  const { connect } = useConnect();
  const router = useRouter();

  useEffect(() => {
    if (isConnected && address) {
      loadKYCStatus();
    } else {
      setLoading(false);
    }
  }, [isConnected, address]);

  const loadKYCStatus = async () => {
    if (!address) return;

    setLoading(true);
    try {
      // Load application from database
      const { data, error } = await supabase
        .from('kyc_applications')
        .select('*')
        .eq('user_address', address)
        .order('submitted_at', { ascending: false })
        .limit(1)
        .single();

      if (data) {
        setApplication(data);
      }

      // Check on-chain KYC status
      try {
        const { ethers } = await import('ethers');
        const provider = new ethers.BrowserProvider(window.ethereum);
        const KYC_REGISTRY_ADDRESS = process.env.NEXT_PUBLIC_KYC_REGISTRY_ADDRESS as string;

        const kycContract = new ethers.Contract(
          KYC_REGISTRY_ADDRESS,
          [
            {
              type: 'function',
              name: 'isKYC',
              inputs: [{ name: 'account', type: 'address' }],
              outputs: [{ name: '', type: 'bool' }],
              stateMutability: 'view',
            },
          ],
          provider
        );

        const isKYC = await kycContract.isKYC(address);
        setOnChainStatus(isKYC);
      } catch (error) {
        console.error('Failed to check on-chain KYC status:', error);
      }
    } catch (error) {
      console.error('Failed to load KYC status:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved':
        return 'green';
      case 'rejected':
        return 'red';
      case 'under_review':
        return 'blue';
      case 'pending':
        return 'orange';
      default:
        return 'default';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'approved':
        return <CheckCircleOutlined />;
      case 'rejected':
        return <CloseCircleOutlined />;
      case 'under_review':
        return <FileTextOutlined />;
      case 'pending':
        return <ClockCircleOutlined />;
      default:
        return <ClockCircleOutlined />;
    }
  };

  if (!isConnected) {
    return (
      <Layout className="min-h-screen">
        <AppHeader />

        <Content style={{ padding: '48px 24px', marginTop: 64 }}>
          <div className="max-w-4xl mx-auto">
            <Card>
              <div className="text-center py-12">
                <WalletOutlined className="text-6xl text-gray-400 mb-4" />
                <h2 className="text-2xl font-bold text-gray-900 mb-4">Connect Your Wallet</h2>
                <p className="text-gray-600 mb-6">
                  Please connect your wallet to check your KYC status
                </p>
                <Button
                  type="primary"
                  size="large"
                  icon={<WalletOutlined />}
                  onClick={() => connect({ connector: injected() })}
                >
                  Connect Wallet
                </Button>
              </div>
            </Card>
          </div>
        </Content>
      </Layout>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spin size="large" tip="Loading KYC status..." />
      </div>
    );
  }

  return (
    <Layout className="min-h-screen bg-gray-50">
      <AppHeader />

      <Content style={{ padding: '48px 24px', marginTop: 64 }}>
        <div className="max-w-4xl mx-auto">
          <div className="mb-8 flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">KYC Status</h1>
              <p className="text-gray-600">
                View your KYC verification status and application details
              </p>
            </div>
            <Button
              icon={<ReloadOutlined />}
              onClick={loadKYCStatus}
              size="large"
            >
              Refresh
            </Button>
          </div>

          {!application ? (
            <Card>
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  <div>
                    <p className="text-gray-600 mb-4">You haven't submitted a KYC application yet</p>
                    <Link href="/kyc">
                      <Button type="primary" size="large">
                        Submit KYC Application
                      </Button>
                    </Link>
                  </div>
                }
              />
            </Card>
          ) : (
            <Space direction="vertical" size="large" style={{ width: '100%' }}>
              {/* Status Overview */}
              <Card>
                <div className="text-center py-6">
                  <div className="text-6xl mb-4">
                    {application.status === 'approved' ? '✅' : 
                     application.status === 'rejected' ? '❌' : 
                     application.status === 'under_review' ? '🔍' : '⏳'}
                  </div>
                  <h2 className="text-2xl font-bold text-gray-900 mb-2">
                    {application.status === 'approved' ? 'KYC Approved' :
                     application.status === 'rejected' ? 'KYC Rejected' :
                     application.status === 'under_review' ? 'Under Review' :
                     'Pending Review'}
                  </h2>
                  <Tag
                    color={getStatusColor(application.status)}
                    icon={getStatusIcon(application.status)}
                    className="text-lg px-4 py-1"
                  >
                    {application.status.toUpperCase().replace('_', ' ')}
                  </Tag>
                </div>

                {/* On-chain Status */}
                {onChainStatus !== null && (
                  <Alert
                    message={
                      onChainStatus
                        ? '✅ On-chain KYC Status: Verified'
                        : '⚠️ On-chain KYC Status: Not Verified'
                    }
                    type={onChainStatus ? 'success' : 'warning'}
                    showIcon
                    className="mt-4"
                  />
                )}

                {application.status === 'approved' && (
                  <Alert
                    message="You can now invest in tokenized properties!"
                    description="Your KYC verification is complete. You can now purchase property shares on our platform."
                    type="success"
                    showIcon
                    className="mt-4"
                    action={
                      <Link href="/">
                        <Button type="primary">Browse Properties</Button>
                      </Link>
                    }
                  />
                )}

                {application.status === 'rejected' && application.rejection_reason && (
                  <Alert
                    message="Application Rejected"
                    description={
                      <div>
                        <p className="mb-2"><strong>Reason:</strong> {application.rejection_reason}</p>
                        <p>You can submit a new application with corrected information.</p>
                      </div>
                    }
                    type="error"
                    showIcon
                    className="mt-4"
                    action={
                      <Link href="/kyc">
                        <Button type="primary" danger>Reapply</Button>
                      </Link>
                    }
                  />
                )}

                {(application.status === 'pending' || application.status === 'under_review') && (
                  <Alert
                    message="Application in Progress"
                    description="Our compliance team is reviewing your application. This usually takes 1-3 business days. We'll notify you once the review is complete."
                    type="info"
                    showIcon
                    className="mt-4"
                  />
                )}
              </Card>

              {/* Application Details */}
              <Card title="Application Details">
                <Descriptions column={1} bordered>
                  <Descriptions.Item label="Full Name">
                    {application.full_name || 'N/A'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Email">
                    {application.email || 'N/A'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Phone">
                    {application.phone || 'N/A'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Country">
                    {application.country || 'N/A'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Wallet Address">
                    {application.user_address}
                  </Descriptions.Item>
                  <Descriptions.Item label="Submitted At">
                    {formatDate(application.submitted_at)}
                  </Descriptions.Item>
                  {application.reviewed_at && (
                    <Descriptions.Item label="Reviewed At">
                      {formatDate(application.reviewed_at)}
                    </Descriptions.Item>
                  )}
                  {application.reviewed_by && (
                    <Descriptions.Item label="Reviewed By">
                      {application.reviewed_by}
                    </Descriptions.Item>
                  )}
                </Descriptions>
              </Card>

              {/* Timeline */}
              <Card title="Application Timeline">
                <Timeline
                  items={[
                    {
                      color: 'green',
                      children: (
                        <div>
                          <p className="font-semibold">Application Submitted</p>
                          <p className="text-sm text-gray-600">{formatDate(application.submitted_at)}</p>
                        </div>
                      ),
                    },
                    application.status === 'under_review' || application.status === 'approved' || application.status === 'rejected'
                      ? {
                          color: application.status === 'under_review' ? 'blue' : application.status === 'approved' ? 'green' : 'red',
                          children: (
                            <div>
                              <p className="font-semibold">
                                {application.status === 'under_review' ? 'Under Review' : 
                                 application.status === 'approved' ? 'Approved' : 'Rejected'}
                              </p>
                              {application.reviewed_at && (
                                <p className="text-sm text-gray-600">{formatDate(application.reviewed_at)}</p>
                              )}
                            </div>
                          ),
                        }
                      : {
                          color: 'gray',
                          children: (
                            <div>
                              <p className="font-semibold text-gray-400">Pending Review</p>
                              <p className="text-sm text-gray-400">Waiting for compliance team</p>
                            </div>
                          ),
                        },
                  ]}
                />
              </Card>
            </Space>
          )}
        </div>
      </Content>
    </Layout>
  );
}

