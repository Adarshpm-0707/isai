import { getSupabaseAdmin } from './supabaseAdmin.js';
import { safeLog, safeError, DEFAULT_ROOT_DIR } from './security.js';

/**
 * Atomically deducts purchased item quantities from public.products.stock
 * using the backend service-role client (bypasses anon RLS safely).
 * Idempotent per order line item using item.stock_deducted metadata.
 */
export async function deductOrderStock(orderId, rootDir = DEFAULT_ROOT_DIR) {
  if (!orderId) return { deducted: false, skipped: true, updates: [] };

  const supabase = getSupabaseAdmin(rootDir);

  // Prefer atomic transactional Postgres RPC (zero overselling, deadlock-free sorted locks)
  const { data: rpcData, error: rpcErr } = await supabase.rpc('deduct_order_stock_atomic', {
    p_order_id: orderId,
  });
  if (!rpcErr && rpcData) {
    return rpcData;
  }
  if (rpcErr && String(rpcErr.message || '').includes('INSUFFICIENT_STOCK')) {
    const err = new Error(rpcErr.message);
    err.code = 'INSUFFICIENT_STOCK';
    err.status = 409;
    throw err;
  }

  // Fallback when migration SQL has not been applied yet (strict stock >= qty guard)
  const { data: order, error: oErr } = await supabase
    .from('orders')
    .select('id, order_id, status, items')
    .eq('id', orderId)
    .maybeSingle();

  if (oErr || !order) {
    safeError('StockManager', `Order ${orderId} not found for stock deduction.`);
    return { deducted: false, error: oErr?.message || 'order_not_found', updates: [] };
  }

  if (String(order.status || '').toLowerCase() === 'cancelled') {
    return { deducted: false, skipped: true, reason: 'order_cancelled', updates: [] };
  }

  const items = Array.isArray(order.items) ? order.items : [];
  if (items.length === 0) {
    return { deducted: false, skipped: true, reason: 'no_items', updates: [] };
  }

  const updates = [];
  let changed = false;
  const nextItems = [];

  for (const item of items) {
    if (!item || item.stock_deducted === true) {
      nextItems.push(item);
      continue;
    }

    const prodId = String(item.product_id || item.product?.id || '').trim();
    const qty = Math.max(0, Number(item.qty || item.quantity || 0));
    if (!prodId || !Number.isFinite(qty) || qty <= 0) {
      nextItems.push(item);
      continue;
    }

    let applied = false;
    let skipMissing = false;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const { data: prod, error: pErr } = await supabase
        .from('products')
        .select('id, name, stock')
        .eq('id', prodId)
        .maybeSingle();

      if (pErr || !prod) {
        safeError('StockManager', `Product ${prodId} not found for stock deduction.`);
        skipMissing = true;
        break;
      }

      const oldStock = Math.max(0, Number(prod.stock) || 0);
      if (oldStock < qty) {
        const err = new Error(`INSUFFICIENT_STOCK: Product "${prod.name}" has ${oldStock} left, requested ${qty}.`);
        err.code = 'INSUFFICIENT_STOCK';
        err.status = 409;
        throw err;
      }
      const newStock = oldStock - qty;

      // Optimistic concurrency guard: only update if stock hasn't changed since read
      const { data: updatedProd, error: uErr } = await supabase
        .from('products')
        .update({ stock: newStock })
        .eq('id', prod.id)
        .eq('stock', prod.stock)
        .gte('stock', qty)
        .select('id, name, stock')
        .maybeSingle();

      if (uErr) {
        safeError('StockManager', `Stock update error for ${prod.id}: ${uErr.message}`);
        break;
      }

      if (updatedProd) {
        applied = true;
        changed = true;
        updates.push({
          id: prod.id,
          name: prod.name,
          oldStock,
          newStock: Number(updatedProd.stock),
          deductedQty: qty,
        });
        safeLog(
          'StockManager',
          `Deducted ${qty} from "${prod.name}" (${oldStock} -> ${updatedProd.stock}) for #${order.order_id || order.id}.`
        );
        break;
      }
      // Stock changed concurrently — retry loop
    }

    if (applied) {
      const copy = { ...item, stock_deducted: true, stock_deducted_qty: qty };
      delete copy.stock_restored;
      nextItems.push(copy);
    } else if (skipMissing) {
      nextItems.push(item);
    } else {
      const err = new Error('Stock update conflict. Please retry order confirmation.');
      err.code = 'STOCK_CONTENTION';
      err.status = 409;
      err.retryable = true;
      throw err;
    }
  }

  if (changed) {
    const { error: saveErr } = await supabase
      .from('orders')
      .update({ items: nextItems, updated_at: new Date().toISOString() })
      .eq('id', order.id);
    if (saveErr) {
      safeError('StockManager', `Failed persisting stock_deducted flag on #${order.order_id || order.id}: ${saveErr.message}`);
    }
  }

  return {
    deducted: updates.length > 0,
    alreadyDeducted: updates.length === 0 && items.every((it) => it?.stock_deducted === true),
    updates,
    items: changed ? nextItems : items,
  };
}

/**
 * Restores previously deducted quantities back into public.products.stock
 * when an order is cancelled. Idempotent per order line item.
 */
export async function restoreOrderStock(orderId, rootDir = DEFAULT_ROOT_DIR) {
  if (!orderId) return { restored: false, skipped: true, updates: [] };

  const supabase = getSupabaseAdmin(rootDir);

  // Prefer atomic transactional Postgres RPC
  const { data: rpcData, error: rpcErr } = await supabase.rpc('restore_order_stock_atomic', {
    p_order_id: orderId,
  });
  if (!rpcErr && rpcData) {
    return rpcData;
  }

  const { data: order, error: oErr } = await supabase
    .from('orders')
    .select('id, order_id, items')
    .eq('id', orderId)
    .maybeSingle();

  if (oErr || !order) {
    return { restored: false, error: oErr?.message || 'order_not_found', updates: [] };
  }

  const items = Array.isArray(order.items) ? order.items : [];
  const updates = [];
  let changed = false;
  const nextItems = [];

  for (const item of items) {
    if (!item || item.stock_deducted !== true || item.stock_restored === true) {
      nextItems.push(item);
      continue;
    }

    const prodId = String(item.product_id || item.product?.id || '').trim();
    const qty = Math.max(0, Number(item.stock_deducted_qty || item.qty || item.quantity || 0));
    if (!prodId || !Number.isFinite(qty) || qty <= 0) {
      nextItems.push(item);
      continue;
    }

    let applied = false;
    let skipMissing = false;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const { data: prod, error: pErr } = await supabase
        .from('products')
        .select('id, name, stock')
        .eq('id', prodId)
        .maybeSingle();

      if (pErr || !prod) {
        skipMissing = true;
        break;
      }

      const oldStock = Math.max(0, Number(prod.stock) || 0);
      const newStock = oldStock + qty;

      const { data: updatedProd, error: uErr } = await supabase
        .from('products')
        .update({ stock: newStock })
        .eq('id', prod.id)
        .eq('stock', prod.stock)
        .select('id, name, stock')
        .maybeSingle();

      if (uErr) {
        safeError('StockManager', `Stock restore error for ${prod.id}: ${uErr.message}`);
        break;
      }

      if (updatedProd) {
        applied = true;
        changed = true;
        updates.push({
          id: prod.id,
          name: prod.name,
          oldStock,
          newStock: Number(updatedProd.stock),
          restoredQty: qty,
        });
        safeLog(
          'StockManager',
          `Restored ${qty} to "${prod.name}" (${oldStock} -> ${updatedProd.stock}) for cancelled #${order.order_id || order.id}.`
        );
        break;
      }
    }

    if (applied) {
      nextItems.push({ ...item, stock_deducted: false, stock_restored: true });
    } else if (skipMissing) {
      nextItems.push(item);
    } else {
      const err = new Error('Stock restore conflict. Please retry.');
      err.code = 'STOCK_CONTENTION';
      err.status = 409;
      err.retryable = true;
      throw err;
    }
  }

  if (changed) {
    await supabase
      .from('orders')
      .update({ items: nextItems, updated_at: new Date().toISOString() })
      .eq('id', order.id);
  }

  return { restored: updates.length > 0, updates };
}
