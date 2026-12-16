import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Package,
  Plus,
  ShoppingBag,
  Boxes,
  IndianRupee,
  Star,
  User,
  Sprout,
  Edit2,
  Trash2,
  Archive,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Search,
  LogOut,
  ExternalLink,
  MapPin,
  Save,
  X,
  Sparkles,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import DashboardLayout from '../components/dashboard/DashboardLayout';
import StatCard from '../components/dashboard/StatCard';
import OrderStatusBadge from '../components/dashboard/OrderStatusBadge';
import DataTable from '../components/dashboard/DataTable';
import ProfileFields from './ProfileFields';
import SellerOnboarding from './SellerOnboarding';
import SellerDocuments from './SellerDocuments';
import ProductImages, { saveImages } from './ProductImages';
import ProductCsv from './ProductCsv';
import { sellerApi } from '../services/sellerApi';
import { NutritionFields, nutritionInputs, nutritionPatch } from '../components/ProductNutrition';

function editValues(product) {
  return {
    name: product.name,
    categoryId: product.categoryId || '',
    subcategoryId: product.subcategoryId || null,
    description: product.description || '',
    variety: product.variety || '',
    origin: product.origin || '',
    shelfLifeDays: product.shelfLifeDays ?? null,
    nutrition: nutritionInputs(product),
    price: product.price,
    availableQuantity: product.availableQuantity,
    unit: product.unit || 'kg',
    grade: product.grade || 'A',
    harvestDate: product.harvestDate?.slice(0, 10) || '',
    expiryDate: product.expiryDate?.slice(0, 10) || '',
  };
}

function UpdateHistory({ entries, categories }) {
  const format = (field, value) => {
    if (field === 'categoryId' || field === 'subcategoryId') {
      return categories.flatMap(cat => [cat, ...(cat.subcategories || [])])
        .find(cat => (cat._id || cat.id) === value)?.name || value || 'None';
    }
    return value == null || value === '' ? 'None' : String(value);
  };
  return (
    <details className="rounded-xl bg-stone-50 p-3 text-xs">
      <summary className="cursor-pointer font-bold">Update history ({entries.length})</summary>
      {!entries.length && <p className="pt-2">No updates yet.</p>}
      <ol className="max-h-52 overflow-y-auto divide-y divide-stone-200">
        {[...entries].reverse().map(({ timestamp, changes }, index) => (
          <li key={index} className="space-y-1 py-3 break-words">
            <time dateTime={timestamp} className="font-bold">{new Date(timestamp).toLocaleString()}</time>
            {changes.map(({ field, previousValue, newValue }) => (
              <p key={field}>
                <span className="capitalize">{field === 'categoryId' ? 'Category' : field.replace(/([A-Z])/g, ' $1')}</span>
                {' · '}{format(field, previousValue)} → {format(field, newValue)}
              </p>
            ))}
          </li>
        ))}
      </ol>
    </details>
  );
}

function SetStockInput({ productId, currentQuantity, updatedAt, onSetStock, disabled }) {
  const [value, setValue] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    const qty = parseInt(value, 10);
    if (!isNaN(qty) && qty >= 0) {
      onSetStock(productId, qty, updatedAt);
    }
    setIsOpen(false);
    setValue('');
  };

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        disabled={disabled}
        className="px-2 py-1 bg-stone-100 border border-stone-200 rounded-lg text-xs font-bold text-stone-700 hover:bg-stone-200 disabled:opacity-40 cursor-pointer"
        title="Set exact quantity"
      >
        Set
      </button>
      {isOpen && (
        <div className="flex items-center gap-1">
          <input
            type="number"
            min="0"
            step="1"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Qty"
            autoFocus
            className="w-16 px-1.5 py-1 bg-white border border-stone-200 rounded-lg text-xs font-bold text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#16A34A]/30"
          />
          <button
            type="submit"
            disabled={disabled || value === ''}
            className="px-1.5 py-1 bg-[#16A34A] text-white rounded-lg text-xs font-bold hover:bg-[#15803d] shadow-xs cursor-pointer disabled:opacity-40"
          >
            OK
          </button>
          <button
            type="button"
            onClick={() => { setIsOpen(false); setValue(''); }}
            className="px-1.5 py-1 bg-white border border-stone-200 rounded-lg text-xs font-bold text-stone-600 hover:bg-stone-50 cursor-pointer"
          >
            ×
          </button>
        </div>
      )}
    </form>
  );
}

function SellerOverview({ stats, error, refresh, navigate, products, restock }) {
  if (error)
    return (
      <div role="alert" className="rounded-2xl bg-red-50 p-5 text-red-800">
        Could not load dashboard statistics.{' '}
        <button className="font-bold underline" onClick={refresh}>
          Retry
        </button>
      </div>
    );
  if (!stats) return <p role="status">Loading dashboard statistics...</p>;
  const attention = products
    .filter(
      (p) =>
        p.availableQuantity === 0 ||
        (p.status === 'active' && p.availableQuantity > 0 && p.availableQuantity <= 10)
    )
    .slice(0, 3);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-black">Sales overview</h2>
        <button onClick={refresh} className="text-sm font-bold text-green-800">
          Refresh
        </button>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          icon={IndianRupee}
          label="Total sales revenue"
          value={stats.totalRevenue}
          prefix="₹"
          theme="green"
          subtitle="Delivered items before order discounts"
        />
        <StatCard
          icon={ShoppingBag}
          label="Total orders"
          value={stats.totalOrders}
          theme="purple"
        />
        <StatCard
          icon={CheckCircle2}
          label="Completed orders"
          value={stats.completedOrders}
          theme="green"
        />
        <StatCard icon={Package} label="Total products" value={stats.totalProducts} theme="blue" />
        <StatCard
          icon={Sprout}
          label="Active products"
          value={stats.activeProducts}
          theme="green"
        />
        <StatCard
          icon={Package}
          label="Pending products"
          value={stats.pendingProducts}
          theme="yellow"
        />
        <StatCard
          icon={ShoppingBag}
          label="Pending orders"
          value={stats.pendingOrders}
          theme="yellow"
        />
        <StatCard
          icon={Boxes}
          label="Low stock"
          value={stats.lowStockProducts}
          theme="yellow"
          subtitle="Active products with 1–10 units"
        />
        <StatCard
          icon={AlertTriangle}
          label="Out of stock"
          value={stats.outOfStockProducts}
          theme="orange"
        />
      </div>
      <section className="rounded-3xl border border-stone-200 bg-white p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-black">Recent orders</h3>
        </div>
        <DataTable
          data={stats.recentOrders}
          emptyMessage="No orders yet. Your latest orders will appear here."
          columns={[
            { key: 'orderNumber', label: 'Order' },
            {
              key: 'createdAt',
              label: 'Date',
              render: (row) => new Date(row.createdAt).toLocaleDateString('en-IN'),
            },
            { key: 'quantity', label: 'Units' },
            {
              key: 'subtotal',
              label: 'Your subtotal',
              render: (row) =>
                row.subtotal.toLocaleString('en-IN', { style: 'currency', currency: 'INR' }),
            },
            {
              key: 'status',
              label: 'Status',
              render: (row) => <OrderStatusBadge status={row.status} />,
            },
          ]}
        />
      </section>
      <section className="rounded-3xl border border-stone-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-black">{stats.totalProducts ? 'Inventory' : 'No products yet'}</h3>
          <button
            className="text-sm font-bold text-green-800"
            onClick={() => navigate(stats.totalProducts ? 'inventory' : 'products')}
          >
            {stats.totalProducts ? 'Manage inventory' : 'View catalog'}
          </button>
        </div>
        {attention.map((product) => (
          <div
            key={product.id || product._id}
            className="mt-3 flex items-center justify-between gap-2 text-sm"
          >
            <span>
              {product.name} · {product.availableQuantity} units left
            </span>
            <button
              className="font-bold text-green-800"
              onClick={() => restock(product.id || product._id, 20)}
            >
              +20 units
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}

export default function SellerDashboard({ sellerUser, onLogout, onExitToMarketplace }) {
  // Navigation tabs
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' | 'products' | 'orders' | 'inventory' | 'earnings' | 'reviews' | 'profile'

  // Data states
  const [stats, setStats] = useState(null);
  const [profile, setProfile] = useState(null);
  const [statsError, setStatsError] = useState(false);
  const [statsVersion, refreshStats] = React.useReducer(n => n + 1, 0);
  useEffect(() => {
    let current = true;
    setStats(null);
    setStatsError(false);
    sellerApi.getStats()
      .then(data => { if (current) setStats(data); })
      .catch(() => { if (current) setStatsError(true); });
    return () => { current = false; };
  }, [statsVersion]);
  const [account, setAccount] = useState(null);
  const [accountVersion, refreshAccount] = React.useReducer((n) => n + 1, 0);
  useEffect(() => {
    let current = true;
    setAccount(null);
    sellerApi.getAccountStatus()
      .then((data) => { if (current) setAccount(data); })
      .catch(() => { if (current) setAccount({ status: 'Unavailable', actions: ['Retry the account check.'] }); });
    return () => { current = false; };
  }, [accountVersion]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState('');

  // Products filtering & search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [resubmitting, setResubmitting] = useState(null);
  const [reviewError, setReviewError] = useState('');
  const approvalFilter = ['APPROVED', 'PENDING', 'REJECTED'].includes(statusFilter) ? statusFilter : undefined;
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [categoryResults, setCategoryResults] = useState(null);
  const [categoryPage, setCategoryPage] = useState(1);
  useEffect(() => {
    if (activeTab !== 'products') return;
    let current = true;
    setCategoryResults(null);
    sellerApi.getProducts({ category: categoryFilter, approvalStatus: approvalFilter, page: categoryPage })
      .then(data => {
        if (!current) return;
        setReviewError('');
        if (categoryPage > data.totalPages) setCategoryPage(data.totalPages);
        else setCategoryResults(data);
      })
      .catch(() => {
        if (current) {
          setReviewError('Could not load products. Refresh to try again.');
        }
      });
    return () => { current = false; };
  }, [activeTab, categoryFilter, approvalFilter, categoryPage, statsVersion]);

  // Modals
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [archiveAction, setArchiveAction] = useState(null);
  const [archiving, setArchiving] = useState(false);
  const [archivePage, setArchivePage] = useState(1);
  const [archive, setArchive] = useState(null);
  const [archiveVersion, reloadArchive] = React.useReducer(n => n + 1, 0);
  useEffect(() => {
    if (activeTab !== 'archived') return;
    let current = true;
    setArchive(null);
    sellerApi.getProducts({ status: 'archived', page: archivePage })
      .then(data => {
        if (!current) return;
        if (archivePage > data.totalPages) setArchivePage(data.totalPages);
        else setArchive(data);
      })
      .catch(() => { if (current) setArchive({ error: true }); });
    return () => { current = false; };
  }, [activeTab, archivePage, archiveVersion]);

  // Inventory state
  const [inventory, setInventory] = useState(null);
  const [inventoryPage, setInventoryPage] = useState(1);
  const [inventoryFilter, setInventoryFilter] = useState({ stockFilter: '', search: '', sort: 'updated_desc' });
  const [inventoryVersion, refreshInventory] = React.useReducer(n => n + 1, 0);
  const [adjustingStock, setAdjustingStock] = useState(null);

  useEffect(() => {
    if (activeTab !== 'inventory') return;
    let current = true;
    setInventory(null);
    sellerApi.getInventory({ ...inventoryFilter, page: inventoryPage })
      .then(data => {
        if (!current) return;
        if (inventoryPage > data.totalPages) setInventoryPage(data.totalPages);
        else setInventory(data);
      })
      .catch(() => { if (current) setInventory({ error: true }); });
    return () => { current = false; };
  }, [activeTab, inventoryPage, inventoryFilter, inventoryVersion]);

  // Form State for Create / Edit Product
  const [gallery, setGallery] = useState([]);
  const [imageProgress, setImageProgress] = useState('');
  const [productForm, setProductForm] = useState({});
  const [productError, setProductError] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);

  const [owner, setOwner] = useState(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState('');

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  // 1. Load initial seller data
  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const [profileData, productsData, categoriesData] = await Promise.all([
        sellerApi.getProfile().catch(() => null),
        sellerApi.getProducts().catch(() => ({ products: [] })),
        sellerApi.getCategories().catch(() => []),
      ]);

      if (profileData) {
        setProfile(profileData.profile);
        setOwner(profileData.user);
      }
      if (productsData?.products) setProducts(productsData.products);
      if (categoriesData?.length > 0) {
        setCategories(categoriesData);
      }
    } catch (err) {
      console.error('Failed to load seller dashboard data:', err);
      showToast('Error loading dashboard data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Filtered Products
  const subcategories = categories.find(cat => cat._id === productForm.categoryId)?.subcategories || [];
  const catalog = categoryResults?.products || [];
  const filteredProducts = catalog.filter((p) => {
    const matchesSearch =
      !searchQuery ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'low_stock' && p.availableQuantity > 0 && p.availableQuantity <= 10) ||
      (statusFilter === 'out_of_stock' && p.availableQuantity <= 0) ||
      p.approvalStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleOpenCreateModal = () => {
    if (!account?.eligible) {
      showToast('Publishing is restricted. Check your account requirements.');
      return;
    }
    setEditingProduct(null);
    setGallery([]);
    setProductError('');
    setProductForm({
      name: '',
      categoryId: '',
      subcategoryId: null,
      price: '',
      unit: 'kg',
      availableQuantity: '',
      harvestDate: '',
      expiryDate: '',
      grade: 'A',
      isOrganic: true,
      description: '',
    });
    setIsProductModalOpen(true);
  };

  const handleOpenEditModal = async (row) => {
    setProductError('');
    try {
      const product = await sellerApi.getProductById(row.id || row._id);
      setEditingProduct(product);
      setGallery(product.images || []);
      setProductForm(editValues(product));
      setIsProductModalOpen(true);
    } catch (err) {
      showToast(err.message || 'Could not load product');
    }
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (savingProduct) return;
    setProductError('');
    setSavingProduct(true);
    let saved;
    try {
      const original = editingProduct ? editValues(editingProduct) : {};
      const { nutrition, shelfLifeDays, ...fields } = productForm;
      const patch = nutritionPatch(nutrition || {}, original.nutrition || {});
      const values = {
        ...fields,
        ...(Object.keys(patch).length ? { nutrition: patch } : {}),
        ...(shelfLifeDays !== undefined ? { shelfLifeDays: shelfLifeDays ? Number(shelfLifeDays) : null } : {}),
        price: Number(productForm.price),
        availableQuantity: Number(productForm.availableQuantity),
      };
      if (editingProduct) {
        const changes = Object.fromEntries(
          Object.entries(values).filter(([key, value]) => value !== original[key])
        );
        const changedImages = gallery.length !== editingProduct.images.length ||
          gallery.some((item, index) => item._id !== editingProduct.images[index]?._id);
        if (!Object.keys(changes).length && !changedImages) {
          setProductError('No changes to save.');
          return;
        }
        saved = Object.keys(changes).length
          ? await sellerApi.updateProduct(editingProduct.id, { ...changes, updatedAt: editingProduct.updatedAt })
          : editingProduct;
      } else {
        saved = await sellerApi.createProduct(values);
        setSearchQuery('');
        setStatusFilter('all');
        setCategoryFilter('all');
        setActiveTab('products');
      }
      const updated = await saveImages(saved, gallery, setImageProgress);
      setProducts(prev => [updated, ...prev.filter(item => item.id !== updated.id)]);
      showToast(editingProduct ? 'Product and images saved.' : 'Product submitted for approval.');
      setIsProductModalOpen(false);
    } catch (err) {
      if (saved) {
        const latest = await sellerApi.getProductById(saved.id).catch(() => saved);
        setEditingProduct(latest);
        setProductForm(editValues(latest));
        setGallery(latest.images || []);
        setProducts(prev => [latest, ...prev.filter(item => item.id !== latest.id)]);
        setProductError('Product exists. Check the saved images and retry. ' + err.message);
      } else {
        setProductError(err.message || 'Could not save product');
      }
      refreshAccount();
    } finally {
      if (saved) refreshStats();
      setImageProgress('');
      setSavingProduct(false);
    }
  };

  const handleResubmit = async (id) => {
    setResubmitting(id);
    setReviewError('');
    try {
      const updated = await sellerApi.resubmitProduct(id);
      setProducts(prev => prev.map(item => item.id === id ? updated : item));
      showToast('Product resubmitted for approval.');
      refreshStats();
    } catch (err) {
      setReviewError(err.message);
    } finally {
      setResubmitting(null);
    }
  };

  const handleArchive = async () => {
    if (!archiveAction || archiving) return;
    const { product, action } = archiveAction;
    const id = product.id || product._id;
    setArchiving(true);
    try {
      const result = await sellerApi.changeArchive(id, action);
      const restoring = action === 'restore';
      setProducts(prev => {
        const remaining = prev.filter(p => (p.id || p._id) !== id);
        return restoring ? [{ ...product, ...result }, ...remaining] : remaining;
      });
      if (restoring) reloadArchive();
      showToast(`"${product.name}" ${restoring ? 'restored' : 'moved to Archived products'}.`);
      setArchiveAction(null);
      refreshStats();
    } catch (err) {
      setArchiveAction({ product, action, error: err.message || 'Could not update product' });
    } finally {
      setArchiving(false);
    }
  };

  const handleAdjustStock = async (productId, delta, currentQuantity, updatedAt) => {
    if (adjustingStock === productId) return;
    setAdjustingStock(productId);
    try {
      const updated = await sellerApi.adjustInventory(productId, { delta, updatedAt });
      setProducts((prev) =>
        prev.map((p) =>
          (p.id || p._id) === productId ? { ...p, availableQuantity: updated.availableQuantity } : p
        )
      );
      setInventory((prev) =>
        prev
          ? {
              ...prev,
              products: prev.products.map((p) =>
                (p.id || p._id) === productId
                  ? { ...p, availableQuantity: updated.availableQuantity, lastStockUpdate: updated.lastStockUpdate, updatedAt: updated.updatedAt, stockStatus: updated.availableQuantity <= 0 ? 'Out of Stock' : updated.availableQuantity <= 10 ? 'Low Stock' : 'In Stock' }
                  : p
              ),
            }
          : prev
      );
      showToast(`Inventory updated to ${updated.availableQuantity} units`);
      refreshStats();
      refreshInventory();
    } catch (err) {
      showToast(err.message || 'Stock adjustment failed');
    } finally {
      setAdjustingStock(null);
    }
  };

  const handleSetStock = async (productId, newQuantity, updatedAt) => {
    if (adjustingStock === productId) return;
    if (newQuantity < 0) {
      showToast('Stock cannot be negative');
      return;
    }
    setAdjustingStock(productId);
    try {
      const updated = await sellerApi.adjustInventory(productId, { availableQuantity: newQuantity, updatedAt });
      setProducts((prev) =>
        prev.map((p) =>
          (p.id || p._id) === productId ? { ...p, availableQuantity: updated.availableQuantity } : p
        )
      );
      setInventory((prev) =>
        prev
          ? {
              ...prev,
              products: prev.products.map((p) =>
                (p.id || p._id) === productId
                  ? { ...p, availableQuantity: updated.availableQuantity, lastStockUpdate: updated.lastStockUpdate, updatedAt: updated.updatedAt, stockStatus: updated.availableQuantity <= 0 ? 'Out of Stock' : updated.availableQuantity <= 10 ? 'Low Stock' : 'In Stock' }
                  : p
              ),
            }
          : prev
      );
      showToast(`Stock set to ${updated.availableQuantity} units`);
      refreshStats();
      refreshInventory();
    } catch (err) {
      showToast(err.message || 'Stock update failed');
    } finally {
      setAdjustingStock(null);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const { street, city, state, pincode, certifications, ...fields } = Object.fromEntries(
      new FormData(e.currentTarget)
    );
    setSaving(true);
    setProfileError('');
    try {
      const updated = await sellerApi.updateProfile({
        ...fields,
        farmAddress: { street, city, state, pincode },
        certifications: certifications
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
      });
      setProfile(prev => ({ ...updated.profile, onboarding: prev.onboarding }));
      setOwner(updated.user);
      setEditing(false);
      showToast('Seller profile saved successfully!');
    } catch (err) {
      setProfileError(err.message || 'Failed to update seller profile');
    } finally {
      setSaving(false);
    }
  };

  const address = profile?.farmAddress;
  const profileFields = [
    ['farmName', 'Business name', profile?.farmName],
    ['name', 'Owner name', owner?.name],
    ['email', 'Email (used for sign-in)', owner?.email, 'email'],
    ['phone', 'Phone number', profile?.phone || owner?.phone, 'tel'],
    ['street', 'Business address', address?.street],
    ['city', 'City', address?.city],
    ['state', 'State', address?.state],
    ['pincode', 'PIN code', address?.pincode],
    ['bio', 'Business description', profile?.bio, 'textarea'],
    ['certifications', 'Certifications (comma-separated)', profile?.certifications?.join(', ')],
  ];

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'products', label: 'My Products', icon: Package, badge: stats?.totalProducts },
    { id: 'archived', label: 'Archived products', icon: Archive },
    { id: 'add_product', label: '+ Add Product', icon: Plus },
    { id: 'orders', label: 'Orders', icon: ShoppingBag, badge: stats?.totalOrders },
    { id: 'inventory', label: 'Inventory', icon: Boxes },
    { id: 'earnings', label: 'Earnings', icon: IndianRupee },
    { id: 'reviews', label: 'Reviews', icon: Star },
    { id: 'onboarding', label: 'Onboarding', icon: User },
    { id: 'documents', label: 'Documents', icon: ShieldCheck },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const handleNavClick = (tabId) => {
    if (tabId === 'add_product') {
      handleOpenCreateModal();
    } else {
      setActiveTab(tabId);
    }
  };

  const sellerDisplayName = profile?.farmName || sellerUser?.name || 'Seller';

  return (
    <DashboardLayout
      user={{
        name: sellerDisplayName,
        role: 'seller',
        avatar:
          profile?.profilePhoto ||
          'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80',
      }}
      role="seller"
      roleTitle="Seller"
      navItems={navItems}
      activeTab={activeTab}
      onNavigate={handleNavClick}
      onLogout={onLogout}
      onExitToMarketplace={onExitToMarketplace}
      title="Seller Dashboard"
      subtitle="Manage your products, orders and sales"
      searchPlaceholder="Search harvests, order numbers..."
    >
      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-20 right-6 z-50 bg-[#064E2B] text-white text-xs font-bold px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2 border border-emerald-400/40"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span role="status">{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="space-y-6 text-left">
        <section
          aria-label="Seller account"
          className="rounded-2xl border border-stone-200 bg-white p-4 text-sm"
        >
          <div className="flex flex-wrap items-center gap-3">
            <strong>Seller account</strong>
            <span
              role="status"
              className={`rounded-full px-3 py-1 text-xs font-bold ${account?.eligible ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-900'}`}
            >
              {account?.status || 'Checking...'}
            </span>
            <button className="ml-auto font-bold text-green-800" onClick={refreshAccount}>
              Refresh account
            </button>
          </div>
          {account && !account.eligible && (
            <div className="mt-3 space-y-2">
              <p>Publishing and new orders are paused.</p>
              <ul className="list-disc pl-5 text-stone-600">
                {account.actions.map((action) => (
                  <li key={action}>{action}</li>
                ))}
              </ul>
              <div className="flex gap-4 font-bold text-green-800">
                <button onClick={() => setActiveTab('onboarding')}>Onboarding</button>
                <button onClick={() => setActiveTab('documents')}>Documents</button>
              </div>
            </div>
          )}
        </section>
        {/* ========================================================= */}
        {['dashboard', 'overview', 'orders'].includes(activeTab) && (
          <SellerOverview
            stats={stats}
            error={statsError}
            refresh={refreshStats}
            navigate={setActiveTab}
            products={products}
            restock={handleAdjustStock}
          />
        )}

        {/* TAB 2: MY PRODUCTS (FULL CATALOG CRUD)                    */}
        {/* ========================================================= */}
        {activeTab === 'archived' && (
          <section className="bg-white rounded-3xl border border-stone-200 p-5 space-y-4">
            <h2 className="font-black">Archived products</h2>
            {!archive ? (
              <p role="status">Loading archived products...</p>
            ) : archive.error ? (
              <p role="alert">
                Could not load archived products. <button onClick={reloadArchive}>Retry</button>
              </p>
            ) : (
              <>
                <DataTable
                  data={archive.products}
                  emptyMessage="No archived products."
                  columns={[
                    { key: 'name', label: 'Product' },
                    { key: 'availableQuantity', label: 'Stock' },
                    {
                      key: 'archivedAt',
                      label: 'Archived',
                      render: (row) => new Date(row.archivedAt).toLocaleDateString(),
                    },
                    {
                      key: 'statusBeforeArchive',
                      label: 'Previous status',
                      render: (row) => row.statusBeforeArchive?.replaceAll('_', ' '),
                    },
                    {
                      key: 'actions',
                      label: 'Actions',
                      render: (row) => (
                        <button
                          className="font-bold text-green-800"
                          onClick={() => setArchiveAction({ product: row, action: 'restore' })}
                        >
                          Restore
                        </button>
                      ),
                    },
                  ]}
                />
                {archive.totalPages > 1 && (
                  <div className="flex gap-4 text-sm">
                    <button
                      disabled={archivePage === 1}
                      onClick={() => setArchivePage(archivePage - 1)}
                    >
                      Previous
                    </button>
                    <span>
                      {archivePage} / {archive.totalPages}
                    </span>
                    <button
                      disabled={archivePage >= archive.totalPages}
                      onClick={() => setArchivePage(archivePage + 1)}
                    >
                      Next
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        )}
        {activeTab === 'products' && (
          <div className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-black text-stone-900 tracking-tight">
                  Your Harvest Catalog
                </h3>
                <p className="text-xs text-stone-500">
                  Manage active listings, grades, prices, and organic certifications
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter products..."
                    className="pl-8 pr-3 py-1.5 rounded-full bg-stone-100 border border-stone-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#16A34A]/30"
                  />
                </div>

                <select
                  aria-label="Filter by category"
                  value={categoryFilter}
                  onChange={e => {
                    setCategoryPage(1);
                    setCategoryFilter(e.target.value);
                  }}
                  className="px-3 py-1.5 rounded-full bg-stone-100 text-xs font-bold"
                >
                  <option value="all">All categories</option>
                  {categories.map(cat => (
                    <React.Fragment key={cat._id}>
                      <option value={cat._id}>{cat.name}</option>
                      {cat.subcategories?.map(child => (
                        <option key={child._id} value={child._id}>{cat.name} / {child.name}</option>
                      ))}
                    </React.Fragment>
                  ))}
                </select>
                <select
                  aria-label="Filter by approval or stock"
                  value={statusFilter}
                  onChange={(e) => { setCategoryPage(1); setStatusFilter(e.target.value); }}
                  className="px-3 py-1.5 rounded-full bg-stone-100 border border-stone-200 text-xs font-bold text-stone-700"
                >
                  <option value="all">All Statuses</option>
                  <option value="APPROVED">Approved</option>
                  <option value="PENDING">Pending approval</option>
                  <option value="REJECTED">Rejected</option>
                  <option value="low_stock">Low Stock (&le;10)</option>
                  <option value="out_of_stock">Out of Stock</option>
                </select>

                <button className="text-xs font-bold text-green-800" onClick={refreshStats}>Refresh</button>
                <button
                  onClick={handleOpenCreateModal}
                  disabled={!account?.eligible}
                  className="px-4 py-1.5 rounded-full bg-[#16A34A] hover:bg-[#15803d] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Product</span>
                </button>
              </div>
            </div>

            <ProductCsv eligible={account?.eligible} onImported={() => {
              setCategoryFilter('all');
              setCategoryPage(1);
              setStatusFilter('PENDING');
              setSearchQuery('');
              refreshStats();
              loadDashboardData();
            }} />
            {reviewError && <p role="alert" className="text-sm text-rose-700">{reviewError}</p>}
            <DataTable
              columns={[
                {
                  key: 'name',
                  label: 'Product',
                  render: (row) => (
                    <div className="flex items-center gap-3">
                      <img
                        src={
                          row.image ||
                          'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=200&auto=format&fit=crop&q=80'
                        }
                        alt={row.name}
                        className="w-10 h-10 rounded-xl object-cover border border-stone-200"
                      />
                      <div>
                        <p className="font-bold text-stone-900">{row.name}</p>
                        <p className="text-xs text-emerald-700">
                          {[row.categoryName, row.subcategoryName].filter(Boolean).join(' / ')}
                        </p>
                        <p className="text-[10px] text-stone-400">
                          Grade {row.grade || 'A'} &bull;{' '}
                          {row.isOrganic ? 'Certified Organic' : 'Conventional'}
                        </p>
                      </div>
                    </div>
                  ),
                },
                {
                  key: 'price',
                  label: 'Price / Unit',
                  render: (row) => (
                    <span className="font-extrabold text-stone-900">
                      ₹{row.price}{' '}
                      <span className="text-stone-400 font-normal">/{row.unit || 'kg'}</span>
                    </span>
                  ),
                },
                {
                  key: 'availableQuantity',
                  label: 'Stock Crates',
                  render: (row) => (
                    <span
                      className={`font-black text-xs ${
                        row.availableQuantity <= 0
                          ? 'text-rose-600'
                          : row.availableQuantity <= 10
                            ? 'text-amber-600'
                            : 'text-emerald-700'
                      }`}
                    >
                      {row.availableQuantity} units
                    </span>
                  ),
                },
                {
                  key: 'approvalStatus',
                  label: 'Approval',
                  render: (row) => (
                    <div className="min-w-40 space-y-1">
                      <span className={`inline-block rounded-full px-2 py-1 text-xs font-bold ${
                        row.approvalStatus === 'APPROVED' ? 'bg-green-100 text-green-800' :
                        row.approvalStatus === 'REJECTED' ? 'bg-rose-100 text-rose-800' :
                        'bg-amber-100 text-amber-900'
                      }`}>{row.approvalStatus}</span>
                      {['inactive', 'suspended'].includes(row.status) && <p>Listing {row.status}</p>}
                      {row.submittedAt && <p>Submitted {new Date(row.submittedAt).toLocaleDateString()}</p>}
                      {row.reviewedAt && <p>Reviewed {new Date(row.reviewedAt).toLocaleDateString()}</p>}
                      {row.rejectionReason && <p className="max-w-60 break-words text-rose-700">Reason — {row.rejectionReason}</p>}
                    </div>
                  ),
                },
                {
                  key: 'actions',
                  label: 'Actions',
                  cellClassName: 'text-right',
                  render: (row) => (
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => handleOpenEditModal(row)}
                        className="p-1.5 rounded-lg border border-stone-200 hover:bg-stone-50 text-stone-600 transition cursor-pointer"
                        title="Edit Product and view update history"
                      >
                        <Edit2 className="inline w-3.5 h-3.5" /> Edit Product
                      </button>
                      {row.approvalStatus === 'REJECTED' && (
                        <button className="rounded-lg bg-green-700 p-2 font-bold text-white disabled:opacity-50"
                          disabled={!!resubmitting} onClick={() => handleResubmit(row.id)}>
                          {resubmitting === row.id ? 'Submitting…' : 'Resubmit'}
                        </button>
                      )}
                      <button
                        onClick={() => setArchiveAction({ product: row, action: 'archive' })}
                        className="p-1.5 rounded-lg border border-stone-200 hover:bg-stone-50"
                      >
                        <Archive className="inline w-3.5 h-3.5" /> Archive
                      </button>
                      <button
                        onClick={() => setArchiveAction({ product: row, action: 'delete' })}
                        className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 transition cursor-pointer"
                        title="Delete Produce"
                      >
                        <Trash2 className="inline w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  ),
                },
              ]}
              data={filteredProducts}
              emptyMessage={!categoryResults && !reviewError ? 'Loading products...' : 'No matching products'}
            />
            {categoryResults?.totalPages > 1 && (
              <div className="flex gap-4 text-sm">
                <button disabled={categoryPage === 1} onClick={() => setCategoryPage(categoryPage - 1)}>Previous</button>
                <span>{categoryPage} / {categoryResults.totalPages}</span>
                <button disabled={categoryPage >= categoryResults.totalPages} onClick={() => setCategoryPage(categoryPage + 1)}>Next</button>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: INVENTORY CONTROL                                  */}
        {/* ========================================================= */}
        {activeTab === 'inventory' && (
          <div className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-black text-stone-900 tracking-tight">
                  Live Inventory Management
                </h3>
                <p className="text-xs text-stone-500">
                  Manage stock quantities, track updates, and sync with customer marketplace
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={inventoryFilter.stockFilter}
                  onChange={(e) => setInventoryFilter((prev) => ({ ...prev, stockFilter: e.target.value, page: 1 }))}
                  className="px-3 py-1.5 rounded-full bg-stone-100 border border-stone-200 text-xs font-bold text-stone-700"
                >
                  <option value="">All Stock</option>
                  <option value="in">In Stock</option>
                  <option value="low">Low Stock (≤10)</option>
                  <option value="out">Out of Stock</option>
                </select>
                <select
                  value={inventoryFilter.sort}
                  onChange={(e) => setInventoryFilter((prev) => ({ ...prev, sort: e.target.value }))}
                  className="px-3 py-1.5 rounded-full bg-stone-100 border border-stone-200 text-xs font-bold text-stone-700"
                >
                  <option value="updated_desc">Recently Updated</option>
                  <option value="stock_asc">Stock: Low to High</option>
                  <option value="stock_desc">Stock: High to Low</option>
                  <option value="name_asc">Name: A-Z</option>
                </select>
                <input
                  type="text"
                  placeholder="Search products..."
                  value={inventoryFilter.search}
                  onChange={(e) => setInventoryFilter((prev) => ({ ...prev, search: e.target.value, page: 1 }))}
                  className="px-3 py-1.5 rounded-full bg-stone-100 border border-stone-200 text-xs w-48"
                />
                <button onClick={refreshInventory} className="text-xs font-bold text-green-800">
                  Refresh
                </button>
              </div>
            </div>

            {!inventory ? (
              <div className="py-8 text-center text-stone-500">Loading inventory...</div>
            ) : inventory.error ? (
              <div className="py-8 text-center text-red-600">
                Failed to load inventory. <button onClick={refreshInventory} className="underline">Retry</button>
              </div>
            ) : inventory.products.length === 0 ? (
              <div className="py-8 text-center text-stone-500">No products found. Add products to manage inventory.</div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm" role="grid">
                    <thead>
                      <tr className="border-b border-stone-200 text-left text-xs font-bold text-stone-500 uppercase tracking-wider">
                        <th className="pb-3 px-2">Product</th>
                        <th className="pb-3 px-2 text-center">Stock</th>
                        <th className="pb-3 px-2 text-center">Status</th>
                        <th className="pb-3 px-2 text-center">Price / Unit</th>
                        <th className="pb-3 px-2 text-center">Last Updated</th>
                        <th className="pb-3 px-2 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {inventory.products.map((prod) => (
                        <tr key={prod.id || prod._id} className="hover:bg-stone-50/50">
                          <td className="py-3 px-2">
                            <div className="flex items-center gap-3">
                              <img
                                src={prod.image}
                                alt={prod.name}
                                className="w-10 h-10 rounded-xl object-cover border border-stone-200"
                              />
                              <div>
                                <p className="font-bold text-stone-900">{prod.name}</p>
                                <p className="text-[11px] text-stone-500">
                                  {prod.categoryName}{prod.subcategoryName && ` / ${prod.subcategoryName}`}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-2 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <span
                                className={`font-black text-xs ${
                                  prod.availableQuantity <= 0
                                    ? 'text-rose-600'
                                    : prod.availableQuantity <= 10
                                    ? 'text-amber-600'
                                    : 'text-emerald-700'
                                }`}
                              >
                                {prod.availableQuantity} {prod.unit}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-2 text-center">
                            <span
                              className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                prod.stockStatus === 'In Stock'
                                  ? 'bg-green-100 text-green-800'
                                  : prod.stockStatus === 'Low Stock'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {prod.stockStatus}
                            </span>
                          </td>
                          <td className="py-3 px-2 text-center font-bold text-stone-900">
                            ₹{prod.price}/{prod.unit}
                          </td>
                          <td className="py-3 px-2 text-center text-[11px] text-stone-500">
                            {prod.lastStockUpdate
                              ? new Date(prod.lastStockUpdate).toLocaleString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : prod.updatedAt
                              ? new Date(prod.updatedAt).toLocaleString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : 'Never'}
                          </td>
                          <td className="py-3 px-2 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => handleAdjustStock(prod.id || prod._id, -10, prod.availableQuantity, prod.updatedAt)}
                                disabled={prod.availableQuantity <= 0 || adjustingStock === prod.id}
                                className="px-2 py-1 bg-white border border-stone-200 rounded-lg text-xs font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
                                title="Decrease by 10"
                              >
                                -10
                              </button>
                              <button
                                onClick={() => handleAdjustStock(prod.id || prod._id, 20, prod.availableQuantity, prod.updatedAt)}
                                disabled={adjustingStock === prod.id}
                                className="px-2 py-1 bg-[#16A34A] text-white rounded-lg text-xs font-bold hover:bg-[#15803d] shadow-xs cursor-pointer"
                                title="Increase by 20"
                              >
                                +20
                              </button>
                              <SetStockInput
                                productId={prod.id || prod._id}
                                currentQuantity={prod.availableQuantity}
                                updatedAt={prod.updatedAt}
                                onSetStock={handleSetStock}
                                disabled={adjustingStock === prod.id}
                              />
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {inventory.totalPages > 1 && (
                  <div className="flex items-center justify-between pt-2 border-t border-stone-200">
                    <p className="text-xs text-stone-500">
                      Page {inventory.page} of {inventory.totalPages} — {inventory.total} products
                    </p>
                    <div className="flex gap-2">
                      <button
                        disabled={inventory.page === 1}
                        onClick={() => setInventoryPage(inventory.page - 1)}
                        className="px-3 py-1.5 rounded-lg border border-stone-200 text-xs font-bold text-stone-700 hover:bg-stone-50 disabled:opacity-40"
                      >
                        Previous
                      </button>
                      <button
                        disabled={inventory.page >= inventory.totalPages}
                        onClick={() => setInventoryPage(inventory.page + 1)}
                        className="px-3 py-1.5 rounded-lg border border-stone-200 text-xs font-bold text-stone-700 hover:bg-stone-50 disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: PROFILE SETTINGS                                   */}
        {/* ========================================================= */}
        {activeTab === 'documents' && <SellerDocuments onStatusChange={refreshAccount} />}
        {activeTab === 'onboarding' &&
          (loading ? (
            <p>Loading application...</p>
          ) : !profile ? (
            <button onClick={loadDashboardData}>Could not load application. Retry</button>
          ) : (
            <SellerOnboarding
              fields={profileFields}
              saved={profile.onboarding}
              onSave={(onboarding) => {
                setProfile((prev) => ({ ...prev, onboarding }));
                refreshAccount();
              }}
            />
          ))}
        {activeTab === 'profile' && (
          <div className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-xs max-w-2xl">
            <h3 className="text-base font-black text-stone-900 tracking-tight mb-1">
              Seller profile
            </h3>
            {loading ? (
              <p>Loading seller profile...</p>
            ) : !profile ? (
              <p role="alert">
                Could not load your profile.{' '}
                <button onClick={loadDashboardData} className="underline">
                  Retry
                </button>
              </p>
            ) : (
              <form key={String(editing)} onSubmit={handleSaveProfile} className="mt-5 text-sm">
                <fieldset disabled={saving} className="grid gap-4 sm:grid-cols-2">
                  <ProfileFields fields={profileFields} editing={editing} />
                </fieldset>
                {profileError && (
                  <p role="alert" className="mt-4 text-red-700">
                    {profileError}
                  </p>
                )}
                <div className="mt-6 flex gap-4">
                  <button
                    type={editing ? 'submit' : 'button'}
                    disabled={saving}
                    onClick={editing ? undefined : () => setEditing(true)}
                    className="px-6 py-2.5 rounded-full bg-[#16A34A] hover:bg-[#15803d] text-white font-bold inline-flex items-center gap-2 disabled:opacity-50"
                  >
                    {editing && <Save className="w-4 h-4" />}
                    {saving ? 'Saving...' : editing ? 'Save profile' : 'Edit profile'}
                  </button>
                  {editing && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        setEditing(false);
                        setProfileError('');
                      }}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        )}
      </div>

      {/* CREATE / EDIT PRODUCT MODAL */}
      <AnimatePresence>
        {isProductModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !savingProduct && setIsProductModalOpen(false)}
              className="fixed inset-0 bg-stone-950/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-lg bg-white rounded-3xl p-6 shadow-2xl border border-stone-200 z-10 max-h-[90vh] overflow-y-auto text-left"
            >
              <div className="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
                <h3 className="text-base font-black text-stone-900">
                  {editingProduct ? 'Edit Product' : 'Add Product'}
                </h3>
                <button
                  disabled={savingProduct}
                  onClick={() => setIsProductModalOpen(false)}
                  className="p-1 rounded-full text-stone-400 hover:text-stone-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveProduct} className="space-y-3.5 text-xs">
                {editingProduct && (
                  <UpdateHistory
                    entries={editingProduct.updateHistory || []}
                    categories={categories}
                  />
                )}
                <fieldset disabled={savingProduct} className="space-y-3.5">
                  <div>
                    <label htmlFor="product-name" className="font-bold text-stone-700 block mb-1">
                      Product name *
                    </label>
                    <input
                      id="product-name"
                      type="text"
                      required
                      value={productForm.name}
                      onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                      placeholder="e.g. Royal Gala Apples"
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-200 bg-stone-50 text-stone-900"
                    />
                  </div>

                  <label className="block font-bold text-stone-700">
                    Category *
                    <select
                      required
                      value={productForm.categoryId}
                      onChange={(e) =>
                        setProductForm({ ...productForm, categoryId: e.target.value, subcategoryId: null })
                      }
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50"
                    >
                      <option value="">Choose a category</option>
                      {categories.map((cat) => (
                        <option key={cat._id || cat.id} value={cat._id || cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block font-bold text-stone-700">
                    Subcategory
                    <select disabled={!subcategories.length} value={productForm.subcategoryId || ''}
                      onChange={e => setProductForm({ ...productForm, subcategoryId: e.target.value || null })}
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50">
                      <option value="">{productForm.categoryId ? 'No subcategory' : 'Choose a category first'}</option>
                      {subcategories.map(child => (
                        <option key={child._id} value={child._id}>{child.name}</option>
                      ))}
                    </select>
                  </label>
                  {!categories.length && !loading && (
                    <button type="button" onClick={loadDashboardData}>
                      No categories available. Retry
                    </button>
                  )}
                  <label className="block font-bold text-stone-700">
                    Product description *
                    <textarea
                      rows={5}
                      maxLength={5000}
                      required
                      value={productForm.description}
                      onChange={(e) =>
                        setProductForm({ ...productForm, description: e.target.value })
                      }
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 font-normal"
                    />
                  </label>
                  <NutritionFields form={productForm} setForm={setProductForm}
                    servingSize={editingProduct?.nutrition?.servingSize} />
                  <div className="grid grid-cols-2 gap-3">
                    {['harvestDate', 'expiryDate'].map((field) => (
                      <label key={field} className="font-bold text-stone-700">
                        {field === 'harvestDate' ? 'Harvest date' : 'Expiry date'}
                        {(!editingProduct || productForm.harvestDate || productForm.expiryDate) && ' *'}
                        <input
                          type="date"
                          required={!editingProduct || !!productForm.harvestDate || !!productForm.expiryDate}
                          value={productForm[field]}
                          min={field === 'expiryDate' ? productForm.harvestDate : undefined}
                          onChange={(e) =>
                            setProductForm({ ...productForm, [field]: e.target.value })
                          }
                          className="mt-1 w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 font-normal"
                        />
                      </label>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="product-price"
                        className="font-bold text-stone-700 block mb-1"
                      >
                        Price (₹) *
                      </label>
                      <input
                        id="product-price"
                        min="0.01"
                        step="0.01"
                        type="number"
                        required
                        value={productForm.price}
                        onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                        placeholder="180"
                        className="w-full px-3.5 py-2 rounded-xl border border-stone-200 bg-stone-50 text-stone-900"
                      />
                    </div>
                    <div>
                      <label htmlFor="product-unit" className="font-bold text-stone-700 block mb-1">
                        Unit *
                      </label>
                      <select
                        id="product-unit"
                        required
                        value={productForm.unit}
                        onChange={(e) => setProductForm({ ...productForm, unit: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-stone-200 bg-stone-50 text-stone-900"
                      >
                        {editingProduct && !['kg', 'dozen', 'piece'].includes(productForm.unit) && (
                          <option value={productForm.unit}>{productForm.unit}</option>
                        )}
                        <option value="kg">kg</option>
                        <option value="dozen">dozen</option>
                        <option value="piece">piece</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="product-stock"
                        className="font-bold text-stone-700 block mb-1"
                      >
                        Stock quantity *
                      </label>
                      <input
                        id="product-stock"
                        required
                        min="0"
                        step="any"
                        type="number"
                        value={productForm.availableQuantity}
                        onChange={(e) =>
                          setProductForm({ ...productForm, availableQuantity: e.target.value })
                        }
                        className="w-full px-3.5 py-2 rounded-xl border border-stone-200 bg-stone-50 text-stone-900"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-stone-700 block mb-1">Quality Grade</label>
                      <select
                        value={productForm.grade}
                        onChange={(e) => setProductForm({ ...productForm, grade: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-stone-200 bg-stone-50 text-stone-900 font-bold"
                      >
                        <option value="A">Grade A (Choice Fresh)</option>
                        <option value="B">Grade B (Standard)</option>
                        <option value="C">Grade C</option>
                      </select>
                    </div>
                  </div>

                  <ProductImages images={gallery} onChange={setGallery} onError={setProductError} />
                  {imageProgress && <p role="status" className="font-bold text-green-800">{imageProgress}</p>}
                </fieldset>
                {productError && (
                  <p role="alert" className="text-red-700">
                    {productError}
                  </p>
                )}
                <div className="pt-3 flex justify-end gap-2 border-t border-stone-100">
                  <button
                    type="button"
                    disabled={savingProduct}
                    onClick={() => setIsProductModalOpen(false)}
                    className="px-4 py-2 border border-stone-200 rounded-xl font-bold text-stone-600 hover:bg-stone-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      savingProduct ||
                      (!account?.eligible &&
                        (!editingProduct || editingProduct.status === 'active'))
                    }
                    className="px-5 py-2 bg-[#16A34A] hover:bg-[#15803d] text-white rounded-xl font-bold transition shadow-xs disabled:opacity-50"
                  >
                    {savingProduct
                      ? 'Saving...'
                      : editingProduct
                        ? 'Save Changes'
                        : 'Submit for approval'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Product archive and restore confirmation */}
      <AnimatePresence>
        {archiveAction && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="archive-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !archiving && setArchiveAction(null)}
              className="fixed inset-0 bg-stone-950/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-stone-200 z-10 text-center space-y-4"
            >
              <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h4 id="archive-title" className="font-extrabold text-base text-stone-900">
                  <span className="capitalize">{archiveAction.action}</span> “
                  {archiveAction.product.name}”?
                </h4>
                <p className="text-xs text-stone-500 mt-1">
                  {archiveAction.action === 'restore'
                    ? 'This returns the product to its previous status. Active products will be visible to customers.'
                    : 'This moves the product to Archived products. Stock and order history are preserved, and you can restore it later.'}
                </p>
                {archiveAction.error && (
                  <p role="alert" className="mt-2 text-sm text-rose-700">
                    {archiveAction.error}
                  </p>
                )}
              </div>
              <div className="flex justify-center gap-2 pt-2">
                <button
                  disabled={archiving}
                  onClick={() => setArchiveAction(null)}
                  className="px-4 py-2 border border-stone-200 rounded-xl text-xs font-bold text-stone-600 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  disabled={archiving}
                  onClick={handleArchive}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition shadow-xs"
                >
                  {archiving ? 'Saving...' : 'Confirm ' + archiveAction.action}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  );
}
