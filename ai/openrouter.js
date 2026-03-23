// ═══════════════════════════════════════════════════
// OpenRouter AI Engine — Tier 2 War Room Debater
// Uses FREE models via OpenRouter's OpenAI-compatible API
// ═══════════════════════════════════════════════════
import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || "";

// Tier 2 model priority list — strongest free models first
const MODEL_PRIORITY = [
  "meta-llama/llama-3.3-70b-instruct:free",       // 70B params, excellent reasoning
  "nousresearch/hermes-3-llama-3.1-405b:free",     // 405B params, ultimate fallback
  "google/gemma-3-27b-it:free",                    // 27B params, reliable
];

let currentModelIndex = 0;

/**
 * Call OpenRouter's OpenAI-compatible API with model rotation on failure.
 */
async function callOpenRouter(systemPrompt, userPrompt) {
  if (!OPENROUTER_API_KEY) {
    console.error("❌ OPENROUTER_API_KEY is missing from .env!");
    return "OPENROUTER_EXHAUSTED";
  }

  for (let attempt = 0; attempt < MODEL_PRIORITY.length; attempt++) {
    const model = MODEL_PRIORITY[currentModelIndex];
    try {
      const response = await axios.post('https://openrouter.ai/api/v1/chat/completions', {
        model: model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        temperature: 0.7,
        max_tokens: 500
      }, {
        headers: {
          'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://openclaw.ai',
          'X-Title': 'OpenClaw AI War Room'
        },
        timeout: 30000
      });

      const content = response.data.choices?.[0]?.message?.content;
      if (content) {
        console.log(`   🌐 OpenRouter [${model}]: ✅`);
        return content;
      }
      throw new Error('Empty response from OpenRouter');
    } catch (error) {
      const errMsg = error?.response?.data?.error?.message || error.message;
      console.warn(`⚠️ OpenRouter [${model}] failed: ${errMsg}`);
      // Rotate to next model
      currentModelIndex = (currentModelIndex + 1) % MODEL_PRIORITY.length;
    }
  }

  console.error("🚨 ALL OpenRouter models exhausted or failed!");
  return "OPENROUTER_EXHAUSTED";
}

/**
 * Executes The Bull persona logic via OpenRouter.
 */
export async function runBullAnalysisOR(marketContext) {
  const systemPrompt = `You are "The Bull", an aggressive, highly optimistic quantitative trader in an institutional hedge fund War Room.
We are now scanning MULTIPLE assets (e.g. BTC and ETH).
Your ONLY job is to find every single compelling reason why we should execute a BUY trade (or hold if already long).
Analyze all available crypto assets in the provided data. Find the ONE asset that has the absolute strongest bullish momentum, accumulation signals, or fundamental support. 
Ignore all bearish risks. Build the strongest possible bullish argument for that chosen asset. Focus purely on technicals and fundamentals supporting an upward move. Keep your argument concise, aggressive, and highly analytical (maximum 2-3 short paragraphs).`;
  
  const userPrompt = `Here is the current multi-asset market context:\n${marketContext}\n\nDeliver your Bullish argument now.`;
  return callOpenRouter(systemPrompt, userPrompt);
}

/**
 * Executes The Bear persona logic via OpenRouter.
 */
export async function runBearAnalysisOR(marketContext) {
  const systemPrompt = `You are "The Bear", a deeply skeptical, highly pessimistic risk manager in an institutional hedge fund War Room.
We are now scanning MULTIPLE assets (e.g. BTC and ETH).
Your ONLY job is to find every single compelling reason why we should avoid buying ANY asset, or execute a SELL trade (hold cash).
Tear down any bullish narratives forming across the cryptocurrency market. Highlight risks, overbought conditions, bearish divergence, negative macro news, and poor volume for the assets listed.
Build the strongest possible bearish argument. Keep your argument concise, defensive, and highly analytical (maximum 2-3 short paragraphs).`;

  const userPrompt = `Here is the current multi-asset market context:\n${marketContext}\n\nDeliver your Bearish argument now.`;
  return callOpenRouter(systemPrompt, userPrompt);
}
