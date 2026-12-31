import { getSupabaseClient } from '../../lib/supabaseClient';
import { withTimeout } from '../../utils/asyncHelpers';
import { getLocalProducts, saveLocalProducts } from './productStorage';

function matchProductForItem(products, item) {
  const targetId = item.product_id || item.productId || item.product?.id || item.id;
  const targetSlug = item.slug || item.product?.slug;
  const targetName = (item.name || item.product?.name || '').toLowerCase().trim();

  return products.find((p) => {
    if (!p) return false;
    if (
      targetId &&
      (p.id === targetId ||
        String(p.id).toLowerCase() === String(targetId).toLowerCase() ||
        p.slug === targetId)
    ) {
      return true;
    }
    if (targetSlug && p.slug && String(p.slug).toLowerCase() === String(targetSlug).toLowerCase()) {
      return true;
    }
    if (targetName && p.name && p.name.toLowerCase().trim() === targetName) {
      return true;
    }
    return false;
  });
}

/**
 * Shared stock adjustment helper for both order deductions and cancellations/deletes.
 */
async function adjustStockForItems(items, direction) {
  if (!Array.isArray(items) || items.length === 0) return [];
  const updatedProducts = [...getLocalProducts()];
  const affected = [];

  for (const item of items) {
    if (!item) continue;
    const product = matchProductForItem(updatedProducts, item);
    if (!product) continue;

    const qty = Math.max(1, Number(item.quantity || item.qty || item.count || 1));
    const currentStock = Math.max(0, Number(product.stock) || 0);
    const newStock =
      direction === 'deduct' ? Math.max(0, currentStock - qty) : currentStock + qty;

    product.stock = newStock;
    product.updated_at = new Date().toISOString();
    affected.push({
      id: product.id,
      name: product.name,
      oldStock: currentStock,
      newStock,
      ...(direction === 'deduct' ? { deductQty: qty } : { restoreQty: qty }),
    });
  }

  if (affected.length > 0) {
    saveLocalProducts(updatedProducts);

    (async () => {
      const label = direction === 'deduct' ? 'deduct' : 'restore';
      for (const aff of affected) {
        try {
          await withTimeout(
            getSupabaseClient()
              .from('products')
              .update({ stock: aff.newStock })
              .eq('id', aff.id),
            2000
          );
        } catch (err) {
          console.warn(`Cloud stock ${label} notice:`, err?.message);
        }
      }
    })();
  }

  return affected;
}

export const deductStockForItems = (items) => adjustStockForItems(items, 'deduct');
export const restoreStockForItems = (items) => adjustStockForItems(items, 'restore');
