# PalmChain 用户前端

基于 U2U Network 的房地产分时投资平台 - 用户端

## 技术栈

- **Next.js 15** - React 框架
- **React 18** - UI 库
- **TypeScript** - 类型安全
- **Ant Design 5** - UI 组件库
- **Wagmi** - 以太坊交互
- **Viem** - 以太坊工具
- **Supabase** - 后端数据库
- **TailwindCSS** - 样式框架

## 快速开始

### 安装依赖

```bash
npm install
```

### 运行开发服务器

```bash
npm run dev
```

在浏览器中打开 [http://localhost:3001](http://localhost:3001)

### 构建生产版本

```bash
npm run build
npm start
```

## 功能特性

### ✅ 已实现

- 🏠 房产市场浏览
- 🔍 搜索和筛选
- 💼 连接 Web3 钱包
- 📊 房产卡片展示

### 🚧 开发中

- 💰 购买房产份额
- 📈 我的投资组合
- 💸 领取收益
- 📅 房产预订
- 🔄 OTC 二级市场

## 环境变量

复制 `.env.local` 并配置：

```env
NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-key
NEXT_PUBLIC_PROPERTY_SHARES_ADDRESS=0x...
NEXT_PUBLIC_OFFERING_MANAGER_ADDRESS=0x...
...
```

## 项目结构

```
user-frontend/
├── src/
│   ├── app/              # Next.js App Router
│   │   ├── page.tsx      # 首页
│   │   ├── layout.tsx    # 根布局
│   │   └── providers.tsx # 全局 Providers
│   ├── components/       # 可复用组件
│   └── lib/              # 工具库
│       ├── supabase.ts
│       ├── wagmi-config.ts
│       └── contracts/    # 合约 ABI
├── public/               # 静态资源
└── package.json
```

## License

MIT
