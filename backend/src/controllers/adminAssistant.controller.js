const AssistantLog = require('../models/AssistantLog');
const { KNOWLEDGE } = require('../utils/safeswapKnowledge');

const TZ = '+03:00';
const TZ_OFFSET_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const TITLES = { other: 'Other (answered by AI)' };
KNOWLEDGE.forEach((e) => {
  TITLES[e.id] = e.title;
});
const NOT_TOPICS = ['smalltalk', 'unmatched', 'offtopic'];

function dayKey(date) {
  return new Date(date.getTime() + TZ_OFFSET_MS).toISOString().slice(0, 10);
}

// GET /api/admin/assistant-stats?days=7|30
async function getAssistantStats(req, res) {
  try {
    const days = parseInt(req.query.days, 10) === 30 ? 30 : 7;
    const keys = [];
    for (let i = days - 1; i >= 0; i -= 1) keys.push(dayKey(new Date(Date.now() - i * DAY_MS)));
    const since = new Date(`${keys[0]}T00:00:00+03:00`);
    const match = { createdAt: { $gte: since } };

    const [total, sourceRows, loginRows, topicRows, dayRows, unansweredRows] = await Promise.all([
      AssistantLog.countDocuments(match),
      AssistantLog.aggregate([{ $match: match }, { $group: { _id: '$source', count: { $sum: 1 } } }]),
      AssistantLog.aggregate([{ $match: match }, { $group: { _id: '$loggedIn', count: { $sum: 1 } } }]),
      AssistantLog.aggregate([
        { $match: { ...match, topic: { $nin: NOT_TOPICS } } },
        { $group: { _id: '$topic', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 15 },
      ]),
      AssistantLog.aggregate([
        { $match: match },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TZ } }, count: { $sum: 1 } } },
      ]),
      AssistantLog.aggregate([
        { $match: { ...match, unanswered: true, text: { $exists: true } } },
        { $group: { _id: { $toLower: '$text' }, count: { $sum: 1 }, last: { $max: '$createdAt' } } },
        { $sort: { count: -1, last: -1 } },
        { $limit: 50 },
      ]),
    ]);

    const bySource = { ai: 0, kb: 0, smalltalk: 0, fee: 0 };
    sourceRows.forEach((r) => {
      bySource[r._id] = r.count;
    });
    const loggedIn = (loginRows.find((r) => r._id === true) || {}).count || 0;
    const perDay = new Map(dayRows.map((r) => [r._id, r.count]));

    res.json({
      days,
      total,
      loggedIn,
      visitors: total - loggedIn,
      bySource,
      unansweredCount: unansweredRows.reduce((n, r) => n + r.count, 0),
      topics: topicRows.map((r) => ({ topic: r._id, title: TITLES[r._id] || r._id, count: r.count })),
      perDay: keys.map((date) => ({ date, count: perDay.get(date) || 0 })),
      unanswered: unansweredRows.map((r) => ({ text: r._id, count: r.count, last: r.last })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = { getAssistantStats };