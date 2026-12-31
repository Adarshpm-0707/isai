import { getSupabaseClient } from '../lib/supabaseClient';
import { compressImage } from '../utils/imageCompressor';
import { generateProductSku } from '../utils/skuHelpers';
import { generateUUID, isValidUUID, withTimeout } from '../utils/asyncHelpers';
import {
  OPTIONAL_PRODUCT_COLUMNS,
  getLocalProducts,
  saveLocalProducts,
  saveDeletedProductId,
  unmarkDeletedProduct,
  executeWithMissingColumnRetry,
  mergeLocalOptionalFields,
  filterAndSortProducts,
} from './product/productStorage';
import {
  deductStockForItems,
  restoreStockForItems,
} from './product/productStockService';

const toOptionalNumber = (value) =>
  value !== null && value !== undefined && value !== '' ? Number(value) : null;

export const productService = {
  getLocalProducts,
  filterAndSortProducts,
  deductStockForItems,
  restoreStockForItems,

  async getProducts({
    category = null,
    search = '',
    minPrice = null,
    maxPrice = null,
    sortBy = 'newest',
    page = 1,
    limit = 100,
  } = {}) {
    try {
      let query = getSupabaseClient().from('products').select('*');

      if (category && category !== 'All') {
        query = query.eq('category', category);
      }
      if (search && search.trim() !== '') {
        query = query.ilike('name', `%${search.trim()}%`);
      }
      if (minPrice !== null && minPrice !== '') {
        query = query.gte('price', Number(minPrice));
      }
      if (maxPrice !== null && maxPrice !== '') {
        query = query.lte('price', Number(maxPrice));
      }

      if (sortBy === 'price-asc' || sortBy === 'price-low-high') {
        query = query.order('price', { ascending: true });
      } else if (sortBy === 'price-desc' || sortBy === 'price-high-low') {
        query = query.order('price', { ascending: false });
      } else {
        query = query.order('created_at', { ascending: false });
      }

      const from = (page - 1) * limit;
      const to = from + limit - 1;
      query = query.range(from, to);

      const { data, error } = await withTimeout(query, 5000);
      if (!error && Array.isArray(data)) {
        const mergedData = mergeLocalOptionalFields(data);
        saveLocalProducts(mergedData);

        const filtered = filterAndSortProducts(mergedData, {
          category,
          search,
          minPrice,
          maxPrice,
          sortBy,
        });

        return {
          products: filtered.slice(from, to + 1),
          total: filtered.length,
          page,
          totalPages: Math.ceil(filtered.length / limit) || 1,
        };
      }
    } catch (e) {
      console.warn('Supabase products fetch notice:', e?.message);
    }

    const localFiltered = filterAndSortProducts(getLocalProducts(), {
      category,
      search,
      minPrice,
      maxPrice,
      sortBy,
    });

    return {
      products: localFiltered.slice((page - 1) * limit, page * limit),
      total: localFiltered.length,
      page,
      totalPages: Math.ceil(localFiltered.length / limit) || 1,
    };
  },

  async getProductBySlug(slug) {
    if (!slug) return null;
    try {
      const { data, error } = await withTimeout(
        getSupabaseClient().from('products').select('*').eq('slug', slug).maybeSingle(),
        4000
      );
      if (!error && data) return data;
    } catch {
      // Fallback to local cache
    }
    return getLocalProducts().find((p) => p.slug === slug) || null;
  },

  async getProductById(id) {
    if (!id) return null;
    try {
      const { data, error } = await withTimeout(
        getSupabaseClient().from('products').select('*').eq('id', id).maybeSingle(),
        4000
      );
      if (!error && data) return mergeLocalOptionalFields([data])[0];
    } catch {
      // Fallback to local cache
    }
    return (
      getLocalProducts().find(
        (p) => p.id === id || String(p.id) === String(id) || p.slug === id
      ) || null
    );
  },

  async createProduct(productData) {
    const id = generateUUID();
    const slug =
      (productData.name || 'saree')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '') + `-${Date.now().toString(36)}`;

    unmarkDeletedProduct(id, productData.name, slug);

    const newProd = {
      ...productData,
      id,
      slug,
      created_at: new Date().toISOString(),
    };

    const payload = {
      id: newProd.id,
      name: newProd.name,
      slug: newProd.slug,
      description: newProd.description || null,
      price: Number(newProd.price || 0),
      discount_price: newProd.discount_price ? Number(newProd.discount_price) : null,
      stock: Number(newProd.stock || 0),
      category: newProd.category || null,
      category_id: isValidUUID(newProd.category_id) ? newProd.category_id : null,
      images: Array.isArray(newProd.images) ? newProd.images : null,
      cost: Number(newProd.cost || 0),
      instagram_url: newProd.instagram_url || null,
      facebook_url: newProd.facebook_url || null,
      color_name: newProd.color_name || null,
      color_hex: newProd.color_hex || null,
      color_group: newProd.color_group || null,
      sku: (newProd.sku && String(newProd.sku).trim()) || generateProductSku(newProd.name, newProd.id),
      hsn: newProd.hsn || null,
      weight: toOptionalNumber(newProd.weight),
      length: toOptionalNumber(newProd.length),
      width: toOptionalNumber(newProd.width),
      height: toOptionalNumber(newProd.height),
      created_at: newProd.created_at,
    };

    try {
      const { data, error } = await executeWithMissingColumnRetry(
        (cleanPayload) =>
          withTimeout(
            getSupabaseClient().from('products').insert(cleanPayload).select().maybeSingle(),
            5000
          ),
        payload
      );
      if (!error && data) {
        Object.assign(newProd, mergeLocalOptionalFields([{ ...newProd, ...data }])[0]);
        OPTIONAL_PRODUCT_COLUMNS.forEach((col) => {
          if (!Object.prototype.hasOwnProperty.call(data, col)) {
            newProd[col] = payload[col];
          }
        });
      } else if (error) {
        console.warn('Supabase product insert notice:', error.message);
      }
    } catch (err) {
      console.warn('Supabase product insert timeout:', err.message);
    }

    const local = getLocalProducts();
    saveLocalProducts([newProd, ...local.filter((p) => p.id !== newProd.id)]);
    return newProd;
  },

  async updateProduct(id, updates) {
    const payload = { ...updates };
    delete payload.id;
    if (payload.category_id && !isValidUUID(payload.category_id)) {
      payload.category_id = null;
    }
    if (
      Object.prototype.hasOwnProperty.call(payload, 'sku') &&
      (!payload.sku || !String(payload.sku).trim())
    ) {
      payload.sku = generateProductSku(payload.name || '', id);
    }

    try {
      const { error } = await executeWithMissingColumnRetry(
        (cleanPayload) =>
          withTimeout(
            getSupabaseClient().from('products').update(cleanPayload).eq('id', id).select().maybeSingle(),
            5000
          ),
        payload
      );
      if (error) {
        console.warn('Supabase product update notice:', error.message);
      }
    } catch (err) {
      console.warn('Supabase product update notice:', err.message);
    }

    const updated = getLocalProducts().map((p) =>
      p.id === id || String(p.id) === String(id)
        ? { ...p, ...updates, updated_at: new Date().toISOString() }
        : p
    );
    saveLocalProducts(updated);
    return { id, ...updates };
  },

  async deleteProduct(idOrProduct) {
    const id = typeof idOrProduct === 'object' ? idOrProduct?.id : idOrProduct;
    const local = getLocalProducts();
    const target =
      local.find((p) => p.id === id || String(p.id) === String(id)) ||
      (typeof idOrProduct === 'object' ? idOrProduct : null);

    saveDeletedProductId(id);

    try {
      await withTimeout(getSupabaseClient().from('products').delete().eq('id', id), 5000);
    } catch (err) {
      console.warn('Supabase product delete notice:', err.message);
    }

    const updated = local.filter((p) => {
      if (p.id === id || String(p.id) === String(id)) return false;
      if (target?.slug && p.slug === target.slug) return false;
      if (
        target?.name &&
        p.name &&
        p.name.toLowerCase().trim() === target.name.toLowerCase().trim()
      ) {
        return false;
      }
      return true;
    });

    saveLocalProducts(updated);
    return true;
  },

  async uploadProductImage(file) {
    if (!file) return '';

    const ALLOWED_IMAGE_TYPES = new Map([
      ['image/jpeg', 'jpg'],
      ['image/png', 'png'],
      ['image/webp', 'webp'],
    ]);
    const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

    const mime = String(file.type || '').toLowerCase();
    const safeExt = ALLOWED_IMAGE_TYPES.get(mime);
    if (!safeExt) {
      throw new Error('Only JPEG, PNG, and WebP images are allowed (SVG/HTML blocked for security).');
    }
    if (Number(file.size || 0) > MAX_IMAGE_BYTES) {
      throw new Error('Image size must be 5 MB or smaller.');
    }

    const compressedDataUrl = await compressImage(file, {
      maxWidth: 1000,
      maxHeight: 1000,
      quality: 0.75,
    });

    try {
      const fileName = `${generateUUID()}.${safeExt}`;
      const filePath = `products/${fileName}`;

      const client = getSupabaseClient();
      const { error: uploadError } = await withTimeout(
        client.storage.from('products').upload(filePath, file, { contentType: mime }),
        5000
      );

      if (!uploadError) {
        const { data } = client.storage.from('products').getPublicUrl(filePath);
        if (data?.publicUrl) return data.publicUrl;
      }
    } catch {
      // Cloud storage offline or timeout; use compressed data URL fallback
    }

    return compressedDataUrl;
  },
};
