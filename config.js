import 'dotenv/config';

const config = {
  gemini: {
    // Support multiple API keys for automatic rotation
    apiKeys: (process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY || '')
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean),
    model: 'gemini-2.5-flash',
  },
  freqtrade: {
    url: process.env.FREQTRADE_URL || 'http://127.0.0.1:8081',
    username: process.env.FREQTRADE_USERNAME || 'openclaw',
    password: process.env.FREQTRADE_PASSWORD || 'openclawpassword',
  },
  telegram: {
    token: process.env.TELEGRAM_BOT_TOKEN || '',
    chatId: process.env.TELEGRAM_CHAT_ID || '',
  },
  cryptopanic: {
    apiKey: process.env.CRYPTOPANIC_API_KEY || '',
  },
  riskManagement: {
    maxDailyLossUsd: 150,
    maxDrawdownPct: 15,
    cooldownMinutesAfterLoss: 30,
  },
  polling: {
    intervalMinutes: parseInt(process.env.POLL_INTERVAL_MINUTES || '5', 10),
  },
};

export default config;
