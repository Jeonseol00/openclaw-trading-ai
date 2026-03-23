// ═══════════════════════════════════════════════════
// Crypto News Feed — CoinTelegraph RSS (100% Free, No Key)
// ═══════════════════════════════════════════════════
import Parser from 'rss-parser';

const parser = new Parser({
  timeout: 10000,
});

const RSS_URL = 'https://cointelegraph.com/rss/tag/bitcoin';

/**
 * Get latest crypto news from CoinTelegraph
 * @returns {object} Top crypto news headlines
 */
async function getCryptoNews() {
  try {
    const feed = await parser.parseURL(RSS_URL);

    // Keep only the 10 most recent news
    const articles = feed.items.slice(0, 10).map((item) => ({
      title: item.title,
      source: 'CoinTelegraph',
      published_at: item.pubDate,
      url: item.link,
    }));

    return {
      success: true,
      data: {
        total_articles: articles.length,
        articles,
        summary: articles.map((a) => `[${a.source}] ${a.title}`).join('\n'),
      },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error('🚨 RSS News Feed Error:', error.message);
    // Fallback: return empty but not broken
    return {
      success: false,
      data: { total_articles: 0, articles: [], summary: 'Tidak ada berita tersedia saat ini.' },
      error: error.message,
      timestamp: new Date().toISOString(),
    };
  }
}

export { getCryptoNews };
