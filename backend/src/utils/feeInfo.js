// Answers "how much is the fee on KES 8000?" using the LIVE rates from the Finance page.
// Only the fee for the price asked about is shown, never the whole tier table.
const { getFeeRates, rateFor, isFeeConfigured } = require('./financeSettings');

const FEE_WORDS = /\b(fee|fees|charge|charged|charges|commission|cut|deduct\w*|receive|payout|take home|get paid|safeswap take|safeswap charge)\b/i;
const PHONE_WORDS = /\b(phone|phones|smartphone|iphone|samsung|tecno|infinix|itel|redmi|xiaomi|oppo|vivo|pixel|huawei|nokia|realme)\b/i;
const GENERAL_WORDS = /\b(other|general|laptop|laptops|shoe|shoes|book|books|fridge|tv|clothes|furniture|item|items|bag|speaker)\b/i;

// Finds a KES amount in the message: 8000, 8,000, 8k, ksh 8000
function parseAmount(message) {
  const cleaned = String(message)
    .replace(/\b[a-f0-9]{24}\b/gi, ' ')
    .replace(/\b\d{15}\b/g, ' ');
  const re = /(\d[\d,]*(?:\.\d+)?)\s*(k\b)?/gi;
  let m;
  while ((m = re.exec(cleaned)) !== null) {
    let n = parseFloat(m[1].replace(/,/g, ''));
    if (!Number.isFinite(n)) continue;
    if (m[2]) n *= 1000;
    n = Math.round(n);
    if (n >= 1 && n <= 1000000) return n;
  }
  return null;
}

const fmt = (n) => Number(n).toLocaleString('en-KE');

function feeLine(label, rates, category, price) {
  const rate = rateFor(rates, category, price);
  const fee = Math.min(price, Math.round((price * rate) / 100));
  if (rate === 0 || fee === 0) {
    return `${label}: no fee at this price right now, so you would receive the full KES ${fmt(price)}.`;
  }
  return `${label}: ${rate}% fee = KES ${fmt(fee)}, so you would receive KES ${fmt(price - fee)}.`;
}

// Returns { reply } when the message is a fee question with a price, otherwise null
async function feeReply(message) {
  if (!FEE_WORDS.test(message)) return null;
  const price = parseAmount(message);
  if (!price) return null;

  if (!(await isFeeConfigured())) {
    return {
      reply:
        'SafeSwap may take a small service fee from the seller\'s payout. The exact fee is not available to show right now, so please visit the Support page for the current rates.',
    };
  }

  const rates = await getFeeRates();
  const isPhone = PHONE_WORDS.test(message);
  const isGeneral = GENERAL_WORDS.test(message);

  const lines = [];
  if (isPhone || !isGeneral) lines.push(feeLine(`Phone sold at KES ${fmt(price)}`, rates, 'phone', price));
  if (isGeneral || !isPhone) lines.push(feeLine(`Other item sold at KES ${fmt(price)}`, rates, 'general', price));

  const note =
    'The buyer pays the full listed or agreed price. The fee comes out of the seller\'s payout, and refunds carry no fee. Fees can change, so this is the current rate.';
  return { reply: `${lines.join('\n')}\n\n${note}` };
}

module.exports = { feeReply };