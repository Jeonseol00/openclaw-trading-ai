// ═══════════════════════════════════════════════════════════
//  ██████╗ ██████╗ ███████╗███╗   ██╗ ██████╗██╗      █████╗ ██╗    ██╗
// ██╔═══██╗██╔══██╗██╔════╝████╗  ██║██╔════╝██║     ██╔══██╗██║    ██║
// ██║   ██║██████╔╝█████╗  ██╔██╗ ██║██║     ██║     ███████║██║ █╗ ██║
// ██║   ██║██╔═══╝ ██╔══╝  ██║╚██╗██║██║     ██║     ██╔══██║██║███╗██║
// ╚██████╔╝██║     ███████╗██║ ╚████║╚██████╗███████╗██╔══██║╚███╔███╔╝
//  ╚═════╝ ╚═╝     ╚══════╝╚═╝  ╚═══╝ ╚═════╝╚══════╝╚═╝  ╚═╝ ╚══╝╚══╝
//  AI Hybrid Trading Brain — Powered by Google Gemini
// ═══════════════════════════════════════════════════════════

import cron from 'node-cron';
import config from './config.js';
import { initGemini, analyzeMarket } from './ai/gemini.js';
import { runBullAnalysis, runBearAnalysis } from './ai/groq.js';
import { runBullAnalysisOR, runBearAnalysisOR } from './ai/openrouter.js';
import { gatherIntelligence, executeDecision } from './skills/freqtrade-controller/index.js';
import { evaluateRisk } from './skills/freqtrade-controller/risk_manager.js';
import { logTrade } from './utils/trade_logger.js';
import { sendAnalysisReport, sendStartupMessage } from './utils/telegram.js';

let cycleCount = 0;
let isProcessing = false;

/**
 * Main analysis cycle — runs every N minutes
 */
async function runAnalysisCycle() {
  if (isProcessing) {
    console.log('⏳ Previous cycle still running, skipping...');
    return;
  }

  isProcessing = true;
  cycleCount++;

  console.log(`\n${'═'.repeat(60)}`);
  console.log(`🔄 Analysis Cycle #${cycleCount} — ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}`);
  console.log(`${'═'.repeat(60)}`);

  try {
    // Step 1: Gather all data feeds
    const intelligence = await gatherIntelligence();

    // Format market data into string
    const marketContextStr = `
=== MARKET DATA ===
${JSON.stringify(intelligence.market.data, null, 2)}

=== NEWS FEED ===
${JSON.stringify(intelligence.news.data, null, 2)}

=== SENTIMENT ===
${JSON.stringify(intelligence.sentiment.data, null, 2)}

=== BOT STATUS ===
${JSON.stringify(intelligence.botStatus, null, 2)}

=== DAILY MANDATE (SURVIVAL INSTINCT) ===
Target Harian AI: +5.00 USDT.
Profit Tertutup Saat Ini: ${parseFloat(intelligence.botStatus?.totalProfit?.profit_closed_usd || 0).toFixed(2)} USDT.
Circuit Breaker Loss: -150.00 USDT.

ATURAN MANDAT:
1. Jika Profit < 5.00 USDT, kamu HARUS lebih agresif mencari sinyal BUY/SELL yang valid. Jangan terlalu sering HOLD jika ada setup bagus.
2. Jika Profit >= 5.00 USDT, kamu bebas HOLD untuk memproteksi target.
3. Jika Profit <= -150.00 USDT, Sistem Kritis! Wajib HOLD kecuali peluang win rate 100%. Fokus utama bertahan hidup.
`;

    // M3 FIX: Freqtrade Health Watchdog
    if (!intelligence.botStatus) {
      console.log('🚨 M3 Watchdog: Freqtrade API tidak merespons. Melewati siklus ini.');
      return;
    }

    // Step 2: Call Groq Bull and Bear Debaters
    console.log('⚔️  Initiating Bull vs Bear Debate (Tier 1: Groq Llama 3.3)...');
    console.time("GroqDebateTimer");
    let [bullArg, bearArg] = await Promise.all([
      runBullAnalysis(marketContextStr),
      runBearAnalysis(marketContextStr)
    ]);
    console.timeEnd("GroqDebateTimer");

    if (bullArg === "GROQ_EXHAUSTED" || bearArg === "GROQ_EXHAUSTED") {
      console.log('⚠️ Groq API exhausted. Falling back to Tier 2: OpenRouter (FREE Llama 3.3 70B)...');
      console.time("OpenRouterTimer");
      const [bullArgOR, bearArgOR] = await Promise.all([
        runBullAnalysisOR(marketContextStr),
        runBearAnalysisOR(marketContextStr)
      ]);
      console.timeEnd("OpenRouterTimer");
      bullArg = bullArgOR;
      bearArg = bearArgOR;
    }

    if (bullArg === "OPENROUTER_EXHAUSTED" || bearArg === "OPENROUTER_EXHAUSTED" || bullArg === "GROQ_EXHAUSTED") {
      console.log('⚠️ War Room APIs (Groq & OpenRouter) exhausted. Falling back to Tier 3: Standalone Gemini Judge-only mode...');
      bullArg = "Semua debater AI offline karena limit API. Tolong buat keputusan murni berdasarkan Raw Market Context dan Mandat Survival Instinct.";
      bearArg = "Semua debater AI offline karena limit API. Tolong buat keputusan murni berdasarkan Raw Market Context dan Mandat Survival Instinct.";
    }

    // Step 3: Send transcripts to Gemini AI Judge
    console.log('⚖️  Passing transcripts to Gemini Judge for final verdict...');
    const analysis = await analyzeMarket(
      marketContextStr,
      bullArg,
      bearArg
    );

    if (analysis.success) {
      console.log(`📊 AI Decision: ${analysis.data.decision} (Confidence: ${analysis.data.confidence}%)`);
      console.log(`📝 Reasoning: ${analysis.data.reasoning}`);

      let execution = { executed: false, action: 'NONE', reason: '' };

      // WARMUP GUARDRAIL: Do not execute trades before cycle #3
      if (cycleCount < 3) {
        console.log(`🛡️ Guardrail Active: Warm-up period. AI is in observation mode (Cycle ${cycleCount}/3). No trades will be executed.`);
        execution.reason = 'Bot masih dalam fase warm-up (observasi). Eksekusi ditahan.';
        execution.action = 'OBSERVING';
      } 
      else if (analysis.data.decision === 'HOLD') {
        execution.reason = 'AI memutuskan HOLD. Tidak ada aksi yang diperlukan.';
        execution.action = 'HOLD';
        console.log(`⏸️  AI decided to HOLD. No action taken.`);
      }
      else if (analysis.data.decision !== 'HOLD') {
        // Evaluate Risk Parameters acting as a "Satpam" (Security Guard)
        const riskCheck = evaluateRisk(intelligence.botStatus);
        
        if (!riskCheck.isSafe) {
          console.log(`🛑 Risk Manager Blocked Trade: ${riskCheck.reason}`);
          execution.reason = `Dilarang oleh Risk Manager: ${riskCheck.reason}`;
          execution.action = 'BLOCKED_BY_RISK';
        } else {
          // Everything is safe, proceed with AI decision
          execution = await executeDecision(analysis.data, intelligence.botStatus);
          if (execution.executed) {
            console.log(`✅ Trade executed: ${execution.action}`);
          } else {
            console.log(`ℹ️  No trade: ${execution.reason}`);
          }
        }
      }

      // Log the action persistently
      logTrade(cycleCount, analysis, execution);

      // Step 4: Send report to Telegram
      await sendAnalysisReport(analysis, execution);
    } else {
      console.log(`⚠️  AI analysis failed: ${analysis.error}`);
    }
  } catch (error) {
    console.error(`🚨 Cycle Error: ${error.message}`);
  } finally {
    isProcessing = false;
  }

  console.log(`${'─'.repeat(60)}`);
  console.log(`⏰ Next cycle in ${config.polling.intervalMinutes} minutes...\n`);
}

/**
 * Boot sequence
 */
async function boot() {
  console.log(`\n${'═'.repeat(60)}`);
  console.log('🚀 OpenClaw AI Brain — Booting up...');
  console.log(`${'═'.repeat(60)}`);
  console.log(`   ├── Pair:      BTC/USDT`);
  console.log(`   ├── Timeframe: 15m`);
  console.log(`   ├── Interval:  ${config.polling.intervalMinutes} minutes`);
  console.log(`   ├── Engine:    Gemini 2.5 Flash`);
  console.log(`   └── Freqtrade: ${config.freqtrade.url}`);

  // Initialize Gemini
  try {
    initGemini();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }

  // Send startup notification
  await sendStartupMessage();
  console.log('📱 Startup notification sent to Telegram.');

  // Run first analysis immediately
  console.log('🔍 Running initial analysis...');
  await runAnalysisCycle();

  // Schedule periodic analysis using cron
  const cronExpression = `*/${config.polling.intervalMinutes} * * * *`;
  cron.schedule(cronExpression, runAnalysisCycle);

  console.log(`✅ Cron scheduler active: every ${config.polling.intervalMinutes} minutes.`);
  console.log('🟢 OpenClaw AI Brain is now ONLINE and autonomous.\n');
}

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n⛔ Shutting down OpenClaw AI Brain...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n⛔ Shutting down OpenClaw AI Brain...');
  process.exit(0);
});

// Start
boot();
