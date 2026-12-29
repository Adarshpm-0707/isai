/**
 * Heritage saree colour presets and helpers for variant grouping & hex normalization.
 */
export const SAREE_COLOR_PRESETS = [
  { name: 'Crimson Red', hex: '#9B111E' },
  { name: 'Royal Maroon', hex: '#631420' },
  { name: 'Kasavu Ivory', hex: '#F3EAD4' },
  { name: 'Temple Gold', hex: '#D4AF37' },
  { name: 'Peacock Blue', hex: '#0F4C81' },
  { name: 'Emerald Green', hex: '#145A32' },
  { name: 'Rani Pink', hex: '#C2185B' },
  { name: 'Mustard Gold', hex: '#C48A1D' },
  { name: 'Saffron Orange', hex: '#C86A27' },
  { name: 'Plum Violet', hex: '#5B2C6F' },
  { name: 'Dusty Rose', hex: '#B97A82' },
  { name: 'Midnight Black', hex: '#1C1C1C' },
  { name: 'Navy Blue', hex: '#1A237E' },
  { name: 'Copper Bronze', hex: '#8B4A2B' },
  { name: 'Pearl White', hex: '#F8F6F2' },
  { name: 'Teal Green', hex: '#0E6655' },
];

export function normalizeHexColor(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const withHash = raw.startsWith('#') ? raw : `#${raw}`;
  if (/^#[0-9a-fA-F]{6}$/.test(withHash)) {
    return withHash.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(withHash)) {
    const [, r, g, b] = withHash;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return '';
}

export function slugifyColorGroup(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

/**
 * Finds all products linked to the same color_group as the current product.
 * Always includes the current product so the active colour swatch stays highlighted.
 */
export function getColorVariants(currentProduct, allProducts = []) {
  if (!currentProduct) return [];

  const groupKey = String(currentProduct.color_group || '').trim().toLowerCase();
  const seen = new Set();
  const variants = [];

  const pushUnique = (item) => {
    if (!item?.id) return;
    const key = String(item.id);
    if (seen.has(key)) return;
    seen.add(key);
    variants.push(item);
  };

  if (groupKey) {
    (allProducts || []).forEach((item) => {
      if (!item?.color_group) return;
      if (String(item.color_group).trim().toLowerCase() === groupKey) {
        if (normalizeHexColor(item.color_hex) || (item.color_name && item.color_name.trim())) {
          pushUnique(item);
        }
      }
    });
  }

  // Ensure current product appears if it has a colour set
  if (normalizeHexColor(currentProduct.color_hex) || (currentProduct.color_name && currentProduct.color_name.trim())) {
    pushUnique(currentProduct);
  }

  // Stable order: oldest created first, falling back to name
  variants.sort((a, b) => {
    const tA = new Date(a.created_at || 0).getTime();
    const tB = new Date(b.created_at || 0).getTime();
    if (tA !== tB) return tA - tB;
    return String(a.color_name || a.name || '').localeCompare(String(b.color_name || b.name || ''));
  });

  return variants;
}
