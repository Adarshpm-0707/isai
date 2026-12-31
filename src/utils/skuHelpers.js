/**
 * Generates a clean, uppercase, Shiprocket-safe unique SKU (<= 50 chars)
 * from a product name and UUID/ID.
 */
export function generateProductSku(name = '', id = '') {
  const words = String(name || '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  let prefix = '';
  if (words.length >= 2) {
    prefix = words.map((w) => w[0]).join('').slice(0, 6);
  } else if (words.length === 1) {
    prefix = words[0].slice(0, 4);
  } else {
    prefix = 'SAREE';
  }

  const cleanId = String(id || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);

  const suffix = cleanId || Math.random().toString(36).slice(2, 8).toUpperCase();
  return `ISAI-${prefix}-${suffix}`.slice(0, 50);
}
