# 🚀 Quick Start Guide

## Installation and Setup

### Step 1: Install Dependencies

```bash
cd /mnt/e/dapp开发路线/PalmChain/user-frontend
npm install
```

### Step 2: Start Development Server

```bash
npm run dev
```

The application will start on **http://localhost:3001**

---

## 📱 Features Implemented

### ✅ Marketplace (Home Page)
- **URL**: `http://localhost:3001/`
- Browse all active properties
- Search by name or location
- Sort by popularity, price, or expected return
- Connect Web3 wallet
- Responsive design

### ✅ Property Details
- **URL**: `http://localhost:3001/property/[id]`
- View full property information
- Image carousel
- Investment statistics
- Purchase functionality

### ✅ Purchase Flow
1. Click "Invest Now" on any property card
2. View property details
3. Click "Invest Now" button
4. Enter number of shares to purchase
5. Connect wallet if needed
6. Approve token spending (first time only)
7. Confirm purchase transaction
8. Wait for blockchain confirmation

---

## 🔑 Key Features

### Smart Features
- **Auto-approval**: Automatically requests ERC20 token approval before purchase
- **Balance check**: Validates user has sufficient tokens
- **Transaction tracking**: Real-time transaction status updates
- **Dynamic routing**: `/property/[id]?action=buy` auto-opens purchase modal

### User Experience
- **Wallet integration**: Wagmi v2 + MetaMask
- **Responsive UI**: Mobile-friendly design
- **Image optimization**: IPFS gateway support
- **Progress indicators**: Visual funding progress bars
- **Error handling**: Friendly error messages

---

## 🌐 Pages Structure

```
/                           # Home (Marketplace)
/property/[id]              # Property Details
/property/[id]?action=buy   # Details with Buy Modal Open
/portfolio                  # My Portfolio (coming soon)
/bookings                   # My Bookings (coming soon)
/otc                        # OTC Trading (coming soon)
```

---

## 🔧 Environment Variables

Already configured in `.env.local`:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...

# Smart Contracts (U2U Testnet)
NEXT_PUBLIC_PROPERTY_NFT_ADDRESS=0xDc544EB386881f13D2E511D1C1669D35E454F9c7
NEXT_PUBLIC_PROPERTY_SHARES_ADDRESS=0xD7e886ADbB40174c1E379238d4e39A345f07019B
NEXT_PUBLIC_OFFERING_MANAGER_ADDRESS=0x07C1E2588295b73bD0b98F2806AbF13E748b6cC3
NEXT_PUBLIC_REVENUE_TOKEN_ADDRESS=0xeD954C4bC309f41C838E875FAc10bd567F01e3b9
```

---

## 🎯 Next Steps

### Ready to implement:
- [ ] My Portfolio page
- [ ] Revenue claiming
- [ ] Property bookings
- [ ] OTC trading market

### Run Both Applications

Terminal 1 - Admin Panel:
```bash
cd admin-panel
npm run dev
# http://localhost:3000
```

Terminal 2 - User Frontend:
```bash
cd user-frontend
npm run dev
# http://localhost:3001
```

---

## 🐛 Troubleshooting

### Dependencies Not Installing?
```bash
rm -rf node_modules package-lock.json
npm install
```

### Port 3001 Already in Use?
```bash
# Kill process on port 3001
lsof -ti:3001 | xargs kill -9

# Or change port in package.json
"dev": "next dev -p 3002"
```

### Wallet Connection Issues?
- Make sure MetaMask is installed
- Switch to U2U Testnet (Chain ID: 2484)
- Check if contracts are deployed

---

**Ready to start? Run `npm install && npm run dev`** 🚀
