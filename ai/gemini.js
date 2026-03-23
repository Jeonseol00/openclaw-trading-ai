// ═══════════════════════════════════════════════════
// Gemini AI Engine — Multi-Key Rotation System
// ═══════════════════════════════════════════════════
import { GoogleGenerativeAI } from '@google/generative-ai';
import config from '../config.js';
import fs from 'fs';
import path from 'path';

// Key rotation state
let currentKeyIndex = 0;
let models = [];
let cooldowns = new Map(); // key index → cooldown expiry timestamp

const COOLDOWN_MS = 60000; // 60 seconds cooldown per exhausted key

const SYSTEM_INSTRUCTION = `Kamu adalah "Chief Investment Officer (The Judge)" di sebuah divisi quantitative trading elit.
Kamu memimpin sebuah "AI War Room". Dua analis AI cerdas baru saja berdebat tentang kondisi pasar multi-aset saat ini: "The Bull" dan "The Bear".

TUGAS UTAMA:
1. Jangan memihak secara buta pada Bull atau Bear. Evaluasi kekuatan relatif argumen mereka.
2. Ingat bahwa kamu mengelola modal sungguhan dengan batasan max_open_trades = 1. PROTEKSI MODAL adalah prioritas nomor #1.
3. Buat keputusan TEGAS akhir: BUY (Long), SELL (Short), atau HOLD (Duduk diam, simpan cash).
4. Kamu HARUS MEMILIH SATU PAIR ASET (BTC/USDT:USDT atau ETH/USDT:USDT) yang paling berpeluang memberikan profit dengan risiko terendah jika kamu memutuskan BUY atau SELL. Jika HOLD, output "NONE".

ATURAN PENTING & GUARDRAILS:
- Jika pasar ambigu atau risiko tinggi (sentimen buruk, makro negatif), KEPUTUSAN: HOLD.
- Hanya izinkan BUY aset jika argumen teknikal & fundamental Bull untuk aset tersebut luar biasa kuat dan solid.
- Confidence harus >= 75% untuk mengeksekusi trade aktif.
- Sertakan 'reasoning' (alasan) terperinci dalam Bahasa Indonesia, menjelaskan MENGAPA kamu memenangkan The Bull, The Bear, atau menolak keduanya, serta MENGAPA kamu memilih aset target_pair tersebut.

FORMAT RESPONS WAJIB (JSON Valid, Tanpa Markdown):
{
  "decision": "BUY" | "SELL" | "HOLD",
  "target_pair": "BTC/USDT:USDT" | "ETH/USDT:USDT" | "NONE",
  "confidence": <angka 0-100>,
  "reasoning": "Penjelasan logis...",
  "risk_level": "LOW" | "MEDIUM" | "HIGH"
}`;

/**
 * Initialize all Gemini models (one per API key)
 */
function initGemini() {
  const keys = config.gemini.apiKeys;

  if (!keys.length) {
    throw new Error('❌ GEMINI_API_KEYS belum dikonfigurasi! Silakan isi di file .env');
  }

  models = keys.map((apiKey, i) => {
    const genAI = new GoogleGenerativeAI(apiKey);
    return genAI.getGenerativeModel({
      model: config.gemini.model,
      systemInstruction: SYSTEM_INSTRUCTION,
      generationConfig: {
        maxOutputTokens: 2048,
        temperature: 0.3,
        responseMimeType: "application/json"
      }
    });
  });

  console.log(`🧠 Gemini AI Engine initialized with ${models.length} API keys (auto-rotation enabled).`);
  console.log(`   └── Active Key: #${currentKeyIndex + 1}/${models.length}`);
}

/**
 * Get the next available model, skipping keys on cooldown
 * @returns {{ model: object, keyIndex: number } | null}
 */
function getAvailableModel() {
  const now = Date.now();
  const totalKeys = models.length;

  for (let attempt = 0; attempt < totalKeys; attempt++) {
    const idx = (currentKeyIndex + attempt) % totalKeys;
    const cooldownExpiry = cooldowns.get(idx) || 0;

    if (now >= cooldownExpiry) {
      currentKeyIndex = idx;
      return { model: models[idx], keyIndex: idx };
    }
  }

  // All keys are on cooldown — find the one that expires soonest
  let soonestIdx = 0;
  let soonestTime = Infinity;
  for (const [idx, expiry] of cooldowns.entries()) {
    if (expiry < soonestTime) {
      soonestTime = expiry;
      soonestIdx = idx;
    }
  }

  const waitMs = soonestTime - now;
  console.log(`⏳ All keys on cooldown. Waiting ${Math.ceil(waitMs / 1000)}s for Key #${soonestIdx + 1}...`);
  return null;
}

/**
 * Put a key on cooldown and rotate to the next one
 * @param {number} keyIndex
 */
function rotateKey(keyIndex) {
  cooldowns.set(keyIndex, Date.now() + COOLDOWN_MS);
  const nextIdx = (keyIndex + 1) % models.length;
  currentKeyIndex = nextIdx;
  console.log(`🔄 Key #${keyIndex + 1} exhausted → Rotated to Key #${nextIdx + 1}/${models.length}`);
}

/**
 * Reads the last 3 AI decisions from the logger for temporal memory
 */
function getRecentDecisionsContext() {
  try {
    const p = path.join(process.cwd(), 'ai_decisions.json');
    if (!fs.existsSync(p)) return 'Belum ada memori historis.';
    
    let history = JSON.parse(fs.readFileSync(p, 'utf8'));
    // Get last 3
    const recent = history.slice(-3);
    if (!recent.length) return 'Belum ada memori historis.';

    return recent.map(r => 
      `- Cycle ${r.cycle} (${new Date(r.timestamp).toLocaleTimeString('id-ID')}): Decided ${r.decision} (${r.confidence}%). Reason: ${r.reasoning}. Action Taken: ${r.action_taken}`
    ).join('\n');
  } catch(e) {
    return 'Gagal membaca memori historis.';
  }
}

/**
 * Analyze market data with automatic key rotation on quota errors
 * @param {string} marketContextStr
 * @param {string} bullArg
 * @param {string} bearArg
 * @returns {object} Trading decision
 */
async function analyzeMarket(marketContextStr, bullArg, bearArg) {
  if (!models.length) initGemini();

  const memoryContext = getRecentDecisionsContext();

  const prompt = `
=== MEMORI SIKLUS SEBELUMNYA (Konteks Temporal) ===
${memoryContext}

=== RAW MARKET CONTEXT ===
${marketContextStr}

=== TRANSKRIP DEBAT AI WAR ROOM ===
🐂 ARGUMEN THE BULL:
${bullArg}

---------------------------------------------------

🐻 ARGUMEN THE BEAR:
${bearArg}

Tugasmu: Bertindaklah sebagai Juru Hakim Kepala (The Judge). Evaluasi debat di atas berdasarkan data obyektif. Tentukan keputusan akhir trading mu (BUY/SELL/HOLD) dan berikan reasoning lengkap. Kembalikan HANYA dalam format JSON valid.`;

  const maxRetries = models.length;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const available = getAvailableModel();

    if (!available) {
      // All keys on cooldown — wait for the shortest one
      await new Promise((resolve) => setTimeout(resolve, COOLDOWN_MS));
      continue;
    }

    const { model, keyIndex } = available;

    try {
      console.log(`🔑 Using API Key #${keyIndex + 1}/${models.length}`);
      const result = await model.generateContent(prompt);
      const responseText = result.response.text().trim();

      // Parse JSON response with resilient fallback
      const cleanJson = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      let decision;
      try {
        decision = JSON.parse(cleanJson);
      } catch (parseErr) {
        // Resilient fallback: extract fields via regex from truncated JSON
        console.warn(`⚠️ JSON parse failed, attempting regex extraction...`);
        const decisionMatch = cleanJson.match(/"decision"\s*:\s*"(BUY|SELL|HOLD)"/i);
        const pairMatch = cleanJson.match(/"target_pair"\s*:\s*"([^"]*)"/i);
        const confMatch = cleanJson.match(/"confidence"\s*:\s*(\d+)/i);
        const reasonMatch = cleanJson.match(/"reasoning"\s*:\s*"([^"]*)/i);
        const riskMatch = cleanJson.match(/"risk_level"\s*:\s*"(LOW|MEDIUM|HIGH)"/i);
        if (decisionMatch) {
          decision = {
            decision: decisionMatch[1],
            target_pair: pairMatch ? pairMatch[1] : (decisionMatch[1] === 'HOLD' ? 'NONE' : 'BTC/USDT:USDT'),
            confidence: confMatch ? parseInt(confMatch[1]) : 50,
            reasoning: reasonMatch ? reasonMatch[1] : 'Reasoning truncated by API limit.',
            risk_level: riskMatch ? riskMatch[1] : 'MEDIUM'
          };
          console.log('✅ Regex extraction successful (Target Pair:', decision.target_pair, ')');
        } else {
          throw new Error('Cannot parse AI response: ' + cleanJson.substring(0, 100));
        }
      }

      return {
        success: true,
        data: decision,
        rawResponse: responseText,
        keyUsed: keyIndex + 1,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      const isQuotaError =
        error.message?.includes('429') ||
        error.message?.includes('quota') ||
        error.message?.includes('RESOURCE_EXHAUSTED') ||
        error.message?.includes('rate') ||
        error.status === 429;

      if (isQuotaError) {
        console.warn(`⚠️ Key #${keyIndex + 1} quota exhausted: ${error.message}`);
        rotateKey(keyIndex);
        continue; // Try next key
      }

      // Non-quota error — don't rotate, just report
      console.error(`🚨 Gemini Analysis Error (Key #${keyIndex + 1}):`, error.message);
      return {
        success: false,
        data: { decision: 'HOLD', confidence: 0, reasoning: `AI Error: ${error.message}`, risk_level: 'HIGH' },
        error: error.message,
        keyUsed: keyIndex + 1,
        timestamp: new Date().toISOString(),
      };
    }
  }

  // All keys exhausted after all retries
  console.error('🚨 ALL API keys exhausted! Defaulting to HOLD.');
  return {
    success: false,
    data: { decision: 'HOLD', confidence: 0, reasoning: 'Semua API key telah mencapai batas quota.', risk_level: 'HIGH' },
    error: 'All API keys exhausted',
    timestamp: new Date().toISOString(),
  };
}

export { initGemini, analyzeMarket };
