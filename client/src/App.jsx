import {
  Route,
  Routes,
} from "react-router-dom";

import AnnouncementBar from "./components/layout/AnnouncementBar";
import Navbar from "./components/layout/Navbar";
import ProtectedRoute from "./components/ProtectedRoute.jsx";

import Account from "./pages/Account.jsx";
import AccountSecurity from "./pages/AccountSecurity.jsx";
import AddressBook from "./pages/AddressBook.jsx";
import Cart from "./pages/Cart.jsx";
import Checkout from "./pages/Checkout.jsx";
import Collections from "./pages/Collections.jsx";
import Home from "./pages/Home.jsx";
import MyOrders from "./pages/MyOrders.jsx";
import NewArrivals from "./pages/NewArrivals.jsx";
import OrderDetails from "./pages/OrderDetails.jsx";
import OrderSuccess from "./pages/OrderSuccess.jsx";
import OrderTracking from "./pages/OrderTracking.jsx";
import PlaceholderPage from "./pages/PlaceholderPage.jsx";
import ProductDetails from "./pages/ProductDetails.jsx";
import Products from "./pages/Products.jsx";
import Wishlist from "./pages/Wishlist.jsx";

import AdminInvoicePage from "./pages/admin/AdminInvoicePage.jsx";
import AdminOrderDetails from "./pages/admin/AdminOrderDetails.jsx";
import AdminOrders from "./pages/admin/AdminOrders.jsx";
import AdminProductEdit from "./pages/admin/AdminProductEdit.jsx";
import AdminProducts from "./pages/admin/AdminProducts.jsx";
import AdminReviews from "./pages/admin/AdminReviews.jsx";

import AdminProductUpload from "./pages/AdminProductUpload.jsx";

import CustomerInvoicePage from "./pages/orders/CustomerInvoicePage.jsx";

function App() {
  return (
    <>
      <AnnouncementBar />

      <Navbar />

      <Routes>
        {/* PUBLIC */}

        <Route
          path="/"
          element={<Home />}
        />

        {/* ACCOUNT / AUTH */}

        <Route
          path="/login"
          element={<Account />}
        />

        <Route
          path="/account"
          element={<Account />}
        />

        <Route
          path="/account/security"
          element={
            <ProtectedRoute
              allowedRoles={[
                "customer",
                "admin",
              ]}
            >
              <AccountSecurity />
            </ProtectedRoute>
          }
        />

        <Route
          path="/account/addresses"
          element={
            <ProtectedRoute
              allowedRoles={[
                "customer",
                "admin",
              ]}
            >
              <AddressBook />
            </ProtectedRoute>
          }
        />

        {/* CUSTOMER ORDERS */}

        <Route
          path="/account/orders"
          element={
            <ProtectedRoute
              allowedRoles={[
                "customer",
                "admin",
              ]}
            >
              <MyOrders />
            </ProtectedRoute>
          }
        />

        <Route
          path="/account/orders/:orderNumber"
          element={
            <ProtectedRoute
              allowedRoles={[
                "customer",
                "admin",
              ]}
            >
              <OrderDetails />
            </ProtectedRoute>
          }
        />

        <Route
          path="/account/orders/:orderNumber/invoice"
          element={
            <ProtectedRoute
              allowedRoles={[
                "customer",
                "admin",
              ]}
            >
              <CustomerInvoicePage />
            </ProtectedRoute>
          }
        />

        {/* ADMIN PRODUCTS */}

        <Route
          path="/admin/products"
          element={
            <ProtectedRoute
              allowedRoles={["admin"]}
            >
              <AdminProducts />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/products/new"
          element={
            <ProtectedRoute
              allowedRoles={["admin"]}
            >
              <AdminProductUpload />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/products/:id/edit"
          element={
            <ProtectedRoute
              allowedRoles={["admin"]}
            >
              <AdminProductEdit />
            </ProtectedRoute>
          }
        />

        {/* ADMIN ORDERS / REVIEWS */}

        <Route
          path="/admin/orders"
          element={
            <ProtectedRoute
              allowedRoles={["admin"]}
            >
              <AdminOrders />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/orders/:orderNumber"
          element={
            <ProtectedRoute
              allowedRoles={["admin"]}
            >
              <AdminOrderDetails />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/orders/:orderNumber/invoice"
          element={
            <ProtectedRoute
              allowedRoles={["admin"]}
            >
              <AdminInvoicePage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/reviews"
          element={
            <ProtectedRoute
              allowedRoles={["admin"]}
            >
              <AdminReviews />
            </ProtectedRoute>
          }
        />

        {/* PRODUCT CATALOGUE */}

        <Route
          path="/products"
          element={<Products />}
        />

        <Route
          path="/women"
          element={
            <Products
              fixedGender="women"
              title="Women Collection"
            />
          }
        />

        <Route
          path="/men"
          element={
            <Products
              fixedGender="men"
              title="Men Collection"
            />
          }
        />

        <Route
          path="/kids"
          element={
            <Products
              fixedGender="kids"
              title="Kids Collection"
            />
          }
        />

        <Route
          path="/collections"
          element={<Collections />}
        />

        <Route
          path="/new-arrivals"
          element={<NewArrivals />}
        />

        <Route
          path="/products/:slug"
          element={<ProductDetails />}
        />

        {/* SHOPPING */}

        <Route
          path="/wishlist"
          element={<Wishlist />}
        />

        <Route
          path="/cart"
          element={<Cart />}
        />

        <Route
          path="/checkout"
          element={<Checkout />}
        />

        {/* ORDER SUCCESS / TRACKING */}

        <Route
          path="/order-success/:orderNumber"
          element={<OrderSuccess />}
        />

        <Route
          path="/track-order"
          element={<OrderTracking />}
        />

        {/* 404 */}

        <Route
          path="*"
          element={
            <PlaceholderPage
              title="Page Not Found"
            />
          }
        />
      </Routes>
    </>
  );
}

export default App;