'use client';

import React, { useState } from 'react';
import { Layout, Card, Button, Space, Alert, Descriptions, Spin } from 'antd';
import { CheckCircleOutlined, CloseCircleOutlined, ReloadOutlined } from '@ant-design/icons';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';

const { Header, Content } = Layout;

export default function TestSupabasePage() {
  const [testing, setTesting] = useState(false);
  const [results, setResults] = useState<any>(null);

  const runTests = async () => {
    setTesting(true);
    const testResults: any = {
      connection: { status: 'pending', message: '' },
      kycApplicationsTable: { status: 'pending', message: '', count: 0 },
      kycRegistryTable: { status: 'pending', message: '', count: 0 },
    };

    try {
      // Test 1: Connection
      const { data: connectionData, error: connectionError } = await supabase
        .from('kyc_applications')
        .select('count', { count: 'exact', head: true });

      if (connectionError) {
        testResults.connection = {
          status: 'error',
          message: connectionError.message,
          code: connectionError.code,
        };
      } else {
        testResults.connection = {
          status: 'success',
          message: 'Successfully connected to Supabase',
        };
      }

      // Test 2: kyc_applications table
      try {
        const { data, error, count } = await supabase
          .from('kyc_applications')
          .select('*', { count: 'exact' })
          .limit(1);

        if (error) {
          testResults.kycApplicationsTable = {
            status: 'error',
            message: error.message,
            code: error.code,
            hint: error.hint,
          };
        } else {
          testResults.kycApplicationsTable = {
            status: 'success',
            message: 'Table exists and is accessible',
            count: count || 0,
          };
        }
      } catch (err: any) {
        testResults.kycApplicationsTable = {
          status: 'error',
          message: err.message,
        };
      }

      // Test 3: kyc_registry table
      try {
        const { data, error, count } = await supabase
          .from('kyc_registry')
          .select('*', { count: 'exact' })
          .limit(1);

        if (error) {
          testResults.kycRegistryTable = {
            status: 'error',
            message: error.message,
            code: error.code,
            hint: error.hint,
          };
        } else {
          testResults.kycRegistryTable = {
            status: 'success',
            message: 'Table exists and is accessible',
            count: count || 0,
          };
        }
      } catch (err: any) {
        testResults.kycRegistryTable = {
          status: 'error',
          message: err.message,
        };
      }
    } catch (error: any) {
      testResults.connection = {
        status: 'error',
        message: error.message,
      };
    }

    setResults(testResults);
    setTesting(false);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <CheckCircleOutlined style={{ color: '#52c41a', fontSize: 24 }} />;
      case 'error':
        return <CloseCircleOutlined style={{ color: '#ff4d4f', fontSize: 24 }} />;
      default:
        return <Spin />;
    }
  };

  return (
    <Layout className="min-h-screen bg-gray-50">
      <Header className="bg-white shadow-sm" style={{ padding: '0 24px', height: 64 }}>
        <div className="max-w-7xl mx-auto flex items-center justify-between h-full">
          <Link href="/" className="text-xl font-bold text-gray-900">
            PalmChain - Supabase Test
          </Link>
          <Link href="/">
            <Button>Back to Home</Button>
          </Link>
        </div>
      </Header>

      <Content style={{ padding: '48px 24px', marginTop: 64 }}>
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Supabase Connection Test</h1>
            <p className="text-gray-600">
              Test your Supabase database connection and table setup
            </p>
          </div>

          <Card className="mb-6">
            <Space direction="vertical" size="large" style={{ width: '100%' }}>
              <Alert
                message="Environment Variables"
                description={
                  <Descriptions column={1} size="small">
                    <Descriptions.Item label="SUPABASE_URL">
                      {process.env.NEXT_PUBLIC_SUPABASE_URL ? '✅ Set' : '❌ Not Set'}
                    </Descriptions.Item>
                    <Descriptions.Item label="SUPABASE_ANON_KEY">
                      {process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? '✅ Set' : '❌ Not Set'}
                    </Descriptions.Item>
                  </Descriptions>
                }
                type="info"
              />

              <Button
                type="primary"
                size="large"
                icon={<ReloadOutlined />}
                onClick={runTests}
                loading={testing}
                block
              >
                Run Tests
              </Button>
            </Space>
          </Card>

          {results && (
            <Space direction="vertical" size="large" style={{ width: '100%' }}>
              {/* Connection Test */}
              <Card
                title={
                  <Space>
                    {getStatusIcon(results.connection.status)}
                    <span>1. Supabase Connection</span>
                  </Space>
                }
              >
                {results.connection.status === 'success' ? (
                  <Alert message={results.connection.message} type="success" showIcon />
                ) : (
                  <Alert
                    message="Connection Failed"
                    description={
                      <div>
                        <p><strong>Error:</strong> {results.connection.message}</p>
                        {results.connection.code && <p><strong>Code:</strong> {results.connection.code}</p>}
                      </div>
                    }
                    type="error"
                    showIcon
                  />
                )}
              </Card>

              {/* kyc_applications Table Test */}
              <Card
                title={
                  <Space>
                    {getStatusIcon(results.kycApplicationsTable.status)}
                    <span>2. kyc_applications Table</span>
                  </Space>
                }
              >
                {results.kycApplicationsTable.status === 'success' ? (
                  <Alert
                    message={results.kycApplicationsTable.message}
                    description={`Row count: ${results.kycApplicationsTable.count}`}
                    type="success"
                    showIcon
                  />
                ) : (
                  <Alert
                    message="Table Error"
                    description={
                      <div>
                        <p><strong>Error:</strong> {results.kycApplicationsTable.message}</p>
                        {results.kycApplicationsTable.code && (
                          <p><strong>Code:</strong> {results.kycApplicationsTable.code}</p>
                        )}
                        {results.kycApplicationsTable.hint && (
                          <p><strong>Hint:</strong> {results.kycApplicationsTable.hint}</p>
                        )}
                        {results.kycApplicationsTable.code === 'PGRST116' && (
                          <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded">
                            <p className="font-bold text-yellow-800">⚠️ Table does not exist!</p>
                            <p className="text-yellow-700 mt-2">
                              Please run the SQL script in Supabase SQL Editor:
                            </p>
                            <ol className="list-decimal ml-6 mt-2 text-yellow-700">
                              <li>Open Supabase Dashboard</li>
                              <li>Go to SQL Editor</li>
                              <li>Run the script from <code>database/create-kyc-tables-simple.sql</code></li>
                            </ol>
                          </div>
                        )}
                      </div>
                    }
                    type="error"
                    showIcon
                  />
                )}
              </Card>

              {/* kyc_registry Table Test */}
              <Card
                title={
                  <Space>
                    {getStatusIcon(results.kycRegistryTable.status)}
                    <span>3. kyc_registry Table</span>
                  </Space>
                }
              >
                {results.kycRegistryTable.status === 'success' ? (
                  <Alert
                    message={results.kycRegistryTable.message}
                    description={`Row count: ${results.kycRegistryTable.count}`}
                    type="success"
                    showIcon
                  />
                ) : (
                  <Alert
                    message="Table Error"
                    description={
                      <div>
                        <p><strong>Error:</strong> {results.kycRegistryTable.message}</p>
                        {results.kycRegistryTable.code && (
                          <p><strong>Code:</strong> {results.kycRegistryTable.code}</p>
                        )}
                        {results.kycRegistryTable.hint && (
                          <p><strong>Hint:</strong> {results.kycRegistryTable.hint}</p>
                        )}
                      </div>
                    }
                    type="error"
                    showIcon
                  />
                )}
              </Card>

              {/* Summary */}
              {results.connection.status === 'success' &&
               results.kycApplicationsTable.status === 'success' &&
               results.kycRegistryTable.status === 'success' && (
                <Alert
                  message="✅ All Tests Passed!"
                  description="Your Supabase database is properly configured and ready to use."
                  type="success"
                  showIcon
                  action={
                    <Link href="/kyc">
                      <Button type="primary">Go to KYC Application</Button>
                    </Link>
                  }
                />
              )}
            </Space>
          )}
        </div>
      </Content>
    </Layout>
  );
}

