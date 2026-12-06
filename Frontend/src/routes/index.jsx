import HomePage from "../pages/homePage";
import ProductDetailPage from "../pages/productDetailPage";
import PaddleFinderPage from "../pages/paddleFinderPage";
import { historyPath } from "../api/recommendationHistoryApi";
import {
  LoginPage,
  ForgotPasswordPage,
  ResetPasswordPage,
  RegisterPage,
  ProductPage,
  SaleOffPage,
  CartPage,
  CheckOutPage,
  ProfilePage,
  RecommendationHistoryPage,
  NewsPage,
  AboutUsPage,
  ContactUsPage,
  WishListPage,
} from "./lazyPages";
import {
  DashBoardPage,
  AdminMenuPage,
  AdminCategoryPage,
  AdminBrandPage,
  AdminProductPage,
  AdminProductReviewsPage,
  AdminProductImportPage,
  AdminVariantPage,
  AdminOrderPage,
  AdminShippingPolicyPage,
  AdminVoucherPage,
  AdminInventoryPage,
  AdminRevenuePage,
  AdminUserPage,
  AdminPaddleSpecsPage,
  AdminPaddleSpecDetailPage,
  AdminRecommendationAnalyticsPage,
} from "./adminEntry";

export const ROUTERS = {
  USER: {
    HOME: "/",
    LOGIN: "/login",
    FORGOT_PASSWORD: "/forgot-password",
    RESET_PASSWORD: "/reset-password",
    REGISTER: "/register",
    PRODUCT: "/products",
    SALEOFF: "/saleoff",
    // PRODUCT_DETAIL: "/products/:id",
    PRODUCT_DETAIL: "/products/:slug",
    CATEGORY: "/category/:slug",
    CART: "/cart",
    CHECKOUT: "/checkout",
    PROFILE: "/profile",
    NEWS: "/news",
    ABOUTUS: "/aboutus",
    CONTACTUS: "/contactus",
    WISHLIST: "/wishlist",
    PADDLE_FINDER: "/paddle-finder",
  },

  ADMIN: {
    DASHBOARD: "",
    MENU: "menus",
    CATEGORY: "categories",
    BRAND: "brands",
    PRODUCT: "products",
    PRODUCT_IMPORT: "products/import",
    PRODUCT_REVIEWS: "product-reviews",
    VARIANT: "products/:productId/variants",
    ORDER: "orders",
    SHIPPING_POLICY: "shipping-policy",
    VOUCHERS: "vouchers",
    INVENTORY: "inventory",
    REVENUE: "revenue",
    USER: "users",
    PADDLE_SPECS: "paddle-specs",
    PADDLE_SPEC_DETAIL: "paddle-specs/:productId",
    RECOMMENDATION_ANALYTICS: "recommendation-analytics",
  },
};

export const userRoutes = [
  { path: historyPath, component: RecommendationHistoryPage },
  { path: `${historyPath}/:id`, component: RecommendationHistoryPage },
  {
    path: ROUTERS.USER.HOME,
    component: HomePage,
  },
  {
    path: ROUTERS.USER.LOGIN,
    component: LoginPage,
  },
  { path: ROUTERS.USER.FORGOT_PASSWORD, component: ForgotPasswordPage },
  { path: ROUTERS.USER.RESET_PASSWORD, component: ResetPasswordPage },
  {
    path: ROUTERS.USER.REGISTER,
    component: RegisterPage,
  },
  {
    path: ROUTERS.USER.PRODUCT,
    component: ProductPage,
  },
  {
    path: ROUTERS.USER.SALEOFF,
    component: SaleOffPage,
  },
  {
    path: ROUTERS.USER.CATEGORY,
    component: ProductPage,
  },
  {
    path: ROUTERS.USER.PRODUCT_DETAIL,
    component: ProductDetailPage,
  },
  {
    path: ROUTERS.USER.CART,
    component: CartPage,
  },
  {
    path: ROUTERS.USER.CHECKOUT,
    component: CheckOutPage,
  },
  {
    path: ROUTERS.USER.PROFILE,
    component: ProfilePage,
  },
  {
    path: ROUTERS.USER.NEWS,
    component: NewsPage,
  },
  {
    path: ROUTERS.USER.ABOUTUS,
    component: AboutUsPage,
  },
  {
    path: ROUTERS.USER.CONTACTUS,
    component: ContactUsPage,
  },
  {
    path: ROUTERS.USER.WISHLIST,
    component: WishListPage,
  },
  {
    path: ROUTERS.USER.PADDLE_FINDER,
    component: PaddleFinderPage,
  },
];

export const adminRoutes = [
  {
    path: ROUTERS.ADMIN.DASHBOARD,
    component: DashBoardPage,
  },
  {
    path: ROUTERS.ADMIN.MENU,
    component: AdminMenuPage,
  },
  {
    path: ROUTERS.ADMIN.CATEGORY,
    component: AdminCategoryPage,
  },
  {
    path: ROUTERS.ADMIN.BRAND,
    component: AdminBrandPage,
  },
  {
    path: ROUTERS.ADMIN.PRODUCT,
    component: AdminProductPage,
  },
  {
    path: ROUTERS.ADMIN.PRODUCT_REVIEWS,
    component: AdminProductReviewsPage,
  },
  {
    path: ROUTERS.ADMIN.VARIANT,
    component: AdminVariantPage,
  },
  {
    path: ROUTERS.ADMIN.PRODUCT_IMPORT,
    component: AdminProductImportPage,
  },
  {
    path: ROUTERS.ADMIN.ORDER,
    component: AdminOrderPage,
  },
  {
    path: ROUTERS.ADMIN.SHIPPING_POLICY,
    component: AdminShippingPolicyPage,
  },
  { path: ROUTERS.ADMIN.VOUCHERS, component: AdminVoucherPage },
  { path: ROUTERS.ADMIN.INVENTORY, component: AdminInventoryPage },
  { path: ROUTERS.ADMIN.REVENUE, component: AdminRevenuePage },
  {
    path: ROUTERS.ADMIN.USER,
    component: AdminUserPage,
  },
  {
    path: ROUTERS.ADMIN.PADDLE_SPECS,
    component: AdminPaddleSpecsPage,
  },
  {
    path: ROUTERS.ADMIN.PADDLE_SPEC_DETAIL,
    component: AdminPaddleSpecDetailPage,
  },
  {
    path: ROUTERS.ADMIN.RECOMMENDATION_ANALYTICS,
    component: AdminRecommendationAnalyticsPage,
  },
];
