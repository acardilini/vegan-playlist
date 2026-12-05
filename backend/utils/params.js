// Shared request-input parsing for the public routes.

// A positive safe integer from a path or query value, or null. Only plain digits count ('1e3' and '12abc' do not).
function parseId(v) {
  if (typeof v === 'number') return Number.isSafeInteger(v) && v > 0 ? v : null;
  if (typeof v !== 'string' || !/^[0-9]+$/.test(v)) return null;
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

// A finite number from a query value, or null (blank and non-numeric are "missing", not zero).
function toNumber(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string' || v.trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// Page and limit from a query object: a missing or non-numeric value falls back to its default, a number is
// clamped (page at least 1 and no more than MAX_PAGE, limit between 1 and maxLimit).
const MAX_PAGE = 1e6;
function clampPaging(query, { maxLimit = 100, defaultLimit = 20 } = {}) {
  const q = query || {};
  const p = toNumber(q.page);
  const l = toNumber(q.limit);
  const page = p === null ? 1 : Math.min(MAX_PAGE, Math.max(1, Math.floor(p)));
  const limit = l === null ? defaultLimit : Math.min(maxLimit, Math.max(1, Math.floor(l)));
  return { page, limit, offset: (page - 1) * limit };
}

module.exports = { parseId, clampPaging };
