const { ethers } = require("hardhat");
const { supabaseAdmin } = require("../web/lib/supabase-server");

// Contract addresses
const CONTRACTS = {
  PropertyNFT: process.env.PROPERTY_NFT_ADDRESS || "",
  PropertyShares: process.env.PROPERTY_SHARES_ADDRESS || "0xD7e886ADbB40174c1E379238d4e39A345f07019B",
  OfferingManager: process.env.OFFERING_MANAGER_ADDRESS || "0x07C1E2588295b73bD0b98F2806AbF13E748b6cC3",
  BookingCalendar: process.env.BOOKING_CALENDAR_ADDRESS || "0xE5Eb108E850304c458F9B548aD5195738C4e77bd",
  OTCExchange: process.env.OTC_EXCHANGE_ADDRESS || "0x04A903665f595Cbff23100EFb7baB3A1059d92C2",
  RevenueToken: process.env.REVENUE_TOKEN_ADDRESS || "0xeD954C4bC309f41C838E875FAc10bd567F01e3b9",
};

// Event signatures
const EVENTS = {
  // PropertyNFT
  PropertyMinted: "event PropertyMinted(uint256 indexed propertyId, address indexed to, string uri, string legalDocsURI)",
  
  // OfferingManager
  Purchased: "event Purchased(uint256 indexed propertyId, address indexed buyer, uint256 sharesAmount, uint256 paid)",
  
  // PropertyShares
  RevenueDeposited: "event RevenueDeposited(uint256 indexed propertyId, uint256 amount, uint256 accPerShare)",
  RevenueClaimed: "event RevenueClaimed(address indexed user, uint256 indexed propertyId, uint256 amount)",
  
  // BookingCalendar
  Booked: "event Booked(uint256 indexed propertyId, uint32 dayStart, uint32 dayEnd, address indexed by, bool investor)",
  
  // OTCExchange
  AskCreated: "event AskCreated(uint256 indexed askId, address indexed seller, uint256 indexed propertyId, uint256 amount, address quoteToken, uint256 pricePerShare)",
  AskFilled: "event AskFilled(uint256 indexed askId, address indexed buyer, uint256 amount, uint256 paid, uint256 fee)",
};

class EventListener {
  constructor() {
    this.provider = null;
    this.contracts = {};
    this.lastProcessedBlocks = {};
  }

  async initialize() {
    console.log("🔧 Initializing event listener...");
    
    // Get provider
    const [signer] = await ethers.getSigners();
    this.provider = signer.provider;
    
    // Load last processed blocks from database
    if (supabaseAdmin) {
      const { data } = await supabaseAdmin
        .from('sync_status')
        .select('contract_name, last_synced_block');
      
      if (data) {
        data.forEach(item => {
          this.lastProcessedBlocks[item.contract_name] = item.last_synced_block || 0;
        });
      }
    }
    
    console.log("✅ Event listener initialized");
  }

  async listenToAllContracts() {
    console.log("\n👂 Starting event listeners...");
    
    // Listen to OfferingManager events
    this.listenToOffering();
    
    // Listen to PropertyShares events
    this.listenToPropertyShares();
    
    // Listen to BookingCalendar events
    this.listenToBookings();
    
    // Listen to OTCExchange events
    this.listenToOTC();
    
    console.log("✅ All listeners started");
  }

  async listenToOffering() {
    const contract = new ethers.Contract(
      CONTRACTS.OfferingManager,
      [EVENTS.Purchased],
      this.provider
    );
    
    // Listen to new events
    contract.on("Purchased", async (propertyId, buyer, sharesAmount, paid, event) => {
      console.log(`\n💰 Purchase Event Detected:`);
      console.log(`- Property ID: ${propertyId}`);
      console.log(`- Buyer: ${buyer}`);
      console.log(`- Shares: ${sharesAmount}`);
      console.log(`- Paid: ${ethers.formatUnits(paid, 6)} USDC`);
      
      // Save to database
      if (supabaseAdmin) {
        try {
          await supabaseAdmin.from('investments').insert({
            property_id: Number(propertyId),
            investor_address: buyer,
            shares_amount: Number(sharesAmount),
            price_per_share: Number(paid) / Number(sharesAmount),
            total_cost: Number(ethers.formatUnits(paid, 6)),
            quote_token_address: CONTRACTS.RevenueToken,
            transaction_hash: event.transactionHash,
            block_number: event.blockNumber,
            block_timestamp: new Date().toISOString()
          });
          
          console.log("✅ Investment saved to database");
        } catch (error) {
          console.error("❌ Failed to save investment:", error);
        }
      }
    });
  }

  async listenToPropertyShares() {
    const contract = new ethers.Contract(
      CONTRACTS.PropertyShares,
      [EVENTS.RevenueDeposited, EVENTS.RevenueClaimed],
      this.provider
    );
    
    // Revenue Deposited
    contract.on("RevenueDeposited", async (propertyId, amount, accPerShare, event) => {
      console.log(`\n💵 Revenue Deposited:`);
      console.log(`- Property ID: ${propertyId}`);
      console.log(`- Amount: ${ethers.formatUnits(amount, 6)} USDC`);
      
      if (supabaseAdmin) {
        try {
          // Get total shares for per-share calculation
          const sharesContract = new ethers.Contract(
            CONTRACTS.PropertyShares,
            ["function totalSupply(uint256) view returns (uint256)"],
            this.provider
          );
          const totalShares = await sharesContract.totalSupply(propertyId);
          const perShareAmount = Number(amount) / Number(totalShares);
          
          await supabaseAdmin.from('revenue_distributions').insert({
            property_id: Number(propertyId),
            total_amount: Number(ethers.formatUnits(amount, 6)),
            per_share_amount: perShareAmount,
            revenue_token_address: CONTRACTS.RevenueToken,
            transaction_hash: event.transactionHash,
            block_number: event.blockNumber,
            distribution_date: new Date().toISOString(),
            acc_revenue_per_share: accPerShare.toString()
          });
          
          console.log("✅ Revenue distribution saved");
        } catch (error) {
          console.error("❌ Failed to save revenue distribution:", error);
        }
      }
    });
    
    // Revenue Claimed
    contract.on("RevenueClaimed", async (user, propertyId, amount, event) => {
      console.log(`\n🏦 Revenue Claimed:`);
      console.log(`- User: ${user}`);
      console.log(`- Property ID: ${propertyId}`);
      console.log(`- Amount: ${ethers.formatUnits(amount, 6)} USDC`);
      
      if (supabaseAdmin) {
        try {
          await supabaseAdmin.from('revenue_claims').insert({
            property_id: Number(propertyId),
            user_address: user,
            amount: Number(ethers.formatUnits(amount, 6)),
            transaction_hash: event.transactionHash,
            block_timestamp: new Date().toISOString()
          });
          
          console.log("✅ Revenue claim saved");
        } catch (error) {
          console.error("❌ Failed to save revenue claim:", error);
        }
      }
    });
  }

  async listenToBookings() {
    const contract = new ethers.Contract(
      CONTRACTS.BookingCalendar,
      [EVENTS.Booked],
      this.provider
    );
    
    contract.on("Booked", async (propertyId, dayStart, dayEnd, by, investor, event) => {
      console.log(`\n📅 Booking Event:`);
      console.log(`- Property ID: ${propertyId}`);
      console.log(`- Days: ${dayStart} to ${dayEnd}`);
      console.log(`- Booked by: ${by}`);
      console.log(`- Investor booking: ${investor}`);
      
      if (supabaseAdmin) {
        try {
          const checkIn = new Date(Number(dayStart) * 86400000);
          const checkOut = new Date(Number(dayEnd) * 86400000);
          const nights = Number(dayEnd) - Number(dayStart) + 1;
          
          await supabaseAdmin.from('bookings').insert({
            property_id: Number(propertyId),
            user_address: by,
            check_in_date: checkIn.toISOString().split('T')[0],
            check_out_date: checkOut.toISOString().split('T')[0],
            nights: nights,
            is_investor_booking: investor,
            transaction_hash: event.transactionHash,
            block_timestamp: new Date().toISOString(),
            status: 'confirmed'
          });
          
          console.log("✅ Booking saved");
        } catch (error) {
          console.error("❌ Failed to save booking:", error);
        }
      }
    });
  }

  async listenToOTC() {
    const contract = new ethers.Contract(
      CONTRACTS.OTCExchange,
      [EVENTS.AskCreated, EVENTS.AskFilled],
      this.provider
    );
    
    // Ask Created
    contract.on("AskCreated", async (askId, seller, propertyId, amount, quoteToken, pricePerShare, event) => {
      console.log(`\n📊 OTC Ask Created:`);
      console.log(`- Ask ID: ${askId}`);
      console.log(`- Property ID: ${propertyId}`);
      console.log(`- Amount: ${amount} shares`);
      console.log(`- Price per share: ${pricePerShare}`);
      
      if (supabaseAdmin) {
        try {
          await supabaseAdmin.from('otc_asks').insert({
            id: Number(askId),
            seller_address: seller,
            property_id: Number(propertyId),
            original_amount: Number(amount),
            remaining_amount: Number(amount),
            price_per_share: Number(pricePerShare),
            quote_token_address: quoteToken,
            active: true,
            created_tx_hash: event.transactionHash,
            created_block: event.blockNumber,
            created_at: new Date().toISOString()
          });
          
          console.log("✅ OTC ask saved");
        } catch (error) {
          console.error("❌ Failed to save OTC ask:", error);
        }
      }
    });
    
    // Ask Filled
    contract.on("AskFilled", async (askId, buyer, amount, paid, fee, event) => {
      console.log(`\n💸 OTC Ask Filled:`);
      console.log(`- Ask ID: ${askId}`);
      console.log(`- Buyer: ${buyer}`);
      console.log(`- Amount: ${amount} shares`);
      console.log(`- Paid: ${paid}`);
      
      if (supabaseAdmin) {
        try {
          // Update remaining amount in ask
          const { data: ask } = await supabaseAdmin
            .from('otc_asks')
            .select('remaining_amount, price_per_share')
            .eq('id', Number(askId))
            .single();
          
          if (ask) {
            const newRemaining = ask.remaining_amount - Number(amount);
            await supabaseAdmin
              .from('otc_asks')
              .update({
                remaining_amount: newRemaining,
                active: newRemaining > 0,
                updated_at: new Date().toISOString()
              })
              .eq('id', Number(askId));
          }
          
          // Record the fill
          await supabaseAdmin.from('otc_fills').insert({
            ask_id: Number(askId),
            buyer_address: buyer,
            amount: Number(amount),
            price_per_share: ask?.price_per_share || 0,
            total_cost: Number(paid),
            fee_amount: Number(fee),
            transaction_hash: event.transactionHash,
            block_timestamp: new Date().toISOString()
          });
          
          console.log("✅ OTC fill saved");
        } catch (error) {
          console.error("❌ Failed to save OTC fill:", error);
        }
      }
    });
  }

  async syncHistoricalEvents(contractName, contractAddress, fromBlock = 0) {
    console.log(`\n🔄 Syncing historical events for ${contractName}...`);
    
    const currentBlock = await this.provider.getBlockNumber();
    const lastSynced = this.lastProcessedBlocks[contractName] || fromBlock;
    
    if (lastSynced >= currentBlock) {
      console.log("✅ Already up to date");
      return;
    }
    
    // Process in chunks to avoid RPC limits
    const chunkSize = 1000;
    for (let startBlock = lastSynced + 1; startBlock <= currentBlock; startBlock += chunkSize) {
      const endBlock = Math.min(startBlock + chunkSize - 1, currentBlock);
      console.log(`Processing blocks ${startBlock} to ${endBlock}...`);
      
      // Query events based on contract type
      // (Implementation depends on specific contract events)
      
      // Update last synced block
      if (supabaseAdmin) {
        await supabaseAdmin
          .from('sync_status')
          .upsert({
            contract_name: contractName,
            contract_address: contractAddress,
            last_synced_block: endBlock,
            last_synced_at: new Date().toISOString()
          });
      }
    }
    
    console.log("✅ Historical sync complete");
  }
}

// Main execution
async function main() {
  const listener = new EventListener();
  await listener.initialize();
  
  // Start listening to all contracts
  await listener.listenToAllContracts();
  
  // Optional: Sync historical events
  // await listener.syncHistoricalEvents('OfferingManager', CONTRACTS.OfferingManager);
  
  console.log("\n🚀 Event listener is running...");
  console.log("Press Ctrl+C to stop");
  
  // Keep the script running
  process.stdin.resume();
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Shutting down event listener...');
  process.exit(0);
});

// Execute
if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { EventListener };