import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Star,
  ShoppingCart,
  Heart,
  SlidersHorizontal,
  Sparkles,
  Check,
  X,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { marketplaceApi } from '../../services/marketplaceApi';
import { FALLBACK_PRODUCE_IMAGE, getImageSrcSet, getOptimizedImageUrl } from '../../utils/imageOptimizer';
import { clearLocalRecentlyViewed, getLocalRecentlyViewed, recordRecentlyViewed } from '../../utils/recentlyViewed';
import { customerApi } from '../../services/customerApi';
import { useStockPolling } from '../../hooks/useStockPolling';

export default function ShopProductsView({
  onAddToCart,
  onToggleWishlist,
  wishlistIds = [],
  onOpenProductDetails,
  initialCategory = 'all',
  initialSearch = '',
}) {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [recentSearches, setRecentSearches] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('ff_recent_searches') || '[]');
    } catch {
      return [];
    }
  });
  const [organicOnly, setOrganicOnly] = useState(false);
  const [minRating, setMinRating] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [availability, setAvailability] = useState('all');
  const [sortBy, setSortBy] = useState('rating');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [paginationMeta, setPaginationMeta] = useState({ total: 0, totalPages: 1 });
  const [recentProducts, setRecentProducts] = useState(() => getLocalRecentlyViewed());
  const [addedIds, setAddedIds] = useState([]);

  useEffect(() => {
    const token = localStorage.getItem('freshfruit_jwt') || sessionStorage.getItem('freshfruit_jwt');
    if (!token) return;
    customerApi
      .getRecentlyViewed(8)
      .then((items) => {
        if (Array.isArray(items) && items.length > 0) setRecentProducts(items);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setSelectedCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    setSearchQuery(initialSearch);
    setDebouncedSearch(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchQuery.trim();
      setDebouncedSearch(trimmed);
      if (trimmed.length >= 2) {
        marketplaceApi.getSearchSuggestions(trimmed).then(setSuggestions).catch(() => setSuggestions([]));
      } else {
        setSuggestions([]);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const recordSearch = (term) => {
    const t = term.trim();
    if (!t) return;
    setRecentSearches((prev) => {
      const next = [t, ...prev.filter((item) => item.toLowerCase() !== t.toLowerCase())].slice(0, 5);
      try {
        localStorage.setItem('ff_recent_searches', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    setPage(1);
  }, [selectedCategory, debouncedSearch, sortBy, organicOnly, minRating, minPrice, maxPrice, availability, pageSize]);

  useEffect(() => {
    async function loadShopData() {
      setLoading(true);
      try {
        const [prodRes, catRes] = await Promise.all([
          marketplaceApi.getProducts({
            category: selectedCategory,
            search: debouncedSearch,
            sort: sortBy,
            organic: organicOnly,
            minRating,
            minPrice,
            maxPrice,
            availability,
            page,
            limit: pageSize,
          }),
          marketplaceApi.getCategories().catch(() => []),
        ]);

        const items = prodRes.products || prodRes || [];
        setProducts(items);
        setPaginationMeta({
          total: prodRes.total ?? items.length,
          totalPages: Math.max(prodRes.totalPages || 1, 1),
        });

        if (catRes && catRes.length > 0) {
          setCategories(catRes);
        }
      } catch (err) {
        console.error('Failed to load shop products:', err);
      } finally {
        setLoading(false);
      }
    }

    loadShopData();
  }, [selectedCategory, debouncedSearch, sortBy, organicOnly, minRating, minPrice, maxPrice, availability, page, pageSize]);

  // Lightweight stock polling for real-time inventory sync
  const fetchParams = {
    category: selectedCategory,
    search: debouncedSearch,
    sort: sortBy,
    organic: organicOnly,
    minRating,
    minPrice,
    maxPrice,
    availability,
    page,
    limit: pageSize,
  };

  const shouldPoll = useCallback(() => {
    // Only poll when not loading, on first page, and products exist
    return !loading && page === 1 && products.length > 0;
  }, [loading, page, products.length]);

  const { refreshNow: refreshStock } = useStockPolling({
    fetchProducts: marketplaceApi.getProducts,
    fetchParams,
    onProductsUpdate: (updatedProducts) => {
      // Merge updated stock data while preserving local UI state
      setProducts((prevProducts) =>
        prevProducts.map((prev) => {
          const updated = updatedProducts.find(
            (p) => (p.id || p._id) === (prev.id || prev._id)
          );
          if (updated && updated.inStock !== prev.inStock) {
            return { ...prev, inStock: updated.inStock, availableQuantity: updated.availableQuantity };
          }
          return prev;
        })
      );
    },
    intervalMs: 30000, // 30 seconds
    enabled: true,
    shouldPoll,
  });

  const handleAdd = (product) => {
    onAddToCart(product);
    const id = product.id || product._id;
    setAddedIds((prev) => [...prev, id]);
    setTimeout(() => {
      setAddedIds((prev) => prev.filter((i) => i !== id));
    }, 1500);
  };

  const fallbackCategoryPills = [
    { id: 'all', slug: 'all', name: 'All Produce', icon: '🧺' },
    { id: 'fruits', slug: 'fruits', name: 'Fresh Fruits', icon: '🍎' },
    { id: 'vegetables', slug: 'vegetables', name: 'Farm Vegetables', icon: '🥕' },
    { id: 'citrus', slug: 'citrus', name: 'Citrus & Berries', icon: '🍊' },
    { id: 'greens', slug: 'greens', name: 'Organic Greens', icon: '🥬' },
    { id: 'tropical', slug: 'tropical', name: 'Exotic & Tropical', icon: '🥭' },
  ];

  const categoryIconMap = {
    fruits: '🍎',
    vegetables: '🥕',
    citrus: '🍊',
    'herbs-microgreens': '🥬',
    greens: '🥬',
    tropical: '🥭',
    berries: '🍓',
    organic: '🌿',
  };

  const categoryPills =
    categories.length > 0
      ? [
          { id: 'all', slug: 'all', name: 'All Produce', icon: '🧺' },
          ...categories.map((c) => ({
            id: c.slug || c._id,
            slug: c.slug || c._id,
            name: c.name,
            description: c.description,
            productCount: c.productCount,
            icon: categoryIconMap[c.slug] || '🌱',
          })),
        ]
      : fallbackCategoryPills;

  const activeCategoryObj = categoryPills.find((c) => c.id === selectedCategory);

  return (
    <div className="space-y-6 text-left">
      {/* Search & Filter Header Bar */}
      <div className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          {/* Search Input with Live Suggestions & Recent Searches */}
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  recordSearch(searchQuery);
                  setShowSuggestions(false);
                }
              }}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowSuggestions(true);
              }}
              placeholder="Search fruits, vegetables, tags, or origins..."
              className="w-full pl-12 pr-10 py-3 rounded-2xl bg-[#f8faf8] border border-stone-200 text-sm focus:outline-none focus:border-emerald-600 focus:bg-white transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setDebouncedSearch('');
                  setSuggestions([]);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            {showSuggestions && (suggestions.length > 0 || (!searchQuery && recentSearches.length > 0)) && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white border border-stone-200 rounded-2xl shadow-xl z-30 p-2 space-y-1 text-xs">
                {suggestions.length > 0 ? (
                  suggestions.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onMouseDown={() => {
                        setSearchQuery(s.name);
                        setDebouncedSearch(s.name);
                        recordSearch(s.name);
                        setShowSuggestions(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-emerald-50 text-left cursor-pointer"
                    >
                      <span className="font-bold text-stone-800">{s.name}</span>
                      <span className="text-[11px] text-emerald-700 font-semibold">₹{s.price}/{s.unit}</span>
                    </button>
                  ))
                ) : (
                  <div className="space-y-1">
                    <p className="px-3 py-1 text-[10px] font-bold uppercase text-stone-400">Recent Searches</p>
                    {recentSearches.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onMouseDown={() => {
                          setSearchQuery(term);
                          setDebouncedSearch(term);
                          setShowSuggestions(false);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-1.5 rounded-xl hover:bg-stone-50 text-stone-700 cursor-pointer"
                      >
                        <Clock className="w-3.5 h-3.5 text-stone-400" />
                        <span>{term}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Search Modifiers + Sort Dropdown */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setOrganicOnly((v) => !v)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition ${
                organicOnly
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-[#f8faf8] text-stone-700 border-stone-200 hover:bg-stone-100'
              }`}
            >
              Organic Only
            </button>
            <select
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              className="bg-[#f8faf8] border border-stone-200 rounded-xl px-2.5 py-2 text-xs font-bold text-stone-800 focus:outline-none focus:border-emerald-600 cursor-pointer"
            >
              <option value="">Any Rating</option>
              <option value="4">4★ & up</option>
              <option value="4.5">4.5★ & up</option>
            </select>
            <SlidersHorizontal className="w-4 h-4 text-stone-500 ml-1" />
            <span className="text-xs font-bold text-stone-600">Sort By:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-[#f8faf8] border border-stone-200 rounded-xl px-3 py-2.5 text-xs font-bold text-stone-800 focus:outline-none focus:border-emerald-600 cursor-pointer"
            >
              <option value="rating">Highest Rated</option>
              <option value="popular">Most Popular</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Recently Harvested</option>
              <option value="name_asc">Name: A to Z</option>
            </select>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              aria-label="Items per page"
              className="bg-[#f8faf8] border border-stone-200 rounded-xl px-2.5 py-2.5 text-xs font-bold text-stone-800 focus:outline-none focus:border-emerald-600 cursor-pointer"
            >
              <option value={12}>12 / page</option>
              <option value={24}>24 / page</option>
              <option value={36}>36 / page</option>
            </select>
            <button
              type="button"
              onClick={refreshStock}
              disabled={loading}
              title="Refresh stock levels"
              className={`p-2 rounded-xl bg-white border border-stone-200 text-stone-600 hover:text-emerald-700 hover:bg-emerald-50 transition cursor-pointer ${loading ? 'animate-spin' : ''}`}
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Price Range & Availability Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-stone-100 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-stone-600">Price (₹):</span>
            <input
              type="number"
              min="0"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              placeholder="Min"
              className="w-20 px-2.5 py-1.5 rounded-xl bg-[#f8faf8] border border-stone-200 focus:outline-none focus:border-emerald-600"
            />
            <span className="text-stone-400">–</span>
            <input
              type="number"
              min="0"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Max"
              className="w-20 px-2.5 py-1.5 rounded-xl bg-[#f8faf8] border border-stone-200 focus:outline-none focus:border-emerald-600"
            />
            {[
              { label: 'Under ₹100', min: '', max: '100' },
              { label: '₹100–₹300', min: '100', max: '300' },
              { label: '₹300+', min: '300', max: '' },
            ].map((preset) => {
              const active = minPrice === preset.min && maxPrice === preset.max;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setMinPrice(active ? '' : preset.min);
                    setMaxPrice(active ? '' : preset.max);
                  }}
                  className={`px-2.5 py-1.5 rounded-xl font-bold cursor-pointer transition ${
                    active
                      ? 'bg-[#0a3d24] text-white'
                      : 'bg-[#f4f8f5] text-stone-600 hover:bg-emerald-50 border border-stone-200/70'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-stone-600">Availability:</span>
            <select
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              className="bg-[#f8faf8] border border-stone-200 rounded-xl px-2.5 py-1.5 font-bold text-stone-800 focus:outline-none focus:border-emerald-600 cursor-pointer"
            >
              <option value="all">All Stock</option>
              <option value="in_stock">In Stock Only</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </select>

            {(minPrice || maxPrice || availability !== 'all' || organicOnly || minRating) && (
              <button
                type="button"
                onClick={() => {
                  setMinPrice('');
                  setMaxPrice('');
                  setAvailability('all');
                  setOrganicOnly(false);
                  setMinRating('');
                }}
                className="px-2.5 py-1.5 rounded-xl text-rose-600 font-bold hover:bg-rose-50 cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {categoryPills.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  isSelected
                    ? 'bg-[#0a3d24] text-white shadow-sm'
                    : 'bg-[#f4f8f5] text-stone-700 hover:bg-[#e8fbf0] border border-stone-200/60'
                }`}
              >
                <span>{cat.icon}</span>
                <span>{cat.name}</span>
                {typeof cat.productCount === 'number' && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-white text-stone-500'
                    }`}
                  >
                    {cat.productCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {selectedCategory !== 'all' && activeCategoryObj && (
          <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-[#f4f8f5] border border-emerald-100 text-xs">
            <div>
              <span className="font-extrabold text-[#0a3d24]">
                {activeCategoryObj.icon} {activeCategoryObj.name}
              </span>
              {activeCategoryObj.description && (
                <span className="text-stone-500 ml-2">— {activeCategoryObj.description}</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className="text-emerald-700 font-bold hover:underline cursor-pointer"
            >
              Show All
            </button>
          </div>
        )}
      </div>

      {/* Products Grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div
              key={i}
              className="bg-white rounded-3xl border border-stone-200 p-4 space-y-3 animate-pulse"
            >
              <div className="w-full aspect-square bg-stone-100 rounded-2xl" />
              <div className="h-4 bg-stone-100 rounded-md w-3/4" />
              <div className="h-4 bg-stone-100 rounded-md w-1/2" />
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="bg-white rounded-3xl border border-stone-200 p-12 text-center space-y-3">
          <p className="text-3xl">🧺</p>
          <h3 className="text-lg font-bold text-stone-800">No Produce Found</h3>
          <p className="text-xs text-stone-500">
            We couldn't find any items matching "{searchQuery}". Try a different keyword or category.
          </p>
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('all');
            }}
            className="px-5 py-2 rounded-xl bg-[#0a3d24] text-white text-xs font-bold hover:bg-[#072c1a] transition"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {products.map((product) => {
            const pId = product.id || product._id;
            const isWish = wishlistIds.includes(pId);
            const isAdded = addedIds.includes(pId);
            const img =
              product.image ||
              product.images?.[0]?.url ||
              'https://images.unsplash.com/photo-1610832958506-aa56368176cf?w=400&auto=format&fit=crop&q=80';
            const price = product.discountPrice || product.price || 120;
            const origPrice = product.originalPrice || product.compareAtPrice || Math.round(price * 1.25);
            const rating = product.rating?.average || product.rating || 4.8;
            const reviews = product.rating?.count || product.reviews || 120;

            return (
              <div
                key={pId}
                className="group bg-white rounded-3xl border border-stone-200/80 p-3.5 sm:p-4 flex flex-col justify-between hover:shadow-lg transition duration-200 hover:border-emerald-200 relative"
              >
                {/* Wishlist Button */}
                <button
                  onClick={() => onToggleWishlist(pId)}
                  className={`absolute top-5 right-5 z-10 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition shadow-xs cursor-pointer ${
                    isWish
                      ? 'bg-rose-50 text-rose-600 border border-rose-200'
                      : 'bg-white/80 hover:bg-white text-stone-500 hover:text-rose-500 border border-stone-200/60'
                  }`}
                  title={isWish ? 'Remove from Wishlist' : 'Add to Wishlist'}
                >
                  <Heart className={`w-4 h-4 ${isWish ? 'fill-rose-500' : ''}`} />
                </button>

                {/* Product Image */}
                <div
                  onClick={() => {
                    setRecentProducts(recordRecentlyViewed(product));
                    if (onOpenProductDetails) onOpenProductDetails(product);
                  }}
                  className="relative w-full aspect-square rounded-2xl overflow-hidden bg-stone-50 mb-3 cursor-pointer"
                >
                  <img
                    src={getOptimizedImageUrl(img, 480, 78)}
                    srcSet={getImageSrcSet(img)}
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_PRODUCE_IMAGE;
                    }}
                    alt={product.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  {product.isOrganic && (
                    <span className="absolute bottom-2 left-2 bg-emerald-800/85 backdrop-blur-xs text-white text-[9px] font-bold px-2 py-0.5 rounded-full">
                      100% Organic
                    </span>
                  )}
                </div>

                {/* Content */}
                <div className="space-y-2">
                  <div className="space-y-0.5">
                    <p className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">
                      {product.farm || 'Sharma Orchards'}
                    </p>
                    <h4
                      onClick={() => onOpenProductDetails && onOpenProductDetails(product)}
                      className="text-xs sm:text-sm font-extrabold text-stone-900 line-clamp-1 hover:text-emerald-700 cursor-pointer"
                    >
                      {product.name}
                    </h4>
                  </div>

                  {/* Rating & Stock */}
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1 font-bold text-amber-500">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      <span>{rating}</span>
                      <span className="text-stone-400 font-normal">({reviews})</span>
                    </div>
                    <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                      In Stock
                    </span>
                  </div>

                  {/* Price & Action */}
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-baseline gap-1">
                      <span className="text-base sm:text-lg font-black text-[#0a3d24]">
                        ₹{price}
                      </span>
                      <span className="text-[11px] text-stone-500 font-medium">
                        /{product.unit || 'kg'}
                      </span>
                      {origPrice > price && (
                        <span className="text-[10px] text-stone-400 line-through">
                          ₹{origPrice}
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() => handleAdd(product)}
                      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer ${
                        isAdded
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#0a3d24] hover:bg-[#072c1a] text-white'
                      }`}
                    >
                      {isAdded ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Added</span>
                        </>
                      ) : (
                        <>
                          <ShoppingCart className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Bar */}
      {!loading && paginationMeta.total > 0 && (
        <div className="bg-white rounded-2xl border border-stone-200/80 px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <p className="text-stone-500 font-semibold">
            Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, paginationMeta.total)} of{' '}
            <span className="text-stone-900 font-bold">{paginationMeta.total}</span> products
          </p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-xl border border-stone-200 font-bold text-stone-700 hover:bg-stone-50 disabled:opacity-40 cursor-pointer"
            >
              Prev
            </button>
            {Array.from({ length: paginationMeta.totalPages }, (_, i) => i + 1)
              .slice(Math.max(0, page - 3), Math.min(paginationMeta.totalPages, page + 2))
              .map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setPage(num)}
                  className={`w-8 h-8 rounded-xl font-bold cursor-pointer transition ${
                    num === page
                      ? 'bg-[#0a3d24] text-white'
                      : 'border border-stone-200 text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  {num}
                </button>
              ))}
            <button
              type="button"
              disabled={page >= paginationMeta.totalPages}
              onClick={() => setPage((p) => Math.min(paginationMeta.totalPages, p + 1))}
              className="px-3 py-1.5 rounded-xl border border-stone-200 font-bold text-stone-700 hover:bg-stone-50 disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Recently Viewed Products Strip */}
      {recentProducts.length > 0 && (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-stone-900">Recently Viewed Produce</h3>
            <button
              type="button"
              onClick={() => {
                clearLocalRecentlyViewed();
                setRecentProducts([]);
              }}
              className="text-xs font-bold text-stone-400 hover:text-rose-600 cursor-pointer"
            >
              Clear History
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {recentProducts.map((item) => (
              <div
                key={item.id || item._id}
                onClick={() => onOpenProductDetails && onOpenProductDetails(item)}
                className="p-2 rounded-2xl border border-stone-200 hover:border-emerald-300 bg-[#f8faf8] cursor-pointer transition space-y-1.5"
              >
                <img
                  src={getOptimizedImageUrl(item.image, 200, 75)}
                  alt={item.name}
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.src = FALLBACK_PRODUCE_IMAGE;
                  }}
                  className="w-full h-16 object-cover rounded-xl"
                />
                <p className="text-[11px] font-bold text-stone-800 line-clamp-1">{item.name}</p>
                <p className="text-[11px] font-black text-[#0a3d24]">₹{item.discountPrice || item.price}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
