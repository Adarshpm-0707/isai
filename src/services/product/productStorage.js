import { UUID_REGEX, safeJsonParse } from '../../utils/asyncHelpers';

export const PRODUCTS_STORAGE_KEY = 'isai_tarang_products';
const DELETED_PRODUCTS_KEY = 'isai_deleted_product_ids';

export const OPTIONAL_PRODUCT_COLUMNS = [
  'instagram_url',
  'facebook_url',
  'color_name',
  'color_hex',
  'color_group',
  'sku',
  'hsn',
  'weight',
  'length',
  'width',
  'height',
];

export function getDeletedProductIds() {
  try {
    const raw =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem(DELETED_PRODUCTS_KEY)
        : null;
    if (!raw) return new Set();
    const parsed = safeJsonParse(raw, []);
    const list = Array.isArray(parsed) ? parsed : [];
    const validIds = list.filter((id) => UUID_REGEX.test(String(id)));
    if (validIds.length !== list.length && typeof localStorage !== 'undefined') {
      localStorage.setItem(DELETED_PRODUCTS_KEY, JSON.stringify(validIds));
    }
    return new Set(validIds.map((id) => String(id).toLowerCase().trim()));
  } catch {
    return new Set();
  }
}

export function saveDeletedProductId(id) {
  try {
    if (!id) return;
    const raw =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem(DELETED_PRODUCTS_KEY)
        : null;
    const list = safeJsonParse(raw, []);
    const str = String(id).toLowerCase().trim();
    if (!list.includes(str)) list.push(str);
    localStorage.setItem(DELETED_PRODUCTS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage error
  }
}

export function unmarkDeletedProduct(id = null, name = null, slug = null) {
  try {
    const raw =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem(DELETED_PRODUCTS_KEY)
        : null;
    if (!raw) return;
    const list = safeJsonParse(raw, []);
    const keysToRemove = new Set(
      [
        id ? String(id).toLowerCase().trim() : '',
        name ? String(name).toLowerCase().trim() : '',
        slug ? String(slug).toLowerCase().trim() : '',
      ].filter(Boolean)
    );
    const updated = list.filter(
      (item) => !keysToRemove.has(String(item).toLowerCase().trim())
    );
    localStorage.setItem(DELETED_PRODUCTS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage error
  }
}

export function cleanDemoProducts(list) {
  if (!Array.isArray(list)) return [];
  const deleted = getDeletedProductIds();
  return list.filter((p) => {
    if (!p) return false;
    const id = p.id ? String(p.id).toLowerCase().trim() : '';
    const rawId = p.id ? String(p.id) : '';
    if (id && deleted.has(id)) return false;
    if (rawId && deleted.has(rawId)) return false;
    return true;
  });
}

export function getLocalProducts() {
  try {
    const raw =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem(PRODUCTS_STORAGE_KEY)
        : null;
    const parsed = safeJsonParse(raw, []);
    return cleanDemoProducts(Array.isArray(parsed) ? parsed : []);
  } catch {
    return [];
  }
}

export function saveLocalProducts(prods) {
  const cleaned = cleanDemoProducts(prods);
  try {
    if (typeof localStorage !== 'undefined') {
      const prev = localStorage.getItem(PRODUCTS_STORAGE_KEY);
      const next = JSON.stringify(cleaned);
      if (prev === next) return;
      localStorage.setItem(PRODUCTS_STORAGE_KEY, next);
    }
  } catch (err) {
    console.warn('LocalStorage products quota notice:', err);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('isai:products_updated', { detail: cleaned }));
  }
}

function extractMissingOptionalColumn(error) {
  const raw = String(error?.message || '');
  if (!raw) return null;
  const lower = raw.toLowerCase();
  if (!lower.includes('column') && !lower.includes('schema cache')) {
    return null;
  }

  const postgrestMatch = raw.match(/find the '([^']+)' column/i);
  if (postgrestMatch && OPTIONAL_PRODUCT_COLUMNS.includes(postgrestMatch[1])) {
    return postgrestMatch[1];
  }

  const pgMatch = raw.match(
    /column\s+(?:[a-z0-9_]+\.)?"?([a-z0-9_]+)"?\s+(?:of\s+relation\s+"?[a-z0-9_]+"?\s+)?does not exist/i
  );
  if (pgMatch && OPTIONAL_PRODUCT_COLUMNS.includes(pgMatch[1])) {
    return pgMatch[1];
  }

  return null;
}

/**
 * Retries a Supabase insert/update by stripping ONLY the specific optional column(s)
 * missing from the live schema so valid fields like instagram_url & parcel sizes persist.
 */
export async function executeWithMissingColumnRetry(executeFn, payload) {
  const currentPayload = { ...payload };
  const stripped = [];

  for (let attempt = 0; attempt <= OPTIONAL_PRODUCT_COLUMNS.length; attempt += 1) {
    if (Object.keys(currentPayload).length === 0) {
      return { data: null, error: null, stripped };
    }
    const result = await executeFn(currentPayload);
    if (!result?.error) {
      return { ...result, stripped };
    }
    const missingCol = extractMissingOptionalColumn(result.error);
    if (!missingCol || !Object.prototype.hasOwnProperty.call(currentPayload, missingCol)) {
      return { ...result, stripped };
    }
    delete currentPayload[missingCol];
    stripped.push(missingCol);
    console.warn(
      `Supabase products table is missing optional column "${missingCol}"; saving all other fields.`
    );
  }

  return { data: null, error: new Error('Too many missing optional columns'), stripped };
}

export function mergeLocalOptionalFields(serverRows) {
  if (!Array.isArray(serverRows) || serverRows.length === 0) return serverRows;
  const local = getLocalProducts();
  if (!local.length) return serverRows;

  const byId = new Map(local.map((p) => [String(p.id), p]));
  return serverRows.map((row) => {
    const localRow = byId.get(String(row.id));
    if (!localRow) return row;

    const merged = { ...row };
    OPTIONAL_PRODUCT_COLUMNS.forEach((col) => {
      if (!Object.prototype.hasOwnProperty.call(row, col) && localRow[col]) {
        merged[col] = localRow[col];
      }
    });
    return merged;
  });
}

export function filterAndSortProducts(
  allProds = [],
  {
    category = null,
    search = '',
    minPrice = null,
    maxPrice = null,
    sortBy = 'newest',
  } = {}
) {
  let prods = [...(allProds || [])];

  if (category && category !== 'All') {
    prods = prods.filter(
      (p) => p.category?.toLowerCase() === category.toLowerCase()
    );
  }

  if (search && search.trim() !== '') {
    const q = search.trim().toLowerCase();
    prods = prods.filter(
      (p) =>
        p.name?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q) ||
        (p.description && p.description.toLowerCase().includes(q))
    );
  }

  if (minPrice !== null && minPrice !== '') {
    prods = prods.filter((p) => Number(p.price || 0) >= Number(minPrice));
  }

  if (maxPrice !== null && maxPrice !== '') {
    prods = prods.filter((p) => Number(p.price || 0) <= Number(maxPrice));
  }

  prods.sort((a, b) => {
    if (sortBy === 'price-asc' || sortBy === 'price-low-high') {
      return Number(a.price || 0) - Number(b.price || 0);
    }
    if (sortBy === 'price-desc' || sortBy === 'price-high-low') {
      return Number(b.price || 0) - Number(a.price || 0);
    }
    return new Date(b.created_at || 0) - new Date(a.created_at || 0);
  });

  return prods;
}
