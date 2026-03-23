# Freqtrade Controller Skill

## Deskripsi
Skill ini memungkinkan OpenClaw AI Brain untuk:
1. **Membaca data market real-time** dari CoinGecko (harga, volume, dominasi BTC)
2. **Membaca berita crypto** dari CryptoPanic API (filter: BTC, important only)
3. **Membaca sentimen pasar** dari Alternative.me Fear & Greed Index (7-day trend)
4. **Mengontrol Freqtrade** via REST API (cek saldo, buka/tutup posisi)

## Arsitektur File
```
skills/freqtrade-controller/
├── SKILL.md              # Dokumentasi ini
├── index.js              # Orchestrator utama
├── freqtrade_api.js      # REST API Freqtrade (auth, balance, forceEntry/Exit)
├── market_data.js        # CoinGecko market data feed
├── news_feed.js          # CryptoPanic crypto news feed
└── sentiment.js          # Fear & Greed Index
```

## Cara Penggunaan

### Mengumpulkan Semua Data (Intelligence Gathering)
```javascript
import { gatherIntelligence } from './skills/freqtrade-controller/index.js';
const data = await gatherIntelligence();
// data.market  → harga BTC, volume, dominasi
// data.news    → 10 berita terpenting
// data.sentiment → Fear & Greed + trend 7 hari
// data.botStatus → saldo, open trades, profit
```

### Mengeksekusi Keputusan AI
```javascript
import { executeDecision } from './skills/freqtrade-controller/index.js';
const result = await executeDecision({ decision: 'BUY', confidence: 85 });
```

### Force Exit Trade
```javascript
import { forceExit } from './skills/freqtrade-controller/index.js';
await forceExit(tradeId);
```

## Rate Limits
| API | Limit | Interval |
|-----|-------|----------|
| Gemini 2.5 Flash | 10 RPM | Per menit |
| CoinGecko Free | 30 RPM | Per menit |
| CryptoPanic Free | 5 RPM | Per menit |
| Alternative.me | Unlimited | — |
| Freqtrade REST | Unlimited | Local |

## Catatan Penting
- Semua API call memiliki fallback graceful (tidak crash jika 1 API down)
- Keputusan BUY/SELL hanya dieksekusi jika confidence >= 70%
- Maksimal 3 open trades secara bersamaan (dikontrol oleh Freqtrade config)
