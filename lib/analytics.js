/**
 * Pure learning analytics for the History dashboard. Works on normalized
 * state data and does not mutate it. All dates are bucketed in local time so
 * "today" and the 7-day charts line up with the user's clock.
 */

function dateKey(date) {
  const d = new Date(date);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function dayStart(now, offset = 0) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d;
}

function avgOf(sessions) {
  const scores = sessions
    .filter((s) => !s.skipped && s.score != null && Number.isFinite(Number(s.score)))
    .map((s) => Number(s.score));
  if (!scores.length) return null;
  return Math.round(scores.reduce((sum, n) => sum + n, 0) / scores.length);
}

function isGraded(s) {
  return !s.skipped && s.score != null && Number.isFinite(Number(s.score));
}

export function buildAnalytics(data, now = Date.now()) {
  const articles = (data.articles || []).filter((a) => !a.deletedAt);
  const articleById = new Map(articles.map((a) => [a.id, a]));
  const sessions = (data.sessions || []).map((s) => ({
    ...s,
    mode: s.mode || (articleById.get(s.articleId) && articleById.get(s.articleId).mode) || 'text'
  }));

  /* Forecast: seven local-day buckets starting today. The first bucket also
   * includes overdue cards so "today" reflects what is actually waiting. */
  const forecast = [];
  for (let i = 0; i < 7; i += 1) {
    const start = dayStart(now, i);
    const end = dayStart(now, i + 1);
    const count = articles.filter((a) => {
      const at = Date.parse(a.dueAt);
      if (!Number.isFinite(at)) return false;
      return i === 0 ? at < end.getTime() : at >= start.getTime() && at < end.getTime();
    }).length;
    forecast.push({ date: dateKey(start), count });
  }
  const overdue = articles.filter((a) => {
    const at = Date.parse(a.dueAt);
    return Number.isFinite(at) && at < now;
  }).length;

  /* Last seven days of activity, oldest first. */
  const weekDays = [];
  for (let i = 6; i >= 0; i -= 1) {
    const start = dayStart(now, -i);
    const end = dayStart(now, -i + 1);
    const inDay = sessions.filter((s) => {
      const at = Date.parse(s.at);
      return Number.isFinite(at) && at >= start.getTime() && at < end.getTime();
    });
    weekDays.push({
      date: dateKey(start),
      count: inDay.length,
      graded: inDay.filter(isGraded).length,
      avg: avgOf(inDay)
    });
  }
  const weekSessions = sessions.filter((s) => {
    const at = Date.parse(s.at);
    return Number.isFinite(at) && at >= dayStart(now, -6).getTime() && at < dayStart(now, 1).getTime();
  });

  /* Per-article trends (only articles that actually have attempts). */
  const byArticle = new Map();
  for (const s of sessions) {
    if (!byArticle.has(s.articleId)) byArticle.set(s.articleId, []);
    byArticle.get(s.articleId).push(s);
  }
  const articleRows = [];
  for (const [articleId, list] of byArticle) {
    const article = articleById.get(articleId);
    const title = article ? article.title : (list[list.length - 1] && list[list.length - 1].title) || articleId;
    const ordered = list.slice().sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    const graded = ordered.filter(isGraded);
    articleRows.push({
      id: articleId,
      title,
      mode: article ? article.mode : (ordered[ordered.length - 1].mode || 'text'),
      stage: article ? article.stage : null,
      dueAt: article ? article.dueAt : null,
      sessions: ordered.length,
      graded: graded.length,
      avgScore: avgOf(ordered),
      lastAt: ordered[ordered.length - 1].at,
      trend: ordered.slice(-12).map((s) => ({
        at: s.at,
        score: isGraded(s) ? Math.round(Number(s.score)) : null,
        skipped: !!s.skipped,
        rating: s.rating || null
      }))
    });
  }
  articleRows.sort((a, b) => Date.parse(b.lastAt) - Date.parse(a.lastAt) || a.title.localeCompare(b.title));

  /* Most-missed clauses across graded attempts. */
  const weakMap = new Map();
  for (const s of sessions) {
    for (const m of s.missing || []) {
      const text = String(m && m.text || '').trim();
      if (!text) continue;
      const sim = Number.isFinite(Number(m.sim)) ? Math.max(0, Math.min(1, Number(m.sim))) : 0;
      let entry = weakMap.get(text);
      if (!entry) {
        entry = { text, count: 0, simSum: 0, lastAt: s.at, articleId: s.articleId, articleTitle: s.title || '' };
        weakMap.set(text, entry);
      }
      entry.count += 1;
      entry.simSum += sim;
      if (Date.parse(s.at) >= Date.parse(entry.lastAt)) {
        entry.lastAt = s.at;
        entry.articleId = s.articleId;
        entry.articleTitle = s.title || entry.articleTitle;
      }
    }
  }
  const weakClauses = Array.from(weakMap.values())
    .map((w) => ({
      text: w.text,
      count: w.count,
      avgSim: Math.round((w.simSum / w.count) * 100) / 100,
      lastAt: w.lastAt,
      articleId: w.articleId,
      articleTitle: w.articleTitle
    }))
    .sort((a, b) => b.count - a.count || a.avgSim - b.avgSim || Date.parse(b.lastAt) - Date.parse(a.lastAt))
    .slice(0, 12);

  return {
    generatedAt: new Date(now).toISOString(),
    overdue,
    forecast,
    week: {
      days: weekDays,
      total: weekSessions.length,
      graded: weekSessions.filter(isGraded).length,
      avg: avgOf(weekSessions)
    },
    articles: articleRows,
    weakClauses,
    totals: {
      articles: articles.length,
      sessions: sessions.length,
      textSessions: sessions.filter((s) => (s.mode || 'text') === 'text').length,
      formulaSessions: sessions.filter((s) => s.mode === 'formula').length
    }
  };
}
