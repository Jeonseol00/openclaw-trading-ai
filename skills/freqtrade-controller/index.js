// ═══════════════════════════════════════════════════
// Skill Orchestrator — Combines all data feeds
// ═══════════════════════════════════════════════════
import { getMultiMarketData } from './market_data.js';
import { getCryptoNews } from './news_feed.js';
import { getSentiment } from './sentiment.js';
import { getBotSnapshot, forceEntry, forceExit } from './freqtrade_api.js';

/**
 * Gather all data feeds in parallel for AI analysis
 * @returns {object} Aggregated data payload
 */
async function gatherIntelligence() {
  console.log('📡 Gathering market intelligence...');

  const [market, news, sentiment, botStatus] = await Promise.all([
    getMultiMarketData(),
    getCryptoNews(),
    getSentiment(),
    getBotSnapshot(),
  ]);

  console.log(`   ├── Market Data: ${market.success ? '✅' : '⚠️ Fallback'}`);
  console.log(`   ├── News Feed:   ${news.success ? '✅' : '⚠️ Fallback'}`);
  console.log(`   ├── Sentiment:   ${sentiment.success ? '✅' : '⚠️ Fallback'}`);
  console.log(`   └── Bot Status:  ${botStatus ? '✅' : '⚠️ Fallback'}`);

  return { market, news, sentiment, botStatus };
}

/**
 * Execute AI decision on Freqtrade
 * @param {object} decision - AI decision object
 * @param {object} botStatus - Current Freqtrade open trades and balance
 * @returns {object} Execution result
 */
async function executeDecision(decision, botStatus) {
  if (!decision || decision.decision === 'HOLD') {
    return { executed: false, reason: 'AI decided to HOLD.' };
  }

  // Enforce 65% confidence threshold strictly
  if (decision.confidence < 65) {
    return { executed: false, reason: `Confidence too low: ${decision.confidence}% (< 65%)` };
  }

  const pair = decision.target_pair;
  if (!pair || pair === 'NONE') {
    return { executed: false, reason: 'AI did not specify a target pair.' };
  }

  // C2 FIX: Prevent duplicate trades if one is already open
  const openTrades = botStatus?.openTrades || [];
  if (openTrades.length > 0) {
    return { executed: false, reason: `Terdapat posisi aktif pada ${openTrades[0].pair}. Menghindari over-exposure.` };
  }

  if (decision.decision === 'BUY') {
    const result = await forceEntry(pair, 'long');
    return { executed: result.success, action: 'LONG', pair, result };
  }

  if (decision.decision === 'SELL') {
    const result = await forceEntry(pair, 'short');
    return { executed: result.success, action: 'SHORT', pair, result };
  }

  return { executed: false, reason: 'Unknown decision type.' };
}

export { gatherIntelligence, executeDecision, forceExit };
