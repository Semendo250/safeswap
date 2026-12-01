// Built-in SafeSwap knowledge base.
// Used as (1) the fallback answers when no AI key is set or the AI is down, and
// (2) the only facts the AI is allowed to use.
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
    keywords: ['what is safeswap', 'about safeswap', 'what does safeswap do', 'what is this app', 'what is this', 'what can i do here'],
    answer: `SafeSwap is a verified secondhand marketplace for Maseno University students. You can buy and sell phones and everyday items without the risk. It has IMEI-checked phone listings, verified student accounts, M-Pesa payments held until handover, campus safe meetup zones, in-app chat and alerts, and trust scores and reporting.`,
  },
  {
    id: 'install',
    title: 'Installing the app',
    keywords: ['install', 'installing', 'pwa', 'add to home screen', 'home screen', 'download app', 'download the app', 'app store', 'play store', 'apk'],
    answer: `You can install SafeSwap like an app, with no app store needed.\nAndroid (Chrome): tap Install when the Install SafeSwap popup appears, or open the browser menu (three dots) and choose Install app or Add to Home screen.\niPhone (Safari): tap the Share button, then Add to Home Screen, then Add.\nComputer (Chrome or Edge): click the install icon in the address bar.`,
  },
    {
    id: 'signup',
    title: 'Creating an account',
    keywords: ['sign up', 'signup', 'register', 'create account', 'create an account', 'join', 'new account', 'open an account'],
    answer: `To create an account:\n1. Tap Sign up.\n2. Enter your full name, email, Kenyan phone number (like 0712 345 678) and a password. A registration number and profile picture are optional.\n3. Your password needs at least 8 characters, with uppercase, lowercase, a number and a special character.\n4. Submit, then wait for approval. An admin approves new accounts manually, and you can log in once you are approved.\nOne phone number can only be used on one account.`,
  },
  {
    id: 'sell',
    title: 'Selling an item',
    keywords: ['sell', 'selling', 'create listing', 'list my', 'list an item', 'post an item', 'post item', 'add item', 'upload', 'how to list', 'listing'],
    answer: `To sell an item:\n1. Log in and tap Create listing.\n2. Choose the category (phone or other item), then add at least one photo, a title, a description and a price (KES 1 to 250,000).\n3. For phones, enter the 15-digit IMEI and upload one proof photo showing the phone's IMEI screen (dial *#06#) together with your National ID, School ID or School Temporary ID, both clearly visible.\n4. Submit. Phone listings are reviewed by an admin before they go live.\nAfter that, you pick a safe meetup spot and chat with buyers.`,
  },
  {
    id: 'listing-pending',
    title: 'Listing not showing',
    keywords: ['not showing', 'not visible', 'listing not showing', 'under review', 'waiting for review', 'cannot see my listing', 'cant see my listing', 'listing pending', 'my listing'],
    answer: `Phone listings are reviewed by an admin before they go live, and you get a notification as soon as yours is approved. Until then only you can see it. Flagged or blacklisted phones get extra checks. If it takes too long, visit the Support page.`,
  },
  {
    id: 'buy',
    title: 'Buying an item',
    keywords: ['buy', 'buying', 'purchase', 'how to buy', 'how do i buy', 'order', 'browse'],
    answer: `To buy an item:\n1. Open Browse and find an item you like.\n2. Open the listing and check the seller's trust score, rating and badges.\n3. Message the seller, and make an offer if you want to negotiate.\n4. Pay with M-Pesa inside SafeSwap. The money is held by SafeSwap.\n5. Meet at a safe meetup spot and check the item.\n6. Open the listing and confirm the handover once you have the item. That releases the payment to the seller.\nYou cannot buy your own listing, and only one payment can be in progress on an item at a time.`,
  },
  {
    id: 'requests',
    title: 'Buy requests',
    keywords: ['request', 'requests', 'looking for', 'cannot find', 'cant find', 'wanted', 'post a request'],
    answer: `Cannot find what you want? Open Requests from the menu and post what you are looking for. You need a title (3 to 100 characters), a category (phone or other item) and a budget (KES 1 to 250,000). A description is optional, up to 500 characters. Do not put phone numbers, emails or links in your request. You can have up to 5 open requests at a time, and each request stays open for 30 days. Sellers respond by offering one of their live listings, and only you can see the responses. Mark a request as fulfilled or closed when you are done. If an admin removes a request, you can edit and repost it up to 3 times.`,
  },
  {
    id: 'safezones',
    title: 'Safe meetup spots',
    keywords: ['meetup', 'meet up', 'meet', 'meeting', 'safe zone', 'safe zones', 'safe spot', 'safe place', 'where to meet'],
    answer: `SafeSwap has a list of safe campus meetup spots managed by the admins. The seller, or a buyer who has already messaged the seller, can pick one on the listing page. Changing the spot resets the meetup confirmation. Meet there, ideally during the day, and check the item carefully before you confirm the handover.`,
  },
 {
    id: 'refund',
    title: 'Refunds and item not as described',
    keywords: ['refund', 'money back', 'did not receive', 'not received', 'never received', 'not as described', 'wrong item', 'item is fake', 'faulty'],
    answer: `If the item is not as described, do not confirm the handover. Contact the team straight away with the listing name and what is wrong: WhatsApp 0741 891 787, call 0743 360 423, or email safeswap.support@gmail.com. You can also use the complaint form on the Support page. An admin will look into it, and refunds are decided by an admin after checking the deal.`,
  },
 {
    id: 'support',
    title: 'Support',
    keywords: ['support', 'contact', 'contact us', 'contact support', 'help me', 'customer care', 'customer service', 'talk to human', 'talk to a person', 'delete account', 'email', 'whatsapp', 'call you', 'phone number for support'],
    answer: `You can reach the SafeSwap team here:\nWhatsApp: 0741 891 787\nCall or SMS: 0743 360 423\nEmail: safeswap.support@gmail.com\nThe Support page also has a complaint form. Describe your problem with as much detail as you can and they will help you.`,
  },
 {
    id: 'purchases',
    title: 'My purchases',
    keywords: ['my purchases', 'purchases', 'order history', 'receipt', 'my orders'],
    answer: `Open My purchases from your account menu to see every payment you made. Statuses are: Waiting for M-Pesa, Paid and held by SafeSwap, Completed, Refunded, and Did not go through. Each card shows the seller, the date, the meetup spot and your M-Pesa receipt. For a paid item, tap Open listing to arrange the meetup and confirm the handover. If a payment failed but you were charged, message support from the Help page and include the M-Pesa receipt.`,
  },
  {
    id: 'payment-failed',
    title: 'Payment problems',
    keywords: ['payment failed', 'failed payment', 'money deducted', 'deducted', 'no prompt', 'prompt not coming', 'did not get prompt', 'cancel payment', 'wrong pin', 'insufficient', 'payment stuck', 'payment pending'],
    answer: `If you did not get the M-Pesa prompt, wait about a minute, then use the cancel option and try again. Common reasons for a failed payment are low M-Pesa balance, a wrong PIN, cancelling the prompt, or the prompt timing out. If money was deducted but the payment shows as failed, contact support with the item name and your M-Pesa receipt: WhatsApp 0741 891 787, call 0743 360 423, or email safeswap.support@gmail.com.`,
  },
  {
    id: 'approval',
    title: 'Account approval and verification',
    keywords: ['approval', 'approve', 'approved', 'not approved', 'waiting approval', 'pending approval', 'still waiting', 'verify', 'verification', 'verified', 'badge', 'rejected', 'cannot log in', 'cant log in', 'verification code', 'code not received', 'otp'],
    answer: `SafeSwap does not use email codes right now. After you sign up, an admin approves your account manually. Until then, logging in shows that your account is waiting for approval, so please try again a little later. Once approved, you can log in and a verification badge helps other people trust you. If you wait a long time, or your account was not approved, visit the Support page and the team will help. Signing up again puts your account back in the review queue.`,
  },
  {
    id: 'login',
    title: 'Login and password',
    keywords: ['login', 'log in', 'password', 'forgot password', 'reset password', 'forgot', 'change password', 'incorrect password', 'cannot login'],
        answer: `If you forgot your password, tap Log in, then Forgot password. Enter your registered email and phone number, and SafeSwap shows you a reset token. Then enter and confirm your new password to finish. The token works once and expires after 15 minutes. If your details do not match, or you still cannot log in, please visit the Support page. A new account can only log in after an admin has approved it.`,
  },
  {
    id: 'sell',
    title: 'Selling an item',
    keywords: ['sell', 'selling', 'create listing', 'list my', 'list an item', 'post an item', 'post item', 'add item', 'upload', 'how to list', 'listing'],
    answer: `To sell an item:\n1. Log in and tap Create listing.\n2. Choose the category (phone or other item), then add at least one photo, a title, a description and a price (KES 1 to 250,000).\n3. For phones, enter the 15-digit IMEI and upload one proof photo showing the phone's IMEI screen (dial *#06#) together with your National ID, School ID or School Temporary ID, both clearly visible.\n4. Submit. Phone listings are reviewed by an admin before they go live.\nAfter that, you pick a safe meetup spot and chat with buyers.`,
  },
  {
    id: 'listing-pending',
    title: 'Listing not showing',
    keywords: ['not showing', 'not visible', 'listing not showing', 'under review', 'waiting for review', 'cannot see my listing', 'cant see my listing', 'listing pending', 'my listing'],
    answer: `Phone listings are reviewed by an admin before they go live, and you get a notification as soon as yours is approved. Until then only you can see it. Flagged or blacklisted phones get extra checks. If it takes too long, visit the Support page.`,
  },
 {
    id: 'buy',
    title: 'Buying an item',
    keywords: ['buy', 'buying', 'purchase', 'how to buy', 'how do i buy', 'order', 'browse'],
    answer: `To buy an item:\n1. Open Browse and find an item you like.\n2. Open the listing and check the seller's trust score, rating and badges.\n3. Message the seller, and make an offer if you want to negotiate.\n4. Pay with M-Pesa inside SafeSwap. The money is held by SafeSwap.\n5. Meet at a safe meetup spot and check the item.\n6. Open the listing and confirm the handover once you have the item. That releases the payment to the seller.\nYou cannot buy your own listing, and only one payment can be in progress on an item at a time.`,
  },

  {
    id: 'offers',
    title: 'Offers and negotiating',
    keywords: ['offer', 'offers', 'negotiate', 'bargain', 'lower price', 'discount', 'haggle', 'counter offer', 'make an offer'],
    answer: `Offers are made inside the chat. Tap Make an offer, enter your price and send. The other person can accept, decline or counter. An offer cannot be higher than the asking price, and a new offer replaces your earlier open one. Offers expire if nobody responds in time. A seller can only send an offer to a buyer who has messaged them about that item. When an offer is accepted, the agreed price is the amount the buyer pays.`,
  },
 {
    id: 'requests',
    title: 'Buy requests',
    keywords: ['request', 'requests', 'looking for', 'cannot find', 'cant find', 'wanted', 'post a request'],
    answer: `Cannot find what you want? Open Requests from the menu and post what you are looking for. You need a title (3 to 100 characters), a category (phone or other item) and a budget (KES 1 to 250,000). A description is optional, up to 500 characters. Do not put phone numbers, emails or links in your request. You can have up to 5 open requests at a time, and each request stays open for 30 days. Sellers respond by offering one of their live listings, and only you can see the responses. Mark a request as fulfilled or closed when you are done. If an admin removes a request, you can edit and repost it up to 3 times.`,
  },
  {
    id: 'payments',
    title: 'Payments and M-Pesa',
    keywords: ['pay', 'payment', 'payments', 'mpesa', 'm pesa', 'stk', 'paying', 'pin', 'how do payments work', 'held'],
    answer: `You pay with M-Pesa inside SafeSwap. Enter your M-Pesa number, then approve the prompt that appears on your phone with your PIN. SafeSwap holds the payment, and it is released to the seller after you confirm the handover. Only confirm once you have the item and you are happy with it. Avoid paying outside the app. You can see all your payments under My purchases.`,
  },
  {
    id: 'payment-failed',
    title: 'Payment problems',
    keywords: ['payment failed', 'failed payment', 'money deducted', 'deducted', 'no prompt', 'prompt not coming', 'did not get prompt', 'cancel payment', 'wrong pin', 'insufficient', 'payment stuck', 'payment pending'],
    answer: `If you did not get the M-Pesa prompt, wait about a minute, then use the cancel option and try again. Common reasons for a failed payment are low M-Pesa balance, a wrong PIN, cancelling the prompt, or the prompt timing out. If money was deducted but the payment shows as failed, visit the Support page with the item name and your M-Pesa message so the team can check it.`,
  },
  {
    id: 'fees',
    title: 'Fees',
    keywords: ['fee', 'fees', 'charge', 'charges', 'commission', 'service fee', 'cost', 'how much does safeswap charge'],
        answer: `The buyer pays the listed or agreed price, with no extra fee on top. SafeSwap may take a small service fee from the seller's payout, and the fee depends on the price and the category (phones or other items). Refunds carry no fee. To see the exact fee, ask me for a price, for example: "What is the fee on a KES 8000 phone?"`,
  },
  {
    id: 'refund',
    title: 'Refunds and item not as described',
    keywords: ['refund', 'money back', 'did not receive', 'not received', 'never received', 'not as described', 'wrong item', 'item is fake', 'faulty'],
    answer: `If the item is not as described, do not confirm the handover. Contact the team through the Support page (WhatsApp, call, SMS, email or the complaint form) with the listing name and what is wrong, and an admin will look into it. Refunds are decided by an admin after checking the deal.`,
  },
 {
    id: 'safezones',
    title: 'Safe meetup spots',
    keywords: ['meetup', 'meet up', 'meet', 'meeting', 'safe zone', 'safe zones', 'safe spot', 'safe place', 'where to meet'],
    answer: `SafeSwap has a list of safe campus meetup spots managed by the admins. The seller, or a buyer who has already messaged the seller, can pick one on the listing page. Changing the spot resets the meetup confirmation. Meet there, ideally during the day, and check the item carefully before you confirm the handover.`,
  },
  {
    id: 'imei',
    title: 'IMEI checks',
    keywords: ['imei', 'stolen', 'blacklist', 'blacklisted', 'stolen phone', 'fake phone', 'proof photo'],
    answer: `Every phone has a unique 15-digit IMEI number. For phone listings, the seller must enter a valid IMEI (it is checked with the standard IMEI checksum), SafeSwap compares it with its blacklist of blocked devices, and the seller uploads a proof photo of the IMEI screen (dial *#06#) with their ID. An admin reviews the listing before it goes live. The check lowers the risk but is not a guarantee, so always dial *#06# at the meetup and make sure the IMEI matches the listing before you confirm.`,
  },
  {
    id: 'chat',
    title: 'Chatting with sellers',
    keywords: ['contact seller', 'message seller', 'chat', 'message', 'messages', 'inbox', 'talk to seller', 'text seller', 'delete message'],
    answer: `To contact a seller, open their listing and start a chat. All your conversations are in Messages (the chat icon at the top). You can see when the other person is online or typing, and you can delete a message for yourself or for everyone. Keep your conversations inside SafeSwap so the team can help if you ever need to report a problem.`,
  },
  {
    id: 'report',
    title: 'Reporting suspicious listings',
    keywords: ['report', 'scam', 'scammer', 'scammed', 'fraud', 'fake', 'suspicious', 'cheat', 'cheated', 'report listing'],
    answer: `If a listing looks suspicious, open the listing (or the three-dot menu in the chat) and choose Report listing. You can report it as suspected stolen, suspicious price, fake listing or other, and add details. Admins review every report, remove listings that break the rules, and can lower a seller's trust score or ban the account. Never send money outside SafeSwap to someone you do not trust.`,
  },
  {
    id: 'complaints',
    title: 'Complaints',
    keywords: ['complaint', 'complaints', 'dispute', 'disputes', 'my complaints', 'problem with order', 'problem with deal', 'make a complaint'],
    answer: `To make a complaint, use the complaint form on the Support page, or open My complaints from your account menu to follow one you already sent. Include the item, the seller and what went wrong so the team can help faster. You can also reach the team on WhatsApp, by call, SMS or email, all listed on the Support page.`,
  },
  {
    id: 'block',
    title: 'Blocking users',
    keywords: ['block', 'blocked', 'blocking', 'harassing', 'harassment', 'stop someone', 'unblock'],
    answer: `To block someone, open your chat with them, tap the three-dot menu and choose Block user. Neither of you can then message or send offers to the other until you unblock them from the same menu. If someone is harassing you, please also report it through the Support page.`,
  },
  {
    id: 'saved',
    title: 'Saved items',
    keywords: ['save', 'saved', 'favorite', 'favorites', 'favourite', 'favourites', 'wishlist', 'bookmark', 'heart'],
    answer: `Tap the heart on a listing to save it. You can find your saved items under Saved items in your account menu.`,
  },
  {
    id: 'reviews',
    title: 'Reviews, ratings and trust score',
    keywords: ['review', 'reviews', 'rate', 'rating', 'ratings', 'trust score', 'stars', 'trust'],
    answer: `Ratings, reviews, completed sales and reports build each user's trust score, which helps others decide who to deal with. You can see a seller's trust score, rating and verification badge on their profile and on their listings.`,
  },
  {
    id: 'notifications',
    title: 'Notifications',
    keywords: ['notification', 'notifications', 'bell', 'alerts', 'push', 'not getting notifications'],
    answer: `Open the bell icon and tap Turn on, then allow notifications when asked. If you blocked them earlier, allow them again in your browser or phone settings for SafeSwap, then reload the app. Installing SafeSwap on your home screen also helps alerts arrive reliably.`,
  },
  {
    id: 'profile',
    title: 'Profile',
    keywords: ['profile', 'profile picture', 'change name', 'edit account', 'my account', 'account settings', 'change phone', 'change number', 'change location', 'edit profile'],
    answer: `Open Profile from your account menu (your picture at the top), go to the Edit profile tab, update your phone number, location or profile picture, and save. A phone number can only be used on one account.`,
  },
  {
    id: 'purchases',
    title: 'My purchases',
    keywords: ['my purchases', 'purchases', 'order history', 'receipt', 'my orders', 'confirm handover', 'handover'],
    answer: `Open My purchases from your account menu to see your payments, their status, the seller, the meetup spot and your M-Pesa receipt. Only confirm the handover once you have the item and you are happy with it.`,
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
    keywords: ['safety', 'safety tips', 'stay safe', 'avoid scams', 'is it safe', 'is safeswap safe'],
    answer: `Safety tips: chat and pay through SafeSwap, meet at a safe meetup spot, check the item and its IMEI before you confirm a handover, look at the seller's trust score and badges, and never share your password or M-Pesa PIN. Report anything suspicious.`,
  },
  {
    id: 'support',
    title: 'Support',
    keywords: ['support', 'contact', 'contact us', 'contact support', 'help me', 'customer care', 'customer service', 'talk to human', 'talk to a person', 'delete account', 'email', 'whatsapp', 'call you', 'phone number for support'],
    answer: `You can reach the team on the Support page: WhatsApp, call, SMS or email, plus a complaint form. Describe your problem with as much detail as you can and they will help you.`,
  },
      {
    id: 'handover',
    title: 'Confirming the handover',
    keywords: ['handover', 'confirm handover', 'confirm meetup', 'confirm item', 'release payment', 'release money', 'when does seller get paid', 'seller get paid', 'received the item', 'qr', 'qr code', 'scan', 'scan code'],
    answer: `After you pay, SafeSwap holds the money. Meet the seller at the safe meetup spot and check the item. When you are happy, the seller opens the listing and taps Show handover QR. You open the same listing, tap Scan to confirm, and scan the seller's QR code. If your camera does not work, type the 6-digit code under the QR instead. You then see the amount and confirm, and the payment is released and the deal is marked complete. The QR expires after a few minutes, so ask for a new one if it times out. Never scan or confirm before you have the item, and never scan a QR that someone sends you as a picture. Only the buyer who paid can scan it. If something is wrong, do not confirm. Contact support instead.`,
  },
  {
    id: 'manage-listing',
    title: 'Managing your listings',
    keywords: ['renew', 'renew listing', 'expired', 'expire', 'edit listing', 'edit my listing', 'change price', 'delete listing', 'mark unavailable', 'unavailable', 'sold elsewhere', 'relist', 'my listings'],
    answer: `Listings that stay up for a long time can expire, and you can renew a live or expired listing. You can edit the title (3 to 100 characters), description (up to 1000 characters) and price (KES 1 to 250,000). Editing is blocked while a payment is in progress. If you sold the item elsewhere, mark it as sold elsewhere or unavailable, and you can make it available again later. A listing with payment history cannot be deleted, so mark it unavailable instead. A phone that was flagged as blacklisted cannot be renewed or made available again, so contact Support for help.`,
  },
    {
    id: 'admins',
    title: 'Admins and the SafeSwap team',
    keywords: ['admin', 'admins', 'who is the admin', 'who runs safeswap', 'who manages', 'moderator', 'moderators', 'who approves', 'who reviews'],
    answer: `SafeSwap is run by a small team of admins. They approve new accounts, review phone listings and reports, and handle complaints and payment problems. For safety, admin names are not shared, and an admin will never ask for your password or M-Pesa PIN. To reach the team, use WhatsApp 0741 891 787, call or SMS 0743 360 423, email safeswap.support@gmail.com, or the complaint form on the Support page.`,
  },
    {
    id: 'referral',
    title: 'Invite a friend and earn a fee discount',
    keywords: ['referral', 'refer', 'invite', 'invite a friend', 'referral code', 'promo code', 'fee discount', 'discount code', 'reward', 'rewards'],
    answer: `Invite a friend and you both get a discount on the SafeSwap service fee. Open Profile, then Sales, and find the Invite friends card to see your code and share link. Your friend enters your code when signing up and gets a fee discount on their next sale. You get the same discount after their first deal is completed. The discount applies to the service fee that is taken from a seller's payout, so buyers do not pay a fee anyway. There is a limit to how many discounts one person can collect.`,
  },
  {
    id: 'lowdata',
    title: 'Low-data mode',
    keywords: ['low data', 'low-data', 'data saver', 'save data', 'bundles', 'bundle', 'data bundle', 'slow internet', 'images too big', 'use less data'],
    answer: `Turn on Low-data mode at the bottom of any page (Footer) or in Profile, Edit profile. It loads smaller pictures, shows fewer listings at a time with a Show more button, and compresses the photos you upload so they use less of your bundles. It also turns on automatically if your phone's data saver is on.`,
  },
  {
    id: 'language',
    title: 'Changing language',
    keywords: ['swahili', 'kiswahili', 'language', 'change language', 'english', 'lugha'],
    answer: `Tap the SW or EN button at the top of the screen to switch between English and Kiswahili. You can also choose the language at the bottom of any page. The main screens are translated, and the assistant replies in Kiswahili when Kiswahili is selected.`,
  },
];

function normalize(s) {
  return ` ${String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
}

// Finds the best matching answer by keyword score. Returns NO_MATCH when nothing fits
// (this is also how off-topic questions get refused when no AI key is set).
function findEntry(message) {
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
  return best;
}

// Finds the best matching answer by keyword score. Returns NO_MATCH when nothing fits
// (this is also how off-topic questions get refused when no AI key is set).
function findAnswer(message) {
  const entry = findEntry(message);
  return entry ? entry.answer : NO_MATCH;
}

// The topic id of a message (or null), used for the admin statistics
function findTopic(message) {
  const entry = findEntry(message);
  return entry ? entry.id : null;
}

// Plain-text version of the knowledge base, given to the AI as its only source of facts
function buildKnowledgeText() {
  return KNOWLEDGE.map((e) => `${e.title}: ${e.answer}`).join('\n\n');
}

// ---------- Small talk (hi, thanks, ok, bye...) ----------
// Short messages made ONLY of these words get a friendly reply and are never refused.
// A message that also has a real question ("hi how do I pay") is not small talk.
const SMALL_TALK = [
  {
    id: 'farewell',
    reply: 'Bye! Come back anytime if you need help with SafeSwap. Stay safe!',
    phrases: [
      'bye bye', 'goodbye', 'good bye', 'bye', 'see you later', 'see you soon', 'see you', 'see ya',
      'later', 'take care', 'good night', 'goodnight', 'night', 'cya', 'talk later', 'ttyl',
      'gotta go', 'have to go', 'kwaheri', 'tutaonana', 'usiku mwema',
    ],
  },
  {
    id: 'thanks',
    reply: "You're welcome! Let me know if you need anything else about SafeSwap.",
    phrases: [
      'thank you', 'thank u', 'thanks', 'thx', 'ty', 'much appreciated', 'appreciate it',
      'asante sana', 'asante',
    ],
  },
  {
    id: 'howareyou',
    reply: "I'm doing great, thanks for asking! How can I help you with SafeSwap today?",
    phrases: [
      'how are you', 'how are u', 'how r u', 'how do you do', 'hows it going', 'how is it going',
      'whats up', 'wassup', 'sup', 'u good', 'you good', 'niaje', 'habari yako',
    ],
  },
  {
    id: 'greeting',
    reply: "Hi! I'm the SafeSwap Assistant. I can help with listing, buying, payments, safe meetups and your account. What would you like to know?",
    phrases: [
      'good morning', 'good afternoon', 'good evening', 'hello there', 'hi there', 'hey there',
      'hello', 'hallo', 'hey', 'hi', 'hii', 'yo', 'habari', 'mambo', 'vipi', 'jambo', 'sasa',
    ],
  },
  {
    id: 'ack',
    reply: 'Okay! Let me know if you have any question about SafeSwap.',
    phrases: [
      'alright then', 'sounds good', 'got it', 'i see', 'understood', 'noted', 'all good',
      'am fine', 'i am fine', 'im fine', 'am okay', 'i am okay', 'im okay', 'am good', 'i am good',
      'im good', 'am ok', 'im ok', 'i am ok', 'okay', 'okey', 'ok', 'kk', 'k', 'alright', 'fine',
      'cool', 'great', 'nice', 'good', 'perfect', 'awesome', 'wow', 'lol', 'haha', 'hehe',
      'yes', 'yeah', 'yep', 'yup', 'no', 'nope', 'nah', 'sawa', 'poa', 'fresh', 'sure', 'well', 'hmm',
    ],
  },
];

// Longest phrases first, so "good night" is matched before "good"
const ALL_SMALL_TALK_PHRASES = SMALL_TALK.flatMap((c) => c.phrases.map((p) => ({ id: c.id, p })))
  .sort((a, b) => b.p.length - a.p.length);

// Harmless extra words that may sit next to small talk ("thanks a lot", "ok then", "bye for now")
const FILLER = new Set([
  'a', 'lot', 'so', 'much', 'very', 'too', 'again', 'now', 'then', 'there', 'for', 'the', 'all',
  'everything', 'you', 'u', 'am', 'i', 'im', 'we', 'will', 'please', 'pls', 'my', 'friend', 'bro',
  'sir', 'madam', 'and', 'also', 'just', 'thats', 'that', 'is', 'it', 'its', 'sana', 'tu',
]);

const SMALL_TALK_PRIORITY = ['farewell', 'thanks', 'howareyou', 'greeting', 'ack'];

// Returns a friendly reply if the whole message is small talk, otherwise null.
function smallTalkReply(message) {
  let text = ` ${String(message).toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `;
  if (text.trim().split(' ').length > 8) return null;

  const matched = new Set();
  for (const { id, p } of ALL_SMALL_TALK_PHRASES) {
    const re = new RegExp(`(?<= )${p}(?= )`, 'g');
    if (re.test(text)) {
      matched.add(id);
      text = text.replace(new RegExp(`(?<= )${p}(?= )`, 'g'), ' ');
    }
  }
  if (matched.size === 0) return null;

  const leftover = text.split(' ').filter((w) => w && !FILLER.has(w));
  if (leftover.length > 0) return null; // there is a real question in here

  for (const id of SMALL_TALK_PRIORITY) {
    if (matched.has(id)) return SMALL_TALK.find((c) => c.id === id).reply;
  }
  return null;
}

module.exports = { KNOWLEDGE, NO_MATCH, OFF_TOPIC, findAnswer, findTopic, buildKnowledgeText, smallTalkReply };