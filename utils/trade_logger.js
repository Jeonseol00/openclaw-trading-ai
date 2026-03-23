// ═══════════════════════════════════════════════════
// Trade Logger — Historical Analysis & Auditing
// ═══════════════════════════════════════════════════
import fs from 'fs';
import path from 'path';

const LOG_FILE = path.join(process.cwd(), 'ai_decisions.json');

/**
 * Log the AI decision and execution result to a local file
 * @param {number} cycleCount
 * @param {object} analysis
 * @param {object} execution
 */
function logTrade(cycleCount, analysis, execution) {
  try {
    const logEntry = {
      timestamp: new Date().toISOString(),
      cycle: cycleCount,
      decision: analysis?.data?.decision || 'UNKNOWN',
      confidence: analysis?.data?.confidence || 0,
      risk_level: analysis?.data?.risk_level || 'UNKNOWN',
      reasoning: analysis?.data?.reasoning || '',
      executed: execution?.executed || false,
      action_taken: execution?.action || 'NONE',
      reject_reason: execution?.reason || '',
    };

    let history = [];
    if (fs.existsSync(LOG_FILE)) {
      const fileData = fs.readFileSync(LOG_FILE, 'utf8');
      history = JSON.parse(fileData || '[]');
    }

    // Keep only last 1000 entries to prevent memory bloat
    if (history.length >= 1000) {
      history.shift();
    }

    history.push(logEntry);
    fs.writeFileSync(LOG_FILE, JSON.stringify(history, null, 2), 'utf8');
  } catch (err) {
    console.error('🚨 Logger Error:', err.message);
  }
}

/**
 * Get the timestamp of the last executed trade
 * @returns {Date|null}
 */
function getLastTradeTime() {
  try {
    if (!fs.existsSync(LOG_FILE)) return null;
    const history = JSON.parse(fs.readFileSync(LOG_FILE, 'utf8'));
    
    // Reverse search for the last successful execution
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].executed) {
        return new Date(history[i].timestamp);
      }
    }
  } catch (err) {
    console.error('🚨 Logger Read Error:', err.message);
  }
  return null;
}

export { logTrade, getLastTradeTime };
