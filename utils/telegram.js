// ═══════════════════════════════════════════════════
// Telegram Notification Utility
// ═══════════════════════════════════════════════════
import axios from 'axios';
import config from '../config.js';

const TG_API = `https://api.telegram.org/bot${config.telegram.token}`;

/**
 * Escape HTML special characters for Telegram
 */
function escapeHtml(text) {
  if (typeof text !== 'string') return String(text || '');
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Send a message to the user via Telegram (plain text, no parse_mode)
 * @param {string} message - Message text
 */
async function sendMessage(message) {
  if (!config.telegram.token || !config.telegram.chatId) {
    console.warn('⚠️ Telegram not configured, skipping notification.');
    return;
  }

  try {
    await axios.post(`${TG_API}/sendMessage`, {
      chat_id: config.telegram.chatId,
      text: message,
      disable_web_page_preview: true,
    });
  } catch (error) {
    console.error('🚨 Telegram Send Error:', error.response?.data?.description || error.message);
  }
}

/**
 * Format and send AI analysis report to Telegram
 * @param {object} analysis - AI analysis result
 * @param {object} execution - Execution result
 */
async function sendAnalysisReport(analysis, execution) {
  const d = analysis.data;
  const emoji = d.decision === 'BUY' ? '🟢' : d.decision === 'SELL' ? '🔴' : '⏸️';
  const riskEmoji = d.risk_level === 'LOW' ? '🟢' : d.risk_level === 'MEDIUM' ? '🟡' : '🔴';

  let msg = `${emoji} OpenClaw AI Report\n`;
  msg += `─────────────────────\n`;
  msg += `Keputusan: ${d.decision}\n`;
  msg += `Confidence: ${d.confidence}%\n`;
  msg += `Risk Level: ${riskEmoji} ${d.risk_level}\n`;
  msg += `─────────────────────\n`;
  msg += `Analisa:\n${escapeHtml(d.reasoning)}\n`;

  if (d.entry_suggestion) msg += `Entry: $${d.entry_suggestion}\n`;
  if (d.tp_suggestion) msg += `TP: $${d.tp_suggestion}\n`;
  if (d.sl_suggestion) msg += `SL: $${d.sl_suggestion}\n`;

  if (execution) {
    msg += `─────────────────────\n`;
    if (execution.executed) {
      msg += `✅ Eksekusi: ${execution.action} berhasil!\n`;
    } else {
      msg += `ℹ️ Eksekusi: ${execution.reason}\n`;
    }
  }

  msg += `\n${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}`;

  await sendMessage(msg);
}

/**
 * Send a startup message to Telegram
 */
async function sendStartupMessage() {
  const msg = `🧠 OpenClaw AI Brain: ONLINE\n`
    + `─────────────────────\n`
    + `Mode: Autonomous Trading\n`
    + `Pair: BTC/USDT\n`
    + `Timeframe: 15m\n`
    + `Polling: Setiap ${config.polling.intervalMinutes} menit\n`
    + `Engine: Gemini 2.5 Flash (7 Keys)\n`
    + `─────────────────────\n`
    + `Bot siap menganalisa market dan mengambil keputusan trading secara otonom.\n`
    + `${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}`;

  await sendMessage(msg);
}

export { sendMessage, sendAnalysisReport, sendStartupMessage };
