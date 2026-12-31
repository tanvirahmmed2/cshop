import { redisPublish } from '@/lib/database/redis';

export const STOCK_CHANNEL = 'cshop:stock:updated';

export function getIO() {
  return globalThis.__cshopIO || null;
}

export async function emitStockUpdate({
  productId = null,
  variantIds = [],
  source = 'system',
  items = [],
  meta = {},
} = {}) {
  const payload = {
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
      if (productId) {
        io.to(`product:${productId}`).emit('stock:updated', payload);
      }
    }
  } catch (err) {
    console.warn('[socket] emitStockUpdate local error:', err.message);
  }

  await redisPublish(STOCK_CHANNEL, payload).catch(() => {});
  return payload;
}
