'use client';

import React, { useState, useEffect } from 'react';
import {
  Layout,
  Card,
  Form,
  Input,
  Button,
  Upload,
  Steps,
  Alert,
  Space,
  Select,
  Row,
  Col,
  Spin,
  App,
} from 'antd';
import {
  UserOutlined,
  IdcardOutlined,
  HomeOutlined,
  CameraOutlined,
  UploadOutlined,
  CheckCircleOutlined,
  WalletOutlined,
  ArrowLeftOutlined,
} from '@ant-design/icons';
import { useAccount, useConnect } from 'wagmi';
import { injected } from 'wagmi/connectors';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { UploadFile } from 'antd/es/upload/interface';
import AppHeader from '@/components/AppHeader';

const { Header, Content } = Layout;
const { Option } = Select;
const { TextArea } = Input;

export default function KYCApplicationPage() {
  const { message } = App.useApp(); // 使用App.useApp()获取message
  const [form] = Form.useForm();
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [existingApplication, setExistingApplication] = useState<any>(null);
  const [checkingStatus, setCheckingStatus] = useState(true);

  const { address, isConnected } = useAccount();
  const { connect } = useConnect();
  const router = useRouter();

  // File upload states
  const [idDocFile, setIdDocFile] = useState<UploadFile[]>([]);
  const [addressProofFile, setAddressProofFile] = useState<UploadFile[]>([]);
  const [selfieFile, setSelfieFile] = useState<UploadFile[]>([]);

  // Check existing application
  useEffect(() => {
    if (isConnected && address) {
      checkExistingApplication();
    } else {
      setCheckingStatus(false);
    }
  }, [isConnected, address]);

  const checkExistingApplication = async () => {
    if (!address) return;

    setCheckingStatus(true);
    try {
      const { data, error } = await supabase
        .from('kyc_applications')
        .select('*')
        .eq('user_address', address)
        .order('submitted_at', { ascending: false })
        .limit(1)
        .single();

      if (data) {
        setExistingApplication(data);
        if (data.status === 'approved') {
          message.success('Your KYC is already approved!');
          setTimeout(() => router.push('/kyc/status'), 2000);
        } else if (data.status === 'pending' || data.status === 'under_review') {
          message.info('You already have a pending KYC application');
          setTimeout(() => router.push('/kyc/status'), 2000);
        }
      }
    } catch (error) {
      console.error('Error checking KYC status:', error);
    } finally {
      setCheckingStatus(false);
    }
  };

  // Upload file to Pinata IPFS
  const uploadToPinata = async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append('file', file);

    const pinataMetadata = JSON.stringify({
      name: `KYC_${address}_${file.name}`,
    });
    formData.append('pinataMetadata', pinataMetadata);

    const pinataOptions = JSON.stringify({
      cidVersion: 0,
    });
    formData.append('pinataOptions', pinataOptions);

    const response = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.NEXT_PUBLIC_PINATA_JWT}`,
      },
      body: formData,
    });

    if (!response.ok) {
      throw new Error('Failed to upload to IPFS');
    }

    const result = await response.json();
    return `ipfs://${result.IpfsHash}`;
  };

  // Handle form submission
  const handleSubmit = async (values: any) => {
    if (!isConnected || !address) {
      message.error('Please connect your wallet first');
      return;
    }

    setSubmitting(true);
    try {
      // Upload files to IPFS
      message.loading({ content: 'Uploading documents to IPFS...', key: 'upload' });

      let idDocUrl = '';
      let addressProofUrl = '';
      let selfieUrl = '';

      if (idDocFile.length > 0 && idDocFile[0].originFileObj) {
        idDocUrl = await uploadToPinata(idDocFile[0].originFileObj as File);
      }

      if (addressProofFile.length > 0 && addressProofFile[0].originFileObj) {
        addressProofUrl = await uploadToPinata(addressProofFile[0].originFileObj as File);
      }

      if (selfieFile.length > 0 && selfieFile[0].originFileObj) {
        selfieUrl = await uploadToPinata(selfieFile[0].originFileObj as File);
      }

      message.success({ content: 'Documents uploaded successfully!', key: 'upload' });

      // Submit to database
      message.loading({ content: 'Submitting application...', key: 'submit' });

      const { data, error } = await supabase
        .from('kyc_applications')
        .insert([
          {
            user_address: address,
            full_name: values.fullName,
            email: values.email,
            phone: values.phone,
            country: values.country,
            id_document_url: idDocUrl,
            address_proof_url: addressProofUrl,
            selfie_url: selfieUrl,
            additional_docs: values.additionalInfo ? { notes: values.additionalInfo } : null,
            status: 'pending',
            submitted_at: new Date().toISOString(),
          },
        ])
        .select()
        .single();

      if (error) throw error;

      message.success({ content: 'KYC application submitted successfully!', key: 'submit' });
      
      // Redirect to status page
      setTimeout(() => {
        router.push('/kyc/status');
      }, 2000);

    } catch (error: any) {
      console.error('Failed to submit KYC:', error);
      message.error(error.message || 'Failed to submit KYC application');
    } finally {
      setSubmitting(false);
    }
  };

  const steps = [
    {
      title: 'Personal Info',
      icon: <UserOutlined />,
    },
    {
      title: 'Documents',
      icon: <IdcardOutlined />,
    },
    {
      title: 'Review',
      icon: <CheckCircleOutlined />,
    },
  ];

  if (checkingStatus) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spin size="large" tip="Checking KYC status..." />
      </div>
    );
  }

  if (!isConnected) {
    return (
      <Layout className="min-h-screen">
        <AppHeader />

        <Content style={{ padding: '48px 24px', marginTop: 64 }}>
          <div className="max-w-2xl mx-auto">
            <Card>
              <div className="text-center py-12">
                <WalletOutlined className="text-6xl text-gray-400 mb-4" />
                <h2 className="text-2xl font-bold text-gray-900 mb-4">Connect Your Wallet</h2>
                <p className="text-gray-600 mb-6">
                  Please connect your wallet to submit a KYC application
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

  return (
    <Layout className="min-h-screen bg-gray-50">
      <AppHeader />

      <Content style={{ padding: '48px 24px', marginTop: 64 }}>
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">KYC Verification</h1>
            <p className="text-gray-600">
              Complete your KYC verification to start investing in tokenized real estate
            </p>
          </div>

          <Card>
            <Steps current={currentStep} items={steps} className="mb-8" />

            <Form
              form={form}
              layout="vertical"
              onFinish={handleSubmit}
              disabled={submitting}
            >
              {/* Step 1: Personal Information */}
              {currentStep === 0 && (
                <div>
                  <Alert
                    message="Personal Information"
                    description="Please provide your personal details. All information is encrypted and stored securely."
                    type="info"
                    showIcon
                    className="mb-6"
                  />

                  <Row gutter={16}>
                    <Col span={24}>
                      <Form.Item
                        name="fullName"
                        label="Full Name"
                        rules={[{ required: true, message: 'Please enter your full name' }]}
                      >
                        <Input size="large" placeholder="John Doe" prefix={<UserOutlined />} />
                      </Form.Item>
                    </Col>

                    <Col span={12}>
                      <Form.Item
                        name="email"
                        label="Email Address"
                        rules={[
                          { required: true, message: 'Please enter your email' },
                          { type: 'email', message: 'Please enter a valid email' },
                        ]}
                      >
                        <Input size="large" placeholder="john@example.com" />
                      </Form.Item>
                    </Col>

                    <Col span={12}>
                      <Form.Item
                        name="phone"
                        label="Phone Number"
                        rules={[{ required: true, message: 'Please enter your phone number' }]}
                      >
                        <Input size="large" placeholder="+1 234 567 8900" />
                      </Form.Item>
                    </Col>

                    <Col span={24}>
                      <Form.Item
                        name="country"
                        label="Country of Residence"
                        rules={[{ required: true, message: 'Please select your country' }]}
                      >
                        <Select size="large" placeholder="Select your country" showSearch>
                          <Option value="Vietnam">Vietnam</Option>
                          <Option value="United States">United States</Option>
                          <Option value="United Kingdom">United Kingdom</Option>
                          <Option value="Singapore">Singapore</Option>
                          <Option value="Japan">Japan</Option>
                          <Option value="South Korea">South Korea</Option>
                          <Option value="China">China</Option>
                          <Option value="Thailand">Thailand</Option>
                          <Option value="Malaysia">Malaysia</Option>
                          <Option value="Indonesia">Indonesia</Option>
                          <Option value="Philippines">Philippines</Option>
                          <Option value="Other">Other</Option>
                        </Select>
                      </Form.Item>
                    </Col>
                  </Row>

                  <div className="flex justify-end">
                    <Button type="primary" size="large" onClick={() => setCurrentStep(1)}>
                      Next Step
                    </Button>
                  </div>
                </div>
              )}

              {/* Step 2: Document Upload */}
              {currentStep === 1 && (
                <div>
                  <Alert
                    message="Document Upload"
                    description="Please upload clear photos of your identification documents. Accepted formats: JPG, PNG, PDF (max 10MB each)"
                    type="info"
                    showIcon
                    className="mb-6"
                  />

                  <Space direction="vertical" size="large" style={{ width: '100%' }}>
                    {/* ID Document */}
                    <Card size="small" title={<><IdcardOutlined className="mr-2" />ID Document (Required)</>}>
                      <p className="text-sm text-gray-600 mb-3">
                        Upload a government-issued ID (Passport, Driver's License, or National ID)
                      </p>
                      <Upload
                        fileList={idDocFile}
                        onChange={({ fileList }) => setIdDocFile(fileList)}
                        beforeUpload={() => false}
                        maxCount={1}
                        accept="image/*,.pdf"
                      >
                        <Button icon={<UploadOutlined />}>Select File</Button>
                      </Upload>
                    </Card>

                    {/* Address Proof */}
                    <Card size="small" title={<><HomeOutlined className="mr-2" />Proof of Address (Required)</>}>
                      <p className="text-sm text-gray-600 mb-3">
                        Upload a recent utility bill, bank statement, or government letter (within 3 months)
                      </p>
                      <Upload
                        fileList={addressProofFile}
                        onChange={({ fileList }) => setAddressProofFile(fileList)}
                        beforeUpload={() => false}
                        maxCount={1}
                        accept="image/*,.pdf"
                      >
                        <Button icon={<UploadOutlined />}>Select File</Button>
                      </Upload>
                    </Card>

                    {/* Selfie */}
                    <Card size="small" title={<><CameraOutlined className="mr-2" />Selfie with ID (Required)</>}>
                      <p className="text-sm text-gray-600 mb-3">
                        Take a selfie holding your ID document next to your face
                      </p>
                      <Upload
                        fileList={selfieFile}
                        onChange={({ fileList }) => setSelfieFile(fileList)}
                        beforeUpload={() => false}
                        maxCount={1}
                        accept="image/*"
                      >
                        <Button icon={<UploadOutlined />}>Select File</Button>
                      </Upload>
                    </Card>
                  </Space>

                  <div className="flex justify-between mt-6">
                    <Button size="large" onClick={() => setCurrentStep(0)}>
                      Previous
                    </Button>
                    <Button
                      type="primary"
                      size="large"
                      onClick={() => setCurrentStep(2)}
                      disabled={idDocFile.length === 0 || addressProofFile.length === 0 || selfieFile.length === 0}
                    >
                      Next Step
                    </Button>
                  </div>
                </div>
              )}

              {/* Step 3: Review and Submit */}
              {currentStep === 2 && (
                <div>
                  <Alert
                    message="Review Your Application"
                    description="Please review all information before submitting. You can go back to make changes."
                    type="warning"
                    showIcon
                    className="mb-6"
                  />

                  <Card title="Personal Information" className="mb-4">
                    <p><strong>Full Name:</strong> {form.getFieldValue('fullName')}</p>
                    <p><strong>Email:</strong> {form.getFieldValue('email')}</p>
                    <p><strong>Phone:</strong> {form.getFieldValue('phone')}</p>
                    <p><strong>Country:</strong> {form.getFieldValue('country')}</p>
                    <p><strong>Wallet Address:</strong> {address}</p>
                  </Card>

                  <Card title="Uploaded Documents" className="mb-4">
                    <p>✅ ID Document: {idDocFile[0]?.name}</p>
                    <p>✅ Proof of Address: {addressProofFile[0]?.name}</p>
                    <p>✅ Selfie with ID: {selfieFile[0]?.name}</p>
                  </Card>

                  <Form.Item name="additionalInfo" label="Additional Information (Optional)">
                    <TextArea rows={4} placeholder="Any additional information you'd like to provide..." />
                  </Form.Item>

                  <Alert
                    message="By submitting this application, you agree to our Terms of Service and Privacy Policy"
                    type="info"
                    className="mb-6"
                  />

                  <div className="flex justify-between">
                    <Button size="large" onClick={() => setCurrentStep(1)} disabled={submitting}>
                      Previous
                    </Button>
                    <Button
                      type="primary"
                      size="large"
                      htmlType="submit"
                      loading={submitting}
                      icon={<CheckCircleOutlined />}
                    >
                      Submit Application
                    </Button>
                  </div>
                </div>
              )}
            </Form>
          </Card>
        </div>
      </Content>
    </Layout>
  );
}

