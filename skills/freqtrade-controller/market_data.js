// ═══════════════════════════════════════════════════
// Multi-Asset Market Data Feed — CoinGecko API
// ═══════════════════════════════════════════════════
import axios from 'axios';

const COINGECKO_BASE = 'https://api.coingecko.com/api/v3';

let cache = { data: null, timestamp: 0 };
const CACHE_TTL = 120000; // 2 minutes cache to avoid rate limits

/**
 * Get comprehensive market data for Bitcoin and Ethereum
 * @returns {object} Market overview for BTC and ETH
 */
async function getMultiMarketData() {
  const now = Date.now();
  if (cache.data && now - cache.timestamp < CACHE_TTL) {
    console.log('   ├── Market Data: ✅ (Cached)');
    return {
      success: true,
      data: cache.data,
      timestamp: new Date(cache.timestamp).toISOString(),
    };
  }

  try {
    const [btcRes, ethRes, globalRes] = await Promise.all([
      axios.get(`${COINGECKO_BASE}/coins/bitcoin`, {
        params: { localization: false, tickers: false, market_data: true, community_data: false, developer_data: false, sparkline: false },
        timeout: 10000,
      }),
      axios.get(`${COINGECKO_BASE}/coins/ethereum`, {
        params: { localization: false, tickers: false, market_data: true, community_data: false, developer_data: false, sparkline: false },
        timeout: 10000,
      }),
      axios.get(`${COINGECKO_BASE}/global`, { timeout: 10000 }),
    ]);

    const mdBtc = btcRes.data.market_data;
    const mdEth = ethRes.data.market_data;
    const global = globalRes.data.data;

    const result = {
      success: true,
      data: {
        global: {
          global_market_cap_usd: global.total_market_cap?.usd,
          global_volume_24h_usd: global.total_volume?.usd,
          btc_dominance: global.market_cap_percentage?.btc,
          eth_dominance: global.market_cap_percentage?.eth,
          active_cryptocurrencies: global.active_cryptocurrencies,
          market_cap_change_24h: global.market_cap_change_percentage_24h_usd,
        },
        assets: {
          "BTC": {
            current_price_usd: mdBtc.current_price?.usd,
            market_cap_usd: mdBtc.market_cap?.usd,
            total_volume_24h_usd: mdBtc.total_volume?.usd,
            price_change_1h: mdBtc.price_change_percentage_1h_in_currency?.usd,
            price_change_24h: mdBtc.price_change_percentage_24h,
            price_change_7d: mdBtc.price_change_percentage_7d,
            price_change_30d: mdBtc.price_change_percentage_30d,
            high_24h: mdBtc.high_24h?.usd,
            low_24h: mdBtc.low_24h?.usd,
          },
          "ETH": {
            current_price_usd: mdEth.current_price?.usd,
            market_cap_usd: mdEth.market_cap?.usd,
            total_volume_24h_usd: mdEth.total_volume?.usd,
            price_change_1h: mdEth.price_change_percentage_1h_in_currency?.usd,
            price_change_24h: mdEth.price_change_percentage_24h,
            price_change_7d: mdEth.price_change_percentage_7d,
            price_change_30d: mdEth.price_change_percentage_30d,
            high_24h: mdEth.high_24h?.usd,
            low_24h: mdEth.low_24h?.usd,
          }
        }
      },
      timestamp: new Date().toISOString(),
    };

    cache = { data: result.data, timestamp: now };
    return result;

  } catch (error) {
    console.error('🚨 CoinGecko Market Data Error:', error.message);
    return {
      success: false,
      data: null,
      error: error.message,
      timestamp: new Date().toISOString(),
    };
  }
}

export { getMultiMarketData };
