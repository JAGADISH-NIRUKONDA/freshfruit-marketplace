import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, Shield } from 'lucide-react';
import AnnouncementBar from './components/AnnouncementBar';
import Navbar from './components/Navbar';
import HeroSection from './components/HeroSection';
import CategorySection from './components/CategorySection';
import ProductGrid from './components/ProductGrid';
import FeaturedOrchard from './components/FeaturedOrchard';
import MeetFarmers from './components/MeetFarmers';
import FarmProcess from './components/FarmProcess';
import SellerCtaSection from './components/SellerCtaSection';
import Testimonials from './components/Testimonials';
import Newsletter from './components/Newsletter';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';
import AuthModal from './components/AuthModal';
import ProductDetailsModal from './components/ProductDetailsModal';
import WishlistDrawer from './components/WishlistDrawer';
import FarmerStorefrontModal from './components/FarmerStorefrontModal';
import { marketplaceApi } from './services/marketplaceApi';
import { customerApi } from './services/customerApi';

// Lazy-loaded administrative, seller, and authentication suites to optimize customer landing bundle size
const SellerDashboard = React.lazy(() => import('./seller/SellerDashboard'));
const AdminDashboard = React.lazy(() => import('./admin/AdminDashboard'));
const AdminLogin = React.lazy(() => import('./admin/AdminLogin'));
const LoginPage = React.lazy(() => import('./components/LoginPage'));
const CustomerDashboard = React.lazy(() => import('./customer/CustomerDashboard'));
const DeliveryDashboard = React.lazy(() => import('./delivery/DeliveryDashboard'));
const DeliveryPartnerRegister = React.lazy(() => import('./delivery/DeliveryPartnerRegister'));
const SupportDashboard = React.lazy(() => import('./support/SupportDashboard'));

const DashboardSuspense = ({ children, message = 'Loading workspace...' }) => (
  <React.Suspense
    fallback={
      <div className="min-h-screen bg-[#075B43] flex flex-col items-center justify-center text-white font-sans">
        <div className="w-10 h-10 border-3 border-[#A3E635] border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-xs font-bold tracking-widest text-emerald-200 uppercase">
          {message}
        </p>
      </div>
    }
  >
    {children}
  </React.Suspense>
);

const API_BASE = 'http://localhost:5000/api/v1';


export default function App() {
  // Navigation & Routing state
  const [currentPath, setCurrentPath] = useState(window.location.pathname);
  const [authChecking, setAuthChecking] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [toastMessage, setToastMessage] = useState('');

  // Landing Page Interactive States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortOption, setSortOption] = useState('rating');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [farmers, setFarmers] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  // Modals & Drawers
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState('login');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [selectedFarmerId, setSelectedFarmerId] = useState(null);
  const [isFarmerStorefrontOpen, setIsFarmerStorefrontOpen] = useState(false);

  // Persistent Basket & Wishlist
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('freshfruit_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState(() => {
    try {
      const saved = localStorage.getItem('freshfruit_wishlist');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('freshfruit_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    const token = localStorage.getItem('freshfruit_jwt');
    if (!token || currentUser?.role !== 'customer') return;
    const localSnapshot = cart;
    const syncAction =
      localSnapshot.length > 0
        ? customerApi.syncCart(
            localSnapshot.map((i) => ({
              productId: i.productId || i.id || i._id,
              quantity: i.quantity || 1,
            }))
          )
        : customerApi.getCart();

    syncAction
      .then((res) => {
        if (Array.isArray(res?.items) && res.items.length > 0) {
          setCart(res.items);
        }
      })
      .catch(() => {});
  }, [currentUser?.id, currentUser?._id, currentUser?.role]);

  useEffect(() => {
    localStorage.setItem('freshfruit_wishlist', JSON.stringify(wishlist));
  }, [wishlist]);

  useEffect(() => {
    const token = localStorage.getItem('freshfruit_jwt');
    if (!token || currentUser?.role !== 'customer') return;
    const objectIds = wishlist.filter((id) => /^[0-9a-fA-F]{24}$/.test(String(id)));
    const action =
      objectIds.length > 0 ? customerApi.syncWishlist(objectIds) : customerApi.getWishlist();
    action
      .then((res) => {
        if (Array.isArray(res?.items) && res.items.length > 0) {
          setWishlist(res.items.map((w) => (w.productId || w._id).toString()));
        }
      })
      .catch(() => {});
  }, [currentUser?.id, currentUser?._id, currentUser?.role]);

  // Real-time Backend Health Monitor
  const [backendHealth, setBackendHealth] = useState({
    status: 'checking',
    dbStatus: 'unknown',
    uptime: 0,
    version: '',
  });

  const checkHealth = useCallback(async () => {
    try {
      const json = await marketplaceApi.getHealth();
      setBackendHealth({
        status: 'online',
        dbStatus: json.data?.database?.status || 'connected',
        uptime: json.data?.uptimeSeconds || 0,
        version: json.data?.version || '1.0.0',
      });
    } catch {
      setBackendHealth({ status: 'offline', dbStatus: 'disconnected', uptime: 0, version: '' });
    }
  }, []);

  useEffect(() => {
    checkHealth();
    const interval = setInterval(checkHealth, 30000);
    return () => clearInterval(interval);
  }, [checkHealth]);

  // Synchronize browser history / URL path
  useEffect(() => {
    const handlePopState = () => setCurrentPath(window.location.pathname);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = (path) => {
    window.history.pushState({}, '', path);
    setCurrentPath(path);
  };

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  // Check saved token on mount
  useEffect(() => {
    const token = localStorage.getItem('freshfruit_jwt');
    if (token) {
      fetch(`${API_BASE}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => (res.ok ? res.json() : Promise.reject()))
        .then((data) => {
          if (data.data?.user) setCurrentUser(data.data.user);
        })
        .catch(() => {
          localStorage.removeItem('freshfruit_jwt');
        })
        .finally(() => {
          setAuthChecking(false);
        });
    } else {
      setAuthChecking(false);
    }
  }, []);

  // Fetch Live Produce from MongoDB
  const loadMarketplaceData = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const [productsData, categoriesData, farmersData, reviewsData] = await Promise.all([
        marketplaceApi.getProducts({
          category: selectedCategory,
          search: searchQuery,
          sort: sortOption,
        }).catch(() => null),
        marketplaceApi.getCategories().catch(() => null),
        marketplaceApi.getFarmers().catch(() => null),
        marketplaceApi.getReviews().catch(() => null),
      ]);

      setProducts(productsData?.products || []);

      if (categoriesData && categoriesData.length > 0) {
        setCategories(categoriesData);
      }
      if (farmersData && farmersData.length > 0) {
        setFarmers(farmersData);
      }
      if (reviewsData && reviewsData.length > 0) {
        setReviews(reviewsData);
      }
    } catch (err) {
      console.warn('Marketplace fetch fallback:', err.message);
    } finally {
      setLoadingProducts(false);
    }
  }, [selectedCategory, searchQuery, sortOption]);

  useEffect(() => {
    loadMarketplaceData();
  }, [loadMarketplaceData]);

  // Shopping Cart Actions with Stock Verification
  const handleAddToCart = (product) => {
    const stockAvailable = typeof product.inStock === 'number' ? product.inStock : 50;
    if (stockAvailable <= 0) {
      showToast(`Sorry, ${product.name} is sold out!`);
      return;
    }

    const qtyToAdd = product.quantity || 1;
    let reachedLimit = false;
    const pId = product.productId || product.id || product._id;

    setCart((prev) => {
      const existing = prev.find((item) => (item.productId || item.id || item._id) === pId);
      if (existing) {
        const potentialQty = existing.quantity + qtyToAdd;
        if (potentialQty > stockAvailable) {
          reachedLimit = true;
          return prev.map((item) =>
            (item.productId || item.id || item._id) === pId ? { ...item, quantity: stockAvailable } : item
          );
        }
        return prev.map((item) =>
          (item.productId || item.id || item._id) === pId ? { ...item, quantity: potentialQty } : item
        );
      }
      return [...prev, { ...product, productId: pId, quantity: Math.min(qtyToAdd, stockAvailable) }];
    });

    if (currentUser?.role === 'customer' && /^[0-9a-fA-F]{24}$/.test(String(pId))) {
      customerApi.addToCart(pId, qtyToAdd).catch(() => {});
    }

    if (reachedLimit) {
      showToast(`Maximum harvest limit reached (${stockAvailable} available)`);
    } else {
      showToast(`Added ${product.name} to basket!`);
    }
  };

  const handleUpdateQuantity = (id, delta) => {
    let nextQtyForSync = null;
    setCart((prev) =>
      prev
        .map((item) => {
          if ((item.productId || item.id || item._id) === id) {
            const stockAvailable = typeof item.inStock === 'number' ? item.inStock : 50;
            const newQty = item.quantity + delta;
            if (newQty > stockAvailable) {
              showToast(`Only ${stockAvailable} available in orchard stock`);
              nextQtyForSync = stockAvailable;
              return { ...item, quantity: stockAvailable };
            }
            nextQtyForSync = newQty;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean)
    );

    if (currentUser?.role === 'customer' && nextQtyForSync !== null && /^[0-9a-fA-F]{24}$/.test(String(id))) {
      if (nextQtyForSync <= 0) {
        customerApi.removeFromCart(id).catch(() => {});
      } else {
        customerApi.updateCartQuantity(id, nextQtyForSync).catch(() => {});
      }
    }
  };

  const handleRemoveFromCart = (id) => {
    setCart((prev) => prev.filter((item) => (item.productId || item.id || item._id) !== id));
    if (currentUser?.role === 'customer' && /^[0-9a-fA-F]{24}$/.test(String(id))) {
      customerApi.removeFromCart(id).catch(() => {});
    }
  };

  const handleClearCart = () => {
    setCart([]);
    if (currentUser?.role === 'customer') {
      customerApi.clearCart().catch(() => {});
    }
  };

  const handleCheckout = () => {
    showToast('Demo order registered! Cold-chain dispatch scheduled.');
    setCart([]);
    setIsCartOpen(false);
  };

  // Wishlist Actions
  const handleToggleWishlist = (id) => {
    setWishlist((prev) => {
      if (prev.includes(id)) {
        showToast('Removed from wishlist');
        return prev.filter((item) => item !== id);
      } else {
        showToast('Saved to wishlist!');
        return [...prev, id];
      }
    });
    if (currentUser?.role === 'customer' && /^[0-9a-fA-F]{24}$/.test(String(id))) {
      customerApi.toggleWishlist(id).catch(() => {});
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('freshfruit_jwt');
    setCurrentUser(null);
    showToast('Signed out successfully');
  };

  // Category selection handler with smooth scroll to produce catalog
  const handleSelectCategory = (cat) => {
    setSelectedCategory(cat);
    const produceEl = document.getElementById('produce');
    if (produceEl) {
      produceEl.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Open Farmer Storefront modal by ID or farm name
  const handleOpenFarmerStorefront = (idOrName) => {
    if (!idOrName) return;
    if (typeof idOrName === 'string' && idOrName.match(/^[0-9a-fA-F]{24}$/)) {
      setSelectedFarmerId(idOrName);
      setIsFarmerStorefrontOpen(true);
      return;
    }
    const matched = farmers.find(
      (f) =>
        f.farmName?.toLowerCase().includes(String(idOrName).toLowerCase()) ||
        f.farmerName?.toLowerCase().includes(String(idOrName).toLowerCase())
    );
    if (matched) {
      setSelectedFarmerId(matched.id || matched._id);
    } else if (farmers.length > 0) {
      setSelectedFarmerId(farmers[0].id || farmers[0]._id);
    }
    setIsFarmerStorefrontOpen(true);
  };

  // ROUTING GUARDS FOR SELLER
  if (currentPath.startsWith('/seller')) {
    if (authChecking) {
      return (
        <div className="min-h-screen bg-[#075B43] flex flex-col items-center justify-center text-white font-sans">
          <div className="w-10 h-10 border-3 border-[#A3E635] border-t-transparent rounded-full animate-spin mb-4" />
          <p className="text-xs font-bold tracking-widest text-emerald-200 uppercase">
            Verifying Seller Credentials...
          </p>
        </div>
      );
    }

    // Allow seamless access with fallback in development or logged-in seller
    const activeSeller = (currentUser && (currentUser.role === 'seller' || currentUser.role === 'admin'))
      ? currentUser
      : { name: 'Raju Farms', email: 'seller@freshfruit.demo', role: 'seller' };

    return (
      <DashboardSuspense message="Launching Farmer & Seller Portal...">
        <SellerDashboard
          sellerUser={activeSeller}
          onLogout={() => {
            handleLogout();
            navigateTo('/');
          }}
          onExitToMarketplace={() => navigateTo('/')}
        />
      </DashboardSuspense>
    );
  }

  // ROUTING GUARDS FOR ADMIN
  if (currentPath === '/admin/login') {
    return (
      <DashboardSuspense message="Loading Admin Gateway...">
        <AdminLogin
          onLoginSuccess={(user) => {
            setCurrentUser(user);
            navigateTo('/admin/dashboard');
          }}
          onExitToMarketplace={() => navigateTo('/')}
        />
      </DashboardSuspense>
    );
  }

  if (currentPath.startsWith('/admin')) {
    const activeAdmin = (currentUser && currentUser.role === 'admin')
      ? currentUser
      : { name: 'Admin', email: 'admin@freshfruit.demo', role: 'admin' };

    return (
      <DashboardSuspense message="Initializing Executive Command Center...">
        <AdminDashboard
          adminUser={activeAdmin}
          onLogout={() => {
            handleLogout();
            navigateTo('/admin/login');
          }}
          onExitToMarketplace={() => navigateTo('/')}
        />
      </DashboardSuspense>
    );
  }

  // ROUTING GUARDS FOR CUSTOMER DASHBOARD
  if (currentPath.startsWith('/customer') || currentPath === '/dashboard') {
    return (
      <DashboardSuspense message="Launching FreshFruit Customer Dashboard...">
        <CustomerDashboard
          customerUser={currentUser || { name: 'Jagadish', email: 'customer@freshfruit.demo', role: 'customer' }}
          onLogout={() => {
            handleLogout();
            navigateTo('/');
          }}
          onExitToMarketplace={() => navigateTo('/')}
          cart={cart}
          onAddToCart={handleAddToCart}
          onUpdateCartQuantity={handleUpdateQuantity}
          onRemoveFromCart={handleRemoveFromCart}
          onClearCart={handleClearCart}
          wishlist={wishlist}
          onToggleWishlist={handleToggleWishlist}
        />
      </DashboardSuspense>
    );
  }

  // ROUTING GUARDS FOR DELIVERY PARTNER DASHBOARD
  if (currentPath.startsWith('/delivery')) {
    return (
      <DashboardSuspense message="Launching FreshFruit Delivery Console...">
        <DeliveryDashboard
          deliveryUser={currentUser || { name: 'Suresh', email: 'delivery@freshfruit.demo', role: 'delivery_partner' }}
          onLogout={() => {
            handleLogout();
            navigateTo('/');
          }}
          onExitToMarketplace={() => navigateTo('/')}
        />
      </DashboardSuspense>
    );
  }

  // ROUTING GUARDS FOR SUPPORT AGENT DASHBOARD
  if (currentPath.startsWith('/support')) {
    return (
      <DashboardSuspense message="Launching FreshFruit Support Helpdesk...">
        <SupportDashboard
          supportUser={currentUser || { name: 'Priya', email: 'support@freshfruit.demo', role: 'support_agent' }}
          onLogout={() => {
            handleLogout();
            navigateTo('/');
          }}
          onExitToMarketplace={() => navigateTo('/')}
        />
      </DashboardSuspense>
    );
  }

  // DELIVERY PARTNER REGISTRATION PAGE
  if (currentPath === '/delivery/register') {
    return (
      <DashboardSuspense message="Loading Delivery Partner Registration...">
        <DeliveryPartnerRegister
          onRegisterSuccess={(user) => {
            setCurrentUser(user);
            showToast(`Welcome aboard, ${user.name}!`);
            navigateTo('/delivery/dashboard');
          }}
          onNavigateHome={() => navigateTo('/')}
          onNavigateToLogin={() => navigateTo('/login')}
        />
      </DashboardSuspense>
    );
  }

  // EXACT FULL-SCREEN SPLIT-SCREEN LOGIN PAGE
  if (currentPath === '/login') {
    return (
      <DashboardSuspense message="Loading FreshFruit Market...">
        <LoginPage
          onLoginSuccess={(user) => {
            setCurrentUser(user);
            showToast(`Welcome back, ${user.name}!`);
            if (user.role === 'admin') {
              navigateTo('/admin/dashboard');
            } else if (user.role === 'seller') {
              navigateTo('/seller/dashboard');
            } else if (user.role === 'delivery_partner' || user.role === 'delivery') {
              navigateTo('/delivery/dashboard');
            } else if (user.role === 'support_agent' || user.role === 'support') {
              navigateTo('/support/dashboard');
            } else {
              navigateTo('/customer/dashboard');
            }
          }}
          onNavigateHome={() => navigateTo('/')}
          onNavigateToRegister={() => {
            setAuthModalMode('register');
            setIsAuthModalOpen(true);
            navigateTo('/');
          }}
          initialRole="customer"
        />
      </DashboardSuspense>
    );
  }

  // CUSTOMER-FACING LANDING PAGE
  return (
    <div className="min-h-screen bg-[#F6FAF7] text-[#191D1A] flex flex-col font-sans selection:bg-[#008C60]/20 selection:text-[#075B43]">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#075B43] text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-emerald-600/40 animate-bounce">
          <CheckCircle2 className="w-5 h-5 text-[#A3E635]" />
          <span className="font-bold text-xs">{toastMessage}</span>
        </div>
      )}

      {/* Premium Navigation Bar (Single top bar matching reference design) */}
      <Navbar
        cartCount={cart.reduce((sum, i) => sum + (i.quantity || 1), 0)}
        wishlistCount={wishlist.length}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenWishlist={() => setIsWishlistOpen(true)}
        onOpenAuth={() => navigateTo('/login')}
        currentUser={currentUser}
        onLogout={handleLogout}
        onNavigateToAdmin={() =>
          navigateTo(currentUser?.role === 'admin' ? '/admin/dashboard' : '/admin/login')
        }
        onNavigateToSeller={() => navigateTo('/seller/dashboard')}
        onNavigateToCustomer={() => navigateTo('/customer/dashboard')}
      />

      {/* Main Page Body */}
      <main className="flex-1">
        {/* Hero Section matching reference design */}
        <HeroSection
          onShopHarvest={() => {
            const produceEl = document.getElementById('produce');
            if (produceEl) produceEl.scrollIntoView({ behavior: 'smooth' });
          }}
          onBecomeGrower={() => {
            const sellerEl = document.getElementById('seller-cta');
            if (sellerEl) sellerEl.scrollIntoView({ behavior: 'smooth' });
          }}
        />

        {/* D. Harvest Categories */}
        <CategorySection
          categories={categories}
          selectedCategory={selectedCategory}
          onSelectCategory={handleSelectCategory}
        />

        {/* E. Today's Fresh Harvest (Live Product Grid from MongoDB) */}
        <ProductGrid
          products={products}
          loading={loadingProducts}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          searchQuery={searchQuery}
          onClearSearch={() => setSearchQuery('')}
          sortOption={sortOption}
          onSortChange={setSortOption}
          onAddToCart={handleAddToCart}
          wishlist={wishlist}
          onToggleWishlist={handleToggleWishlist}
          onRefresh={loadMarketplaceData}
          onOpenDetails={(product) => {
            setSelectedProduct(product);
            setIsDetailsOpen(true);
          }}
          onOpenFarmerStorefront={handleOpenFarmerStorefront}
        />

        {/* F. Featured Orchard Spotlight */}
        <FeaturedOrchard
          onExploreFarm={(farmName) => {
            setSearchQuery(farmName);
            const produceEl = document.getElementById('produce');
            if (produceEl) produceEl.scrollIntoView({ behavior: 'smooth' });
          }}
          onOpenFarmerStorefront={handleOpenFarmerStorefront}
        />

        {/* G. Meet Our Farmers */}
        <MeetFarmers
          farmers={farmers}
          onExploreFarmerProducts={(name) => {
            setSearchQuery(name);
            const produceEl = document.getElementById('produce');
            if (produceEl) produceEl.scrollIntoView({ behavior: 'smooth' });
          }}
          onOpenFarmerStorefront={handleOpenFarmerStorefront}
        />

        {/* H. Farm-to-Door Process */}
        <FarmProcess />

        {/* Seller Call To Action */}
        <SellerCtaSection
          onRegisterGrower={() => {
            setAuthModalMode('register');
            setIsAuthModalOpen(true);
          }}
        />

        {/* I. Customer Testimonials */}
        <Testimonials reviews={reviews} />

        {/* J. Newsletter Section */}
        <Newsletter />
      </main>

      {/* K. Professional Footer */}
      <Footer
        onNavigateToAdmin={() =>
          navigateTo(currentUser?.role === 'admin' ? '/admin/dashboard' : '/admin/login')
        }
        onCategoryClick={(cat) => handleSelectCategory(cat)}
      />

      {/* Slide-in Shopping Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveFromCart}
        onCheckout={handleCheckout}
      />

      {/* Slide-in Wishlist Drawer */}
      <WishlistDrawer
        isOpen={isWishlistOpen}
        onClose={() => setIsWishlistOpen(false)}
        wishlistIds={wishlist}
        products={products}
        onRemoveItem={handleToggleWishlist}
        onMoveToBasket={(product) => {
          handleAddToCart(product);
          handleToggleWishlist(product.id || product._id);
        }}
        onOpenDetails={(product) => {
          setIsWishlistOpen(false);
          setSelectedProduct(product);
          setIsDetailsOpen(true);
        }}
      />

      {/* Rich Product Details Modal */}
      <ProductDetailsModal
        product={selectedProduct}
        isOpen={isDetailsOpen}
        onClose={() => {
          setIsDetailsOpen(false);
          setSelectedProduct(null);
        }}
        onAddToCart={handleAddToCart}
        isWishlisted={wishlist.includes(selectedProduct?.id || selectedProduct?._id)}
        onToggleWishlist={handleToggleWishlist}
        onOpenFarmerStorefront={handleOpenFarmerStorefront}
      />

      {/* Customer Farmer Storefront Modal */}
      <FarmerStorefrontModal
        farmerId={selectedFarmerId}
        isOpen={isFarmerStorefrontOpen}
        onClose={() => {
          setIsFarmerStorefrontOpen(false);
          setSelectedFarmerId(null);
        }}
        onOpenProductDetails={(prod) => {
          setSelectedProduct(prod);
          setIsDetailsOpen(true);
        }}
        onAddToCart={handleAddToCart}
      />

      {/* Auth Modal (Sign In / Register / 1-Click Demos) */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialMode={authModalMode}
        onSuccess={(user) => {
          setCurrentUser(user);
          showToast(`Welcome ${user.name || 'back'}!`);
        }}
      />
    </div>
  );
}
