// Input rules for the UI defaults screen. The backend decides (UiConfigurationService: key pattern, 64 KB limit);
// these checks only save a round trip and say what is wrong in the person's words.
export const UI_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/;
export const MAX_CONFIGURATION_BYTES = 64 * 1024;

export const TargetKind = Object.freeze({ LAYOUT: 'layout', VIEW: 'view' });

/** Store ASSUMPTION (ADR-092 D1): a zone or entity named exactly this is refused on write (it is a route segment of the list). */
export const RESERVED_KEY = 'defaults';

/**
 * @param {{ reserved?: boolean }} [options]  true for a zone or entity name (not a view name): `defaults` is reserved
 * @returns {string|null} the problem, or null
 */
export function validateKey(value, what, { reserved = false } = {}) {
  const text = (value ?? '').trim();
  if (!text) return `Enter the ${what}.`;
  if (reserved && text === RESERVED_KEY) return `"${RESERVED_KEY}" is reserved by the platform and cannot be used as a ${what} name. Choose another name.`;
  if (!UI_KEY_PATTERN.test(text)) return `The ${what} must be 1 to 100 letters, digits, or . _ : - and start with a letter or digit.`;
  return null;
}

/** An empty view name means the backend's default view name, so the field is optional. */
export function validateViewName(value) {
  const text = (value ?? '').trim();
  return text ? validateKey(text, 'view name') : null;
}

/**
 * Parses the editor text into the configuration object the backend takes.
 * @returns {{ value: object } | { error: string }}
 */
export function parseConfiguration(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: 'The configuration is not valid JSON.' };
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return { error: 'The configuration must be one JSON object, not a list or a single value.' };
  if (new TextEncoder().encode(JSON.stringify(parsed)).length > MAX_CONFIGURATION_BYTES) return { error: 'The configuration is larger than 64 KB.' };
  return { value: parsed };
}

export const formatConfiguration = (configuration) => (configuration ? JSON.stringify(configuration, null, 2) : '');
