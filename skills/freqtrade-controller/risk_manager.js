// ═══════════════════════════════════════════════════
// Risk Management Engine — The "Satpam"
// ═══════════════════════════════════════════════════
import config from '../../config.js';
import { getLastTradeTime } from '../../utils/trade_logger.js';

/**
 * Evaluate if it is safe to execute a trade based on risk parameters
 * @param {object} botStatus - Snapshot containing balance and profit history
 * @returns {object} { isSafe: boolean, reason: string }
 */
function evaluateRisk(botStatus) {
  if (!botStatus) {
    return { isSafe: false, reason: 'Status bot tidak tersedia untuk dievaluasi.' };
  }

  const { totalProfit, balance } = botStatus;

  // 1. Max Drawdown Protection
  // If the total profit is deeply negative compared to the config limits.
  // Freqtrade profit object usually contains: { profit_closed_usd, profit_closed_coin }
  const profitUsd = parseFloat(totalProfit?.profit_closed_usd || 0);
  
  if (profitUsd < -Math.abs(config.riskManagement.maxDailyLossUsd)) {
    return { 
      isSafe: false, 
      reason: `Daily Loss Limit Exceeded! (Rugi: $${profitUsd.toFixed(2)}). Trading dibekukan sementara.` 
    };
  }

  // Calculate approximate drawdown logic 
  const currentBalance = parseFloat(balance?.total || 0);
  const startingBalance = currentBalance - profitUsd; // rough estimate
  if (startingBalance > 0) {
    const currentDrawdownPct = (Math.abs(profitUsd) / startingBalance) * 100;
    if (profitUsd < 0 && currentDrawdownPct > config.riskManagement.maxDrawdownPct) {
      return { 
        isSafe: false, 
        reason: `Max Drawdown Limit Exceeded! (${currentDrawdownPct.toFixed(2)}% > ${config.riskManagement.maxDrawdownPct}%). Trading dibekukan.` 
      };
    }
  }

  // All risk checks passed
  return { isSafe: true, reason: 'Risk check passed.' };
}

export { evaluateRisk };
