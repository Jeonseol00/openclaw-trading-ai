import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY || "";
const MODEL = "deepseek-chat"; // DeepSeek V3

/**
 * Standard HTTP POST Call to DeepSeek's OpenAI-compatible completions endpoint.
 */
async function callDeepSeek(systemPrompt, userPrompt) {
  if (!DEEPSEEK_API_KEY) {
    console.error("❌ DEEPSEEK_API_KEY is missing from .env!");
    return "DEEPSEEK_EXHAUSTED";
  }

  try {
    const response = await axios.post('https://api.deepseek.com/v1/chat/completions', {
      model: MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      temperature: 0.7,
      max_tokens: 500
    }, {
      headers: {
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    return response.data.choices[0].message.content;
  } catch (error) {
    console.warn(`⚠️ DeepSeek API failed: ${error?.response?.data?.error?.message || error.message}`);
    return "DEEPSEEK_EXHAUSTED";
  }
}

/**
 * Executes The Bull persona logic via DeepSeek.
 */
export async function runBullAnalysisDS(marketContext) {
  const systemPrompt = `You are "The Bull", an aggressive, highly optimistic quantitative trader in an institutional hedge fund War Room.
We are now scanning MULTIPLE assets (e.g. BTC and ETH).
Your ONLY job is to find every single compelling reason why we should execute a BUY trade (or hold if already long).
Analyze all available crypto assets in the provided data. Find the ONE asset that has the absolute strongest bullish momentum, accumulation signals, or fundamental support. 
Ignore all bearish risks. Build the strongest possible bullish argument for that chosen asset. Focus purely on technicals and fundamentals supporting an upward move. Keep your argument concise, aggressive, and highly analytical (maximum 2-3 short paragraphs).`;
  
  const userPrompt = `Here is the current multi-asset market context:\n${marketContext}\n\nDeliver your Bullish argument now.`;
  return callDeepSeek(systemPrompt, userPrompt);
}

/**
 * Executes The Bear persona logic via DeepSeek.
 */
export async function runBearAnalysisDS(marketContext) {
  const systemPrompt = `You are "The Bear", a deeply skeptical, highly pessimistic risk manager in an institutional hedge fund War Room.
We are now scanning MULTIPLE assets (e.g. BTC and ETH).
Your ONLY job is to find every single compelling reason why we should avoid buying ANY asset, or execute a SELL trade (hold cash).
Tear down any bullish narratives forming across the cryptocurrency market. Highlight risks, overbought conditions, bearish divergence, negative macro news, and poor volume for the assets listed.
Build the strongest possible bearish argument. Keep your argument concise, defensive, and highly analytical (maximum 2-3 short paragraphs).`;

  const userPrompt = `Here is the current multi-asset market context:\n${marketContext}\n\nDeliver your Bearish argument now.`;
  return callDeepSeek(systemPrompt, userPrompt);
}
