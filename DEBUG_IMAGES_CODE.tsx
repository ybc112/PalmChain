// 临时调试版本 - 强制显示图片区域
// 文件位置: admin-panel/src/app/dashboard/properties/page.tsx (第 775-830 行)

{detailsRecord ? (
  <div>
    {/* 调试信息 - 查看 images 数据 */}
    <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded">
      <p className="text-sm font-mono">
        <strong>DEBUG:</strong> images = {JSON.stringify(detailsRecord.images)}
      </p>
      <p className="text-sm font-mono">
        <strong>DEBUG:</strong> images.length = {detailsRecord.images?.length || 0}
      </p>
    </div>

    {/* Property Images - 先移除长度检查，看看能不能进入这个分支 */}
    {detailsRecord.images && (
      <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded">
        <p className="font-semibold mb-3 text-base">Property Images ({detailsRecord.images.length} 张)</p>

        {detailsRecord.images.length === 0 ? (
          <div className="text-gray-500 text-center py-8">
            ⚠️ 数据库中 images 字段为空数组
            <br />
            请在 Supabase 执行：
            <pre className="mt-2 text-left bg-gray-800 text-green-400 p-2 rounded text-xs">
              UPDATE properties SET images = ARRAY[
                'https://images.unsplash.com/photo-1568605114967-8130f3a36994'
              ] WHERE id = {detailsRecord.id};
            </pre>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-4">
            {detailsRecord.images.map((img, index) => {
              const imageUrl = img.startsWith('ipfs://')
                ? `https://gateway.pinata.cloud/ipfs/${img.replace('ipfs://', '')}`
                : img;

              return (
                <div key={index} className="relative aspect-video rounded-lg overflow-hidden border border-gray-200">
                  <img
                    src={imageUrl}
                    alt={`${detailsRecord.name} - Image ${index + 1}`}
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-200"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="400" height="300"%3E%3Crect fill="%23ddd" width="400" height="300"/%3E%3Ctext fill="%23999" x="50%25" y="50%25" text-anchor="middle" dy=".3em"%3EImage Unavailable%3C/text%3E%3C/svg%3E';
                    }}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    )}

    {/* 如果 images 字段不存在 */}
    {!detailsRecord.images && (
      <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded text-red-700">
        ❌ images 字段不存在！请在 Supabase 执行：
        <pre className="mt-2 bg-gray-800 text-green-400 p-2 rounded text-xs">
          ALTER TABLE properties ADD COLUMN images TEXT[] DEFAULT '{}';
        </pre>
      </div>
    )}

    <Row gutter={16}>
      <Col span={12}>
        <Statistic title="Name" value={detailsRecord.name} />
        <Statistic title="Location" value={detailsRecord.location} />
        <Statistic title="Status" value={detailsRecord.status.toUpperCase()} />
        <Statistic title="Active" value={detailsRecord.active ? 'Yes' : 'No'} />
      </Col>
      <Col span={12}>
        <Statistic title="Total Shares" value={detailsRecord.totalShares} />
        <Statistic title="Sold Shares" value={detailsRecord.soldShares} />
        <Statistic title="Price per Share" value={`$${detailsRecord.pricePerShare}`} />
        <Statistic title="Property ID" value={detailsRecord.propertyId} />
      </Col>
    </Row>
    <div className="mt-4">
      <p className="font-semibold">Description</p>
      <p>{detailsRecord.description}</p>
    </div>
