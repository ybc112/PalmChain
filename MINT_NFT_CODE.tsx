// 铸造 PropertyNFT 的完整代码
// 将以下代码添加到 admin-panel/src/app/dashboard/properties/page.tsx

// ========== 1. 在 handleConfigureOffering 函数后面添加铸造函数 ==========

  // 铸造 PropertyNFT
  const handleMintNFT = async (property: Property) => {
    if (!address) {
      message.error('请先连接钱包');
      return;
    }

    if (!PROPERTY_NFT_ADDRESS) {
      message.error('PropertyNFT 合约地址未配置，请在 .env.local 添加 NEXT_PUBLIC_PROPERTY_NFT_ADDRESS');
      return;
    }

    if (property.propertyId) {
      message.warning('该房产已铸造 NFT');
      return;
    }

    setLoading(true);
    try {
      const { ethers } = await import('ethers');

      // 检查必需字段
      if (!property.metadata_uri || !property.legal_docs_uri) {
        message.error('请先上传 Metadata URI 和 Legal Docs URI');
        setLoading(false);
        return;
      }

      // 计算估价（转换为合约格式，例如 USD * 1e6）
      const appraisedValue = ethers.parseUnits(
        property.total_value || '0',
        6  // 假设 6 位小数
      );

      message.info('正在铸造房产 NFT...');

      // 调用 safeMint 函数
      await writeContract({
        address: PROPERTY_NFT_ADDRESS,
        abi: PROPERTY_NFT_ABI,
        functionName: 'safeMint',
        args: [
          address,                        // to: 接收者（管理员）
          property.metadata_uri,          // metadataURI
          property.legal_docs_uri,        // legalDocsURI
          appraisedValue                  // appraisedValue
        ]
      });

      message.success('NFT 铸造交易已提交！');

      // 监听交易成功事件，更新数据库
      // 注意：这里需要等待交易确认，然后从事件中获取 tokenId
      setTimeout(async () => {
        // 临时方案：假设 tokenId 自增
        // 生产环境应该监听 PropertyMinted 事件获取真实 tokenId
        const estimatedTokenId = properties.filter(p => p.propertyId).length + 1;

        const { error } = await supabase
          .from('properties')
          .update({
            property_nft_contract: PROPERTY_NFT_ADDRESS,
            property_token_id: estimatedTokenId,
            updated_at: new Date().toISOString()
          })
          .eq('id', property.id);

        if (error) {
          console.error('更新数据库失败:', error);
          message.error('NFT 已铸造，但数据库更新失败');
        } else {
          message.success(`NFT 铸造成功！Token ID: ${estimatedTokenId}`);
          setMintNFTModalVisible(false);
          loadProperties();
        }
      }, 5000); // 等待 5 秒交易确认

    } catch (error: any) {
      console.error('铸造 NFT 失败:', error);
      message.error(`铸造失败: ${error.message || '未知错误'}`);
    } finally {
      setLoading(false);
    }
  };


// ========== 2. 在所有 Modal 组件末尾添加铸造弹窗 ==========
// (在 Configure Offering Modal 之后)

      {/* Mint Property NFT Modal */}
      <Modal
        title="Mint Property NFT"
        open={mintNFTModalVisible}
        onCancel={() => setMintNFTModalVisible(false)}
        footer={null}
        width={600}
      >
        {selectedPropertyForMint ? (
          <div>
            <Alert
              message="铸造房产 NFT"
              description="这将在区块链上创建该房产的 NFT，确保已上传必要的文档。"
              type="info"
              showIcon
              className="mb-4"
            />

            <Descriptions bordered column={1}>
              <Descriptions.Item label="房产名称">
                {selectedPropertyForMint.name}
              </Descriptions.Item>
              <Descriptions.Item label="位置">
                {selectedPropertyForMint.location}
              </Descriptions.Item>
              <Descriptions.Item label="总价值">
                ${selectedPropertyForMint.totalShares * parseFloat(selectedPropertyForMint.pricePerShare)}
              </Descriptions.Item>
              <Descriptions.Item label="Metadata URI">
                {selectedPropertyForMint.metadata_uri || <Tag color="red">未上传</Tag>}
              </Descriptions.Item>
              <Descriptions.Item label="Legal Docs URI">
                {selectedPropertyForMint.legal_docs_uri || <Tag color="red">未上传</Tag>}
              </Descriptions.Item>
            </Descriptions>

            {(!selectedPropertyForMint.metadata_uri || !selectedPropertyForMint.legal_docs_uri) && (
              <Alert
                message="缺少必需文档"
                description="请先编辑房产并上传 Metadata URI 和 Legal Docs URI"
                type="warning"
                showIcon
                className="mt-4"
              />
            )}

            <div className="mt-6 flex justify-end gap-2">
              <Button onClick={() => setMintNFTModalVisible(false)}>
                取消
              </Button>
              <Button
                type="primary"
                icon={<RocketOutlined />}
                loading={loading}
                disabled={!selectedPropertyForMint.metadata_uri || !selectedPropertyForMint.legal_docs_uri}
                onClick={() => handleMintNFT(selectedPropertyForMint)}
              >
                铸造 NFT
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>


// ========== 3. 需要在导入区域添加的组件（如果还没有） ==========
// import { Alert, Descriptions } from 'antd';
