// ═══════════════════════════════════════════════════
// Freqtrade REST API Controller
// ═══════════════════════════════════════════════════
import axios from 'axios';
import config from '../../config.js';

let authToken = null;
let tokenExpiry = 0;

const api = axios.create({
  baseURL: config.freqtrade.url,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

/**
 * Authenticate with Freqtrade API and store JWT token
 */
async function authenticate() {
  try {
    const res = await api.post('/api/v1/token/login', null, {
      auth: {
        username: config.freqtrade.username,
        password: config.freqtrade.password,
      },
    });
    authToken = res.data.access_token;
    tokenExpiry = Date.now() + 900000; // 15 minutes
    api.defaults.headers.common['Authorization'] = `Bearer ${authToken}`;
    console.log('🔐 Freqtrade API authenticated.');
    return true;
  } catch (error) {
    console.error('🚨 Freqtrade Auth Error:', error.message);
    return false;
  }
}

/**
 * Ensure valid authentication before making requests
 */
async function ensureAuth() {
  if (!authToken || Date.now() >= tokenExpiry) {
    return await authenticate();
  }
  return true;
}

/**
 * Get bot status and open trades
 */
async function getStatus() {
  await ensureAuth();
  try {
    const [statusRes, profitRes] = await Promise.all([
      api.get('/api/v1/status'),
      api.get('/api/v1/profit'),
    ]);
    return {
      success: true,
      openTrades: statusRes.data,
      profit: profitRes.data,
    };
  } catch (error) {
    console.error('🚨 Freqtrade Status Error:', error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Get current balance
 */
async function getBalance() {
  await ensureAuth();
  try {
    const res = await api.get('/api/v1/balance');
    return {
      success: true,
      balance: res.data,
    };
  } catch (error) {
    console.error('🚨 Freqtrade Balance Error:', error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Get whitelist pairs
 */
async function getWhitelist() {
  await ensureAuth();
  try {
    const res = await api.get('/api/v1/whitelist');
    return { success: true, whitelist: res.data };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/**
 * Force enter a trade (Buy/Long or Sell/Short)
 * @param {string} pair - Trading pair, e.g., "BTC/USDT:USDT"
 * @param {string} side - "long" or "short"
 * @param {number|null} price - Optional entry price (null for market)
 */
async function forceEntry(pair, side = 'long', price = null) {
  await ensureAuth();
  try {
    const payload = { pair, side };
    if (price) payload.price = price;

    const res = await api.post('/api/v1/forceenter', payload);
    console.log(`✅ Force ${side.toUpperCase()} executed on ${pair}`);
    return { success: true, trade: res.data };
  } catch (error) {
    console.error(`🚨 Force Entry Error (${pair}):`, error.response?.data || error.message);
    return { success: false, error: error.response?.data?.error || error.message };
  }
}

/**
 * Force exit a specific trade
 * @param {number} tradeId - The trade ID to exit
 */
async function forceExit(tradeId) {
  await ensureAuth();
  try {
    const res = await api.post('/api/v1/forceexit', { tradeid: tradeId });
    console.log(`✅ Force EXIT executed on trade #${tradeId}`);
    return { success: true, result: res.data };
  } catch (error) {
    console.error(`🚨 Force Exit Error (#${tradeId}):`, error.response?.data || error.message);
    return { success: false, error: error.response?.data?.error || error.message };
  }
}

/**
 * Get aggregated bot information for AI analysis
 */
async function getBotSnapshot() {
  const [status, balance] = await Promise.all([
    getStatus(),
    getBalance(),
  ]);

  if (!status.success && !balance.success) {
    return null;
  }

  return {
    openTrades: status.success ? status.openTrades : [],
    totalProfit: status.success ? status.profit : {},
    balance: balance.success ? balance.balance : {},
    timestamp: new Date().toISOString(),
  };
}

export {
  authenticate,
  getStatus,
  getBalance,
  getWhitelist,
  forceEntry,
  forceExit,
  getBotSnapshot,
};
