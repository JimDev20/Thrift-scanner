/** Unique id. crypto.randomUUID is missing on plain http and older phones. */
export const uid = (): string => {
  const a = crypto.getRandomValues(new Uint8Array(12));
  return Date.now().toString(36) + Array.from(a, (x) => x.toString(36).padStart(2, '0')).join('');
};
