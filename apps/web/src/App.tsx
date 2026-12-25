import { Route, Routes } from 'react-router-dom';
import DesignSystemPage from './pages/DesignSystemPage';
import HomePage from './pages/HomePage';
import ProductsPage from './pages/ProductsPage';
import ProductDetailPage from './pages/ProductDetailPage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import AccountPage from './pages/AccountPage';
import AdminLoginPage from './pages/AdminLoginPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AdminProductsPage from './pages/AdminProductsPage';
import AdminProductEditorPage from './pages/AdminProductEditorPage';
import AdminCategoriesPage from './pages/AdminCategoriesPage';
import AdminCollectionsPage from './pages/AdminCollectionsPage';
import AdminAttributesPage from './pages/AdminAttributesPage';
import AdminInventoryPage from './pages/AdminInventoryPage';
import AdminOrdersPage from './pages/AdminOrdersPage';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/design-system" element={<DesignSystemPage />} />
      <Route path="/products" element={<ProductsPage />} />
      <Route path="/products/:slug" element={<ProductDetailPage />} />
      <Route path="/cart" element={<CartPage />} />
      <Route path="/checkout" element={<CheckoutPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/account" element={<AccountPage />} />
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin" element={<AdminDashboardPage />} />
      <Route path="/admin/orders" element={<AdminOrdersPage />} />
      <Route path="/admin/products" element={<AdminProductsPage />} />
      <Route path="/admin/products/:id" element={<AdminProductEditorPage />} />
      <Route path="/admin/categories" element={<AdminCategoriesPage />} />
      <Route path="/admin/collections" element={<AdminCollectionsPage />} />
      <Route path="/admin/attributes" element={<AdminAttributesPage />} />
      <Route path="/admin/inventory" element={<AdminInventoryPage />} />
    </Routes>
  );
}
