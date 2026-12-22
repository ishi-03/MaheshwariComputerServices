import { lazy } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { createBrowserRouter, createRoutesFromElements, Route, RouterProvider } from "react-router-dom";
import store from "./redux/store.js";
import App from "./App.jsx";
import PrivateRoute from "./components/PrivateRoute.jsx";
import AdminRoute from "./pages/admin/AdminRoute.jsx";
import RouteError from "./components/RouteError.jsx";
// The landing page is part of the main bundle so the first paint never waits for a second request
import Home from "./pages/Home.jsx";
import "./index.css";

// Every other page is its own chunk, downloaded the first time it is visited
const Login = lazy(() => import("./pages/auth/Login.jsx"));
const Register = lazy(() => import("./pages/auth/Register.jsx"));
const Shop = lazy(() => import("./pages/Shop.jsx"));
const ProductDetails = lazy(() => import("./pages/Products/ProductDetails.jsx"));
const Favorites = lazy(() => import("./pages/Products/Favorites.jsx"));
const Cart = lazy(() => import("./pages/Cart.jsx"));
const ContactUs = lazy(() => import("./pages/ContactUs.jsx"));
const AboutUs = lazy(() => import("./pages/AboutUs.jsx"));
const Profile = lazy(() => import("./pages/User/Profile.jsx"));
const Shipping = lazy(() => import("./pages/Orders/Shipping.jsx"));
const PlaceOrder = lazy(() => import("./pages/Orders/PlaceOrder.jsx"));
const Order = lazy(() => import("./pages/Orders/Order.jsx"));
const UserOrder = lazy(() => import("./pages/User/UserOrder.jsx"));
const TrackPage = lazy(() => import("./pages/admin/helps/TrackPage.jsx"));
const EnterTracking = lazy(() => import("./pages/admin/helps/EnterTracking.jsx"));
const PrivacyPolicy = lazy(() => import("./pages/admin/helps/PrivacyPolicy.jsx"));
const RefundPolicy = lazy(() => import("./pages/admin/helps/RefundPolicy.jsx"));
const ShippingPolicy = lazy(() => import("./pages/admin/helps/ShippingPolicy.jsx"));
const TermsAndConditions = lazy(() => import("./pages/admin/helps/TermsnConditions.jsx"));

// Admin area (charts, Excel import, forms) never loads for shoppers
const AdminLayout = lazy(() => import("./pages/admin/AdminLayout.jsx"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard.jsx"));
const UserList = lazy(() => import("./pages/admin/UserList.jsx"));
const CategoryList = lazy(() => import("./pages/admin/CategoryList.jsx"));
const ProductList = lazy(() => import("./pages/admin/ProductList.jsx"));
const AllProducts = lazy(() => import("./pages/admin/AllProducts.jsx"));
const ProductUpdate = lazy(() => import("./pages/admin/ProductUpdate.jsx"));
const OrderList = lazy(() => import("./pages/admin/OrderList.jsx"));
const ImportProducts = lazy(() => import("./pages/admin/ImportProducts.jsx"));
const RestockHistoryPage = lazy(() => import("./pages/admin/RestockingHistoryPage.jsx"));

const router = createBrowserRouter(
  createRoutesFromElements(
    <Route path="/" element={<App />} errorElement={<RouteError />}>
      {/* Errors inside a page render here, inside the layout (header stays visible) */}
      <Route errorElement={<RouteError />}>
        <Route index element={<Home />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="favorite" element={<Favorites />} />
        <Route path="product/:id" element={<ProductDetails />} />
        <Route path="cart" element={<Cart />} />
        <Route path="shop" element={<Shop />} />
        <Route path="contact" element={<ContactUs />} />
        <Route path="about" element={<AboutUs />} />
        <Route path="privacy-policy" element={<PrivacyPolicy />} />
        <Route path="refund-policy" element={<RefundPolicy />} />
        <Route path="shipping-policy" element={<ShippingPolicy />} />
        <Route path="terms" element={<TermsAndConditions />} />
        <Route path="track/:orderId" element={<TrackPage />} />
        <Route path="enter-tracking" element={<EnterTracking />} />

        {/* Signed-in users */}
        <Route element={<PrivateRoute />}>
          <Route path="profile" element={<Profile />} />
          <Route path="shipping" element={<Shipping />} />
          <Route path="placeorder" element={<PlaceOrder />} />
          <Route path="order/:id" element={<Order />} />
          <Route path="order-history" element={<UserOrder />} />
          <Route path="user-order" element={<UserOrder />} />
        </Route>

        {/* Admins */}
        <Route path="admin" element={<AdminRoute />}>
          <Route element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="userlist" element={<UserList />} />
            <Route path="categorylist" element={<CategoryList />} />
            <Route path="productlist" element={<ProductList />} />
            <Route path="productlist/:pageNumber" element={<ProductList />} />
            <Route path="allproductslist" element={<AllProducts />} />
            <Route path="product/update/:id" element={<ProductUpdate />} />
            <Route path="orderlist" element={<OrderList />} />
            <Route path="import" element={<ImportProducts />} />
            <Route path="restock-history" element={<RestockHistoryPage />} />
          </Route>
        </Route>

        <Route path="*" element={<RouteError />} />
      </Route>
    </Route>
  )
);

// A chunk or its CSS failed to preload (usually right after a new deploy): reload once to
// get the new version. A second failure within 10s falls through to the error screen.
window.addEventListener("vite:preloadError", (event) => {
  const lastReload = Number(sessionStorage.getItem("chunk-reload-at") || 0);
  if (Date.now() - lastReload < 10000) return;
  event.preventDefault();
  sessionStorage.setItem("chunk-reload-at", String(Date.now()));
  window.location.reload();
});

createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <RouterProvider router={router} />
  </Provider>
);
