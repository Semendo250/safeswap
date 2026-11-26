// Built-in SafeSwap knowledge base.
// Used in two ways:
//   1. As the fallback answers when no Gemini key is set (or Gemini is down / rate limited)
//   2. As the facts Gemini is allowed to use
// To change what the assistant says, edit the answers below.

const NO_MATCH =
  "I'm the SafeSwap Assistant, so I can only help with questions about SafeSwap, such as listing items, buying, payments, safe meetups, or your account. Try rephrasing your question, or visit the Support page and the team will help you.";

const OFF_TOPIC =
  'I can only help with questions about SafeSwap, like listing items, buying, payments, safe meetups and your account. Is there anything about SafeSwap I can help you with?';

const KNOWLEDGE = [
  {
    id: 'creator',
    title: 'Who built SafeSwap',
    keywords: ['who built', 'who made', 'who created', 'who developed', 'who owns', 'developer', 'creator', 'built by', 'made by', 'founder', 'who is behind'],
    answer: `SafeSwap was built by Douglas Semendo at Maseno University. If you have questions or feedback, please visit the Support page and the team will help you.`,
  },
  {
    id: 'about',
    title: 'What is SafeSwap',
    keywords: ['what is safeswap', 'about safeswap', 'what does safeswap do', 'what is this app', 'what is this'],
    answer: `SafeSwap is a campus marketplace where students can buy and sell items such as phones and other goods safely. It has verified users, safe meetup spots, M-Pesa payments, reviews and a complaints system to help keep deals safe.`,
  },
  {
    id: 'install',
    title: 'Installing the app',
    keywords: ['install', 'installing', 'pwa', 'add to home screen', 'home screen', 'download app', 'download the app', 'app store', 'play store'],
    answer: `You can install SafeSwap like an app, no app store needed.\nAndroid (Chrome): tap Install when the Install SafeSwap popup appears, or open the browser menu (three dots) and choose Install app or Add to Home screen.\niPhone (Safari): tap the Share button, then Add to Home Screen, then Add.\nComputer (Chrome or Edge): click the install icon in the address bar.`,
  },
  {
    id: 'signup',
    title: 'Creating an account',
    keywords: ['sign up', 'signup', 'register', 'create account', 'create an account', 'join', 'new account'],
    answer: `To create an account:\n1. Tap Sign up.\n2. Fill in your details and create a password.\n3. Wait for a few minutes to be approved.\nThen you can log in, list items and start buying.`,
  },
  {
    id: 'verify',
    title: 'Verification and OTP',
    keywords: ['verify', 'verification', 'verified', 'otp', 'one time code', 'code not received', 'badge'],
    answer: `After signing up you verify your account with a one-time code (OTP). Some accounts may also be asked to submit ID for review. Once approved, a verification badge shows on your profile, which helps others trust you. If your code did not arrive, wait a minute and request a new one, or visit the Support page.`,
  },
  {
    id: 'login',
    title: 'Login and password',
    keywords: ['login', 'log in', 'password', 'forgot password', 'reset password', 'forgot'],
    answer: `If you forgot your password, tap Log in, then Forgot password, and follow the steps to reset it. If you still cannot log in, please visit the Support page.`,
  },
  {
    id: 'sell',
    title: 'Selling an item',
    keywords: ['sell', 'selling', 'create listing', 'list my', 'list an item', 'post an item', 'post item', 'add item', 'upload', 'how to list'],
    answer: `To sell an item:\n1. Log in and tap Create listing.\n2. Add clear photos, a title, description, category and price.\n3. For phones, enter the IMEI. SafeSwap checks it against a blacklist of reported devices.\n4. Choose a safe meetup spot and submit.\nSome listings may be reviewed before they appear, so they might not show up straight away.`,
  },
  {
    id: 'buy',
    title: 'Buying an item',
    keywords: ['buy', 'buying', 'purchase', 'how to buy', 'how do i buy', 'order', 'browse'],
    answer: `To buy an item:\n1. Open Browse and find an item you like.\n2. Open the listing and check the seller's profile, rating and badges.\n3. Chat with the seller or make an offer.\n4. Pay through M-Pesa inside SafeSwap.\n5. Meet at a safe meetup spot and check the item before you finish the deal.`,
  },
  {
    id: 'offers',
    title: 'Offers and negotiating',
    keywords: ['offer', 'offers', 'negotiate', 'bargain', 'lower price', 'discount', 'haggle'],
    answer: `You can make an offer on a listing if you want to negotiate the price. The seller can accept or decline, and you will be notified when they respond. You can also chat with the seller about the price first.`,
  },
  {
    id: 'requests',
    title: 'Buy requests',
    keywords: ['request', 'requests', 'looking for', 'cannot find', 'cant find', 'wanted'],
    answer: `Cannot find what you want? Open Requests from the menu and post what you are looking for. Sellers can respond to your request, and you can open it to see the responses.`,
  },
  {
    id: 'payments',
    title: 'Payments and M-Pesa',
    keywords: ['pay', 'payment', 'payments', 'mpesa', 'm pesa', 'stk', 'paying', 'pin'],
    answer: `Payments are made with M-Pesa inside SafeSwap, so the transaction is recorded in the app. When you pay, you get an M-Pesa prompt on your phone to enter your PIN. Avoid paying outside the app. If something goes wrong with a payment, open a complaint from My purchases or visit the Support page.`,
  },
  {
    id: 'fees',
    title: 'Fees',
    keywords: ['fee', 'fees', 'charge', 'charges', 'commission', 'service fee', 'cost'],
    answer: `SafeSwap may charge a small service fee on a transaction. You can see the fee before you confirm a payment, so there are no surprises.`,
  },
  {
    id: 'refund',
    title: 'Payment problems and refunds',
    keywords: ['refund', 'money back', 'money deducted', 'payment failed', 'failed payment', 'did not receive', 'not received', 'never received', 'deducted'],
    answer: `If a payment failed, was deducted but did not go through, or you did not get your item, open My purchases, find the order and start a complaint. You can also visit the Support page with the details so the team can review it.`,
  },
  {
    id: 'safezones',
    title: 'Safe meetup spots',
    keywords: ['meetup', 'meet up', 'meet', 'meeting', 'safe zone', 'safe zones', 'safe spot', 'safe place', 'where to meet'],
    answer: `SafeSwap has recommended safe meetup spots, such as public campus locations. Choose one when you list an item or arrange a deal, meet during the day when possible, and check the item carefully before you finish the deal.`,
  },
  {
    id: 'imei',
    title: 'IMEI checks',
    keywords: ['imei', 'stolen', 'blacklist', 'blacklisted', 'stolen phone', 'fake phone'],
    answer: `IMEI is the unique number of a phone. SafeSwap checks phone IMEIs against a blacklist of reported or stolen devices. To see your phone's IMEI, dial *#06#. Always check that the IMEI on the phone matches the listing before you complete a deal.`,
  },
  {
    id: 'chat',
    title: 'Chatting with sellers',
    keywords: ['contact seller', 'message seller', 'chat', 'message', 'messages', 'inbox', 'talk to seller', 'text seller'],
    answer: `To contact a seller, open their listing and start a chat. All your conversations are in Messages (the chat icon at the top of the screen). Keep your conversations inside SafeSwap so they can help if you ever need to report a problem.`,
  },
  {
    id: 'report',
    title: 'Reporting scams and suspicious listings',
    keywords: ['report', 'scam', 'scammer', 'scammed', 'fraud', 'fake', 'suspicious', 'cheat', 'cheated'],
    answer: `If a listing or user looks suspicious or fake, open the listing and use the Report option, then describe what is wrong. Reports are reviewed by the team. Never send money outside SafeSwap to someone you do not trust.`,
  },
  {
    id: 'complaints',
    title: 'Complaints',
    keywords: ['complaint', 'complaints', 'dispute', 'disputes', 'my complaints', 'problem with order', 'problem with deal'],
    answer: `If you have a problem with a deal, open My complaints from your account menu to start or follow a complaint. You can also visit the Support page. Include details like the item, the seller and what went wrong so the team can help faster.`,
  },
  {
    id: 'block',
    title: 'Blocking users',
    keywords: ['block', 'blocked', 'blocking', 'harassing', 'harassment', 'stop someone'],
    answer: `You can block a user so they cannot contact you. Look for the Block option on their profile or in your chat. If someone is harassing you, please also report them or visit the Support page.`,
  },
  {
    id: 'saved',
    title: 'Saved items',
    keywords: ['save', 'saved', 'favorite', 'favorites', 'favourite', 'favourites', 'wishlist', 'bookmark'],
    answer: `Use the save button on a listing to save it. You can find your saved items under Saved items in your account menu.`,
  },
  {
    id: 'reviews',
    title: 'Reviews and ratings',
    keywords: ['review', 'reviews', 'rate', 'rating', 'ratings', 'trust score', 'stars'],
    answer: `After a deal you can leave a review for the other person. Ratings and reviews build a user's trust score, which helps others decide who to deal with. You can see ratings on a seller's profile.`,
  },
  {
    id: 'notifications',
    title: 'Notifications',
    keywords: ['notification', 'notifications', 'bell', 'alerts', 'push'],
    answer: `Tap the bell icon at the top to see your notifications. To get alerts on your phone, allow notifications when SafeSwap asks, and install SafeSwap on your home screen. If you are not getting alerts, check your browser or phone notification settings.`,
  },
  {
    id: 'profile',
    title: 'Profile',
    keywords: ['profile', 'profile picture', 'change name', 'edit account', 'my account', 'account settings'],
    answer: `Open Profile from the account menu (your picture at the top) to update your details and profile picture.`,
  },
  {
    id: 'dark',
    title: 'Dark mode',
    keywords: ['dark mode', 'light mode', 'theme', 'dark theme'],
    answer: `Tap the moon or sun icon at the top of the screen to switch between dark and light mode.`,
  },
  {
    id: 'safety',
    title: 'Safety tips',
    keywords: ['safety', 'safety tips', 'stay safe', 'avoid scams', 'is it safe', 'is safeswap safe', 'trust'],
    answer: `Safety tips: chat and pay through SafeSwap, meet at a safe meetup spot, check the item and its IMEI before finishing a deal, look at the seller's rating and badges, and never share your password or M-Pesa PIN. Report anything suspicious.`,
  },
  {
    id: 'support',
    title: 'Support',
    keywords: ['support', 'contact', 'contact us', 'contact support', 'help me', 'customer care', 'customer service', 'talk to human', 'talk to a person', 'delete account', 'email'],
    answer: `You can reach the team through the Support page. Describe your problem with as much detail as you can and they will help you.`,
  },
  {
    id: 'greeting',
    title: 'Greeting',
    skipAI: true,
    keywords: ['hi', 'hello', 'hey', 'good morning', 'good afternoon', 'good evening', 'how are you', 'habari', 'mambo'],
    answer: `Hi! I'm the SafeSwap Assistant. I can help with listing, buying, payments, safe meetups and your account. What would you like to know?`,
  },
  {
    id: 'thanks',
    title: 'Thanks',
    skipAI: true,
    keywords: ['thanks', 'thank you', 'asante', 'thx'],
    answer: `You're welcome! Let me know if you need anything else about SafeSwap.`,
  },
];

function normalize(s) {
  return ` ${String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
}

// Finds the best matching answer by keyword score. Returns NO_MATCH when nothing fits
// (this is also how off-topic questions get refused when no AI key is set).
function findAnswer(message) {
  const text = normalize(message);
  let best = null;
  let bestScore = 0;

  for (const entry of KNOWLEDGE) {
    let score = 0;
    for (const kw of entry.keywords) {
      const k = normalize(kw);
      const plural = k.slice(0, -1) + 's ';
      if (text.includes(k) || text.includes(plural)) {
        score += k.trim().split(' ').length;
      }
    }
    if (score > bestScore) {
      best = entry;
      bestScore = score;
    }
  }

  return best ? best.answer : NO_MATCH;
}

// Plain-text version of the knowledge base, given to Gemini as its only source of facts
function buildKnowledgeText() {
  return KNOWLEDGE.filter((e) => !e.skipAI)
    .map((e) => `${e.title}: ${e.answer}`)
    .join('\n\n');
}

module.exports = { KNOWLEDGE, NO_MATCH, OFF_TOPIC, findAnswer, buildKnowledgeText };