// Pure rules of the event outbox screen (SYS-018). The URL holds the filters as strings; this turns them into request
// parameters the backend accepts (store ADR-090: limit 1-100, page 0-10000, type at most 80 characters).
export const EVENT_STATES = Object.freeze(['pending', 'processed', 'dead']);
export const DEFAULT_LIMIT = 20;
export const LIMIT_OPTIONS = Object.freeze([20, 50, 100]);
export const MAX_PAGE = 10000;
export const MAX_TYPE_LENGTH = 80;

/** URL defaults for `useUrlFilters` (strings; '' = any). */
export const EVENT_FILTER_DEFAULTS = Object.freeze({ state: '', type: '', page: '0', limit: String(DEFAULT_LIMIT) });

const integer = (text, min, max, fallback) => {
  const n = /^\d+$/.test(text ?? '') ? Number(text) : NaN;
  return Number.isSafeInteger(n) && n >= min && n <= max ? n : fallback;
};

/** A hand-edited URL never reaches the backend as an invalid request: bad values fall back to the defaults. */
export function toListParams(filters) {
  return {
    state: EVENT_STATES.includes(filters.state) ? filters.state : '',
    type: (filters.type ?? '').trim().slice(0, MAX_TYPE_LENGTH),
    page: integer(filters.page, 0, MAX_PAGE, 0),
    limit: integer(filters.limit, 1, 100, DEFAULT_LIMIT),
  };
}

/** @returns {string|null} a message for the type field, or null */
export function validateType(value) {
  return value.trim().length > MAX_TYPE_LENGTH ? `Use at most ${MAX_TYPE_LENGTH} characters.` : null;
}

/** An outcome of a requeue request, from the failure (`null` error = success). Branches on the HTTP status (RULES §9). */
export function requeueOutcome(error) {
  if (!error) return 'requeued';
  if (error.kind === 'conflict') return 'already-handled';
  if (error.kind === 'not-found') return 'not-found';
  if (error.kind === 'forbidden') return 'forbidden';
  return 'failed';
}
