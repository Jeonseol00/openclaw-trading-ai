import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const rawKeys = process.env.GROQ_API_KEYS || process.env.GROQ_API_KEY || "";
const GROQ_API_KEYS = rawKeys.split(',').map(k => k.trim()).filter(Boolean);
const MODEL = "llama-3.3-70b-versatile";

let currentKeyIndex = 0;

/**
 * Standard HTTP POST Call to Groq's OpenAI-compatible completions endpoint with Auto-Rotation.
 */
async function callGroq(systemPrompt, userPrompt) {
  if (GROQ_API_KEYS.length === 0) {
    console.error("❌ GROQ_API_KEYS is missing from .env!");
    return "GROQ_EXHAUSTED";
  }

  for (let attempt = 0; attempt < GROQ_API_KEYS.length; attempt++) {
    const key = GROQ_API_KEYS[currentKeyIndex];
    try {
      const response = await axios.post('https://api.groq.com/openai/v1/chat/completions', {
        model: MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        temperature: 0.7,
        max_tokens: 400
      }, {
        headers: {
          'Authorization': `Bearer ${key}`,
          'Content-Type': 'application/json'
        }
      });
      return response.data.choices[0].message.content;
    } catch (error) {
      console.warn(`⚠️ Groq Key #${currentKeyIndex + 1} failed: ${error?.response?.data?.error?.message || error.message}`);
      // Rotate key on failure
      currentKeyIndex = (currentKeyIndex + 1) % GROQ_API_KEYS.length;
    }
  }

  console.error("🚨 ALL Groq API keys exhausted or failed!");
  return "GROQ_EXHAUSTED";
}

/**
 * Executes The Bull persona logic, finding all reasons to buy. 
 */
export async function runBullAnalysis(marketContext) {
  const systemPrompt = `You are "The Bull", an aggressive, highly optimistic quantitative trader in an institutional hedge fund War Room.
We are now scanning MULTIPLE assets (e.g. BTC and ETH).
Your ONLY job is to find every single compelling reason why we should execute a BUY trade (or hold if already long).
Analyze all available crypto assets in the provided data. Find the ONE asset that has the absolute strongest bullish momentum, accumulation signals, or fundamental support. 
Ignore all bearish risks. Build the strongest possible bullish argument for that chosen asset. Focus purely on technicals and fundamentals supporting an upward move. Keep your argument concise, aggressive, and highly analytical (maximum 2-3 short paragraphs).`;
  
  const userPrompt = `Here is the current multi-asset market context:\n${marketContext}\n\nDeliver your Bullish argument now.`;
  return callGroq(systemPrompt, userPrompt);
}

/**
 * Executes The Bear persona logic, finding all reasons to sell/stay out.
 */
export async function runBearAnalysis(marketContext) {
  const systemPrompt = `You are "The Bear", a deeply skeptical, highly pessimistic risk manager in an institutional hedge fund War Room.
We are now scanning MULTIPLE assets (e.g. BTC and ETH).
Your ONLY job is to find every single compelling reason why we should avoid buying ANY asset, or execute a SELL trade (hold cash).
Tear down any bullish narratives forming across the cryptocurrency market. Highlight risks, overbought conditions, bearish divergence, negative macro news, and poor volume for the assets listed.
Build the strongest possible bearish argument. Keep your argument concise, defensive, and highly analytical (maximum 2-3 short paragraphs).`;

  const userPrompt = `Here is the current multi-asset market context:\n${marketContext}\n\nDeliver your Bearish argument now.`;
  return callGroq(systemPrompt, userPrompt);
}
