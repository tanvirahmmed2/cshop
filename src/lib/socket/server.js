import { redisPublish } from '@/lib/database/redis';

export const STOCK_CHANNEL = 'cshop:stock:updated';

export function getIO() {
  return globalThis.__cshopIO || null;
}

/**
 * Broadcasts a live stock update event via Socket.IO (and Redis pub/sub when configured).
 * Safely no-ops during static builds or when running without the custom server.
 */
export async function emitStockUpdate({
  branchId = null,
  productId = null,
  variantIds = [],
  source = 'system',
  items = [],
  meta = {},
} = {}) {
  const payload = {
    branchId: branchId || null,
    productId: productId || null,
    variantIds: Array.isArray(variantIds) ? variantIds.filter(Boolean) : [],
    source,
    items,
    meta,
    updatedAt: new Date().toISOString(),
  };

  try {
    const io = getIO();
    if (io) {
      io.to('stock:all').emit('stock:updated', payload);
      if (branchId) {
        io.to(`branch:${branchId}`).emit('stock:updated', payload);
      }
      if (productId) {
        io.to(`product:${productId}`).emit('stock:updated', payload);
      }
    }
  } catch (err) {
    console.warn('[socket] emitStockUpdate local error:', err.message);
  }

  // Publish to Aiven Redis so multiple Node instances stay synchronized
  await redisPublish(STOCK_CHANNEL, payload).catch(() => {});
  return payload;
}
