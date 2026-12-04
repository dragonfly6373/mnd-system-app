// Input rules for the publishable keys screen. The backend decides (PublishableKeyStaffService and the DTOs);
// these checks only save a round trip and say what is wrong in the person's words.
export const MAX_TITLE = 255;
export const MAX_CHANNELS = 20;
const ID_PATTERN = /^[^\s/?#\\]{1,255}$/;

/** @returns {string|null} the problem, or null */
export function validateStoreId(value) {
  const text = (value ?? '').trim();
  if (!text) return 'Enter the store ID.';
  if (!ID_PATTERN.test(text)) return 'The store ID has no spaces or slashes and is at most 255 characters.';
  return null;
}

export function validateTitle(value) {
  const text = (value ?? '').trim();
  if (!text) return 'Enter a title for the key.';
  if (text.length > MAX_TITLE) return `The title is at most ${MAX_TITLE} characters.`;
  return null;
}

/**
 * Parses a typed list of sales channel IDs (commas, spaces or new lines). No route lists channels, so the IDs are typed.
 * @returns {{ ids: string[] } | { error: string }}
 */
export function parseChannelIds(text, what = 'sales channel IDs') {
  const ids = [...new Set((text ?? '').split(/[\s,;]+/).filter(Boolean))];
  if (ids.length > MAX_CHANNELS) return { error: `At most ${MAX_CHANNELS} ${what} at a time.` };
  if (ids.some((id) => !ID_PATTERN.test(id))) return { error: `Each of the ${what} is at most 255 characters, with no slashes.` };
  return { ids };
}

/** Checks the two lists of a channel change. @returns {{ add: string[], remove: string[] } | { error: string }} */
export function parseChannelChange(addText, removeText) {
  const add = parseChannelIds(addText, 'channel IDs to add');
  if (add.error) return { error: add.error };
  const remove = parseChannelIds(removeText, 'channel IDs to remove');
  if (remove.error) return { error: remove.error };
  if (!add.ids.length && !remove.ids.length) return { error: 'Enter at least one channel ID to add or to remove.' };
  const both = add.ids.filter((id) => remove.ids.includes(id));
  if (both.length) return { error: `A channel cannot be added and removed in one change: ${both.join(', ')}.` };
  return { add: add.ids, remove: remove.ids };
}
