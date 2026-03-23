// ═══════════════════════════════════════════════════
// Sentiment Analysis — Fear & Greed Index (Alternative.me)
// ═══════════════════════════════════════════════════
import axios from 'axios';

const FNG_API = 'https://api.alternative.me/fng/';

/**
 * Get current Fear & Greed Index
 * Scale: 0 = Extreme Fear, 100 = Extreme Greed
 * @returns {object} Sentiment data
 */
async function getSentiment() {
  try {
    const res = await axios.get(FNG_API, {
      params: { limit: 7 }, // last 7 days for trend
      timeout: 10000,
    });

    const entries = res.data.data || [];
    const current = entries[0] || {};
    const history = entries.map((e) => ({
      value: parseInt(e.value, 10),
      label: e.value_classification,
      date: new Date(parseInt(e.timestamp, 10) * 1000).toISOString().split('T')[0],
    }));

    // Calculate trend
    const values = history.map((h) => h.value);
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    const trend = values[0] > avg ? 'IMPROVING' : values[0] < avg ? 'DECLINING' : 'STABLE';

    return {
      success: true,
      data: {
        current_value: parseInt(current.value, 10),
        current_label: current.value_classification,
        seven_day_average: Math.round(avg),
        trend,
        history,
        interpretation: getInterpretation(parseInt(current.value, 10)),
      },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error('🚨 Sentiment API Error:', error.message);
    return {
      success: false,
      data: { current_value: 50, current_label: 'Neutral', trend: 'UNKNOWN' },
      error: error.message,
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Interpret the Fear & Greed value for the AI
 */
function getInterpretation(value) {
  if (value <= 20) return 'EXTREME FEAR — Secara historis ini adalah zona akumulasi (beli). Market sangat pesimis.';
  if (value <= 40) return 'FEAR — Market cenderung bearish. Peluang beli mulai muncul tapi hati-hati.';
  if (value <= 60) return 'NEUTRAL — Market dalam keseimbangan. Tunggu konfirmasi arah yang lebih jelas.';
  if (value <= 80) return 'GREED — Market cenderung bullish. Hati-hati potensi koreksi.';
  return 'EXTREME GREED — Secara historis ini zona distribusi (jual). Market terlalu optimis, koreksi bisa terjadi.';
}

export { getSentiment };
