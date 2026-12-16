import { useEffect, useRef, useCallback } from 'react';
import { marketplaceApi } from '../services/marketplaceApi';

/**
 * Lightweight polling hook for real-time stock synchronization.
 * Periodically fetches updated stock data for products and merges changes.
 * 
 * @param {Object} options
 * @param {Function} options.fetchProducts - Function to fetch products (e.g., marketplaceApi.getProducts)
 * @param {Object} options.fetchParams - Parameters to pass to fetchProducts
 * @param {Function} options.onProductsUpdate - Callback with updated products array
 * @param {number} options.intervalMs - Polling interval in milliseconds (default: 30000 = 30s)
 * @param {boolean} options.enabled - Whether polling is active
 * @param {Function} options.shouldPoll - Optional function returning boolean to conditionally poll
 */
export function useStockPolling({
  fetchProducts,
  fetchParams = {},
  onProductsUpdate,
  intervalMs = 30000,
  enabled = true,
  shouldPoll = () => true,
}) {
  const intervalRef = useRef(null);
  const isPollingRef = useRef(false);
  const mountedRef = useRef(true);
  const fetchParamsRef = useRef(fetchParams);
  const onProductsUpdateRef = useRef(onProductsUpdate);

  // Keep refs updated
  useEffect(() => {
    fetchParamsRef.current = fetchParams;
  }, [fetchParams]);

  useEffect(() => {
    onProductsUpdateRef.current = onProductsUpdate;
  }, [onProductsUpdate]);

  const poll = useCallback(async () => {
    if (!mountedRef.current || isPollingRef.current || !enabled || !shouldPoll()) {
      return;
    }

    isPollingRef.current = true;
    try {
      const result = await fetchProducts(fetchParamsRef.current);
      if (mountedRef.current && onProductsUpdateRef.current) {
        const products = result.products || result || [];
        onProductsUpdateRef.current(products);
      }
    } catch (err) {
      // Silently ignore polling errors - don't disrupt UX
      console.debug('Stock polling failed:', err.message);
    } finally {
      isPollingRef.current = false;
    }
  }, [fetchProducts, enabled, shouldPoll]);

  useEffect(() => {
    mountedRef.current = true;

    if (!enabled || !shouldPoll()) {
      return;
    }

    // Initial fetch is handled by the component's own useEffect
    // Start polling after a short delay
    const initialDelay = setTimeout(() => {
      if (mountedRef.current && enabled && shouldPoll()) {
        poll();
      }
    }, 5000);

    intervalRef.current = setInterval(poll, intervalMs);

    return () => {
      mountedRef.current = false;
      clearTimeout(initialDelay);
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [enabled, shouldPoll, intervalMs, poll]);

  // Manual trigger for immediate refresh
  const refreshNow = useCallback(() => {
    if (!isPollingRef.current) {
      poll();
    }
  }, [poll]);

  return { refreshNow };
}

/**
 * Specialized hook for polling a single product's stock (for ProductDetailsModal)
 * @param {string} productId - MongoDB ObjectId string
 * @param {Function} onStockUpdate - Callback with updated product data
 * @param {Object} options - Additional options
 */
export function useProductStockPolling(productId, onStockUpdate, options = {}) {
  const { intervalMs = 30000, enabled = true } = options;

  const poll = useCallback(async () => {
    if (!productId) return;
    try {
      const product = await marketplaceApi.getProductById(productId);
      if (product && onStockUpdate) {
        onStockUpdate(product);
      }
    } catch (err) {
      console.debug('Product stock polling failed:', err.message);
    }
  }, [productId, onStockUpdate]);

  useEffect(() => {
    if (!enabled || !productId) return;

    const timer = setTimeout(poll, 5000); // Initial delay
    const interval = setInterval(poll, intervalMs);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [enabled, productId, intervalMs, poll]);

  return { refreshNow: poll };
}

export default useStockPolling;