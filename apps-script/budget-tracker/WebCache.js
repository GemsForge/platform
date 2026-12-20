/**
 * GemsForge Budget Dashboard v1.9.0 · Mobile dashboard cache
 * Part of the BudgetTracker project. All .gs files share one global scope.
 *
 * Reading the workbook takes several seconds, so the mobile dashboard keeps the
 * last result for a few minutes. Any save, any edit in Sheets (onEdit), and the
 * Refresh button clear it, so the dashboard never shows numbers older than an edit.
 */
const TRACKER_CACHE_SECONDS = 300;
const TRACKER_LAYOUT_CACHE_SECONDS = 3600;

function trackerCache_() {
  try { return CacheService.getScriptCache(); } catch (_) { return null; }
}

function trackerCacheKey_(ss, name) {
  return 'gf:' + name + ':' + ss.getId();
}

function trackerCacheGet_(ss, name) {
  const cache = trackerCache_();
  if (!cache || !ss) return null;
  try {
    const text = cache.get(trackerCacheKey_(ss, name));
    return text ? JSON.parse(text) : null;
  } catch (_) {
    return null;
  }
}

function trackerCachePut_(ss, name, value, seconds = TRACKER_CACHE_SECONDS) {
  const cache = trackerCache_();
  if (!cache || !ss) return;
  try { cache.put(trackerCacheKey_(ss, name), JSON.stringify(value), seconds); } catch (_) {}
}

/** Clears cached dashboard data. Layout stays cached; it changes only when formatting is rebuilt. */
function trackerCacheClear_(ss) {
  const cache = trackerCache_();
  if (!cache || !ss) return;
  try { cache.remove(trackerCacheKey_(ss, 'payload')); } catch (_) {}
}

/** Same check as trackerLayoutReady_, remembered for an hour after it passes. */
function trackerLayoutReadyCached_(ss) {
  if (trackerCacheGet_(ss, 'layout')) return true;
  const ready = trackerLayoutReady_(ss);
  if (ready) trackerCachePut_(ss, 'layout', true, TRACKER_LAYOUT_CACHE_SECONDS);
  return ready;
}

/** Entry options plus the overview, from cache when it is still valid for today. */
function trackerWebPayload_(ss, cachedOnly = false) {
  const today = trackerToday_(ss);
  const cached = trackerCacheGet_(ss, 'payload');
  if (cached && cached.today === today) return cached;
  if (cachedOnly) return null;
  const payload = Object.assign(trackerEntryOptions_(ss), { overview: trackerWebOverview_(ss) });
  trackerCachePut_(ss, 'payload', payload);
  return payload;
}
