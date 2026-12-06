import { lazy } from "react";
import { matchRoutes } from "react-router-dom";

const loaders = new WeakMap();
const loadLayout = () => import("../layouts/adminLayout");
export const AdminLayout = lazy(loadLayout);

function lazyAdminPage(load) {
  const Page = lazy(load);
  loaders.set(Page, load);
  return Page;
}

export const DashBoardPage = lazyAdminPage(() => import("../pages/adminDashBoardPage"));
export const AdminRevenuePage = lazyAdminPage(() => import("../pages/adminRevenuePage"));
export const AdminMenuPage = lazyAdminPage(() => import("../pages/adminMenuPage"));
export const AdminCategoryPage = lazyAdminPage(() => import("../pages/adminCategoryPage"));
export const AdminBrandPage = lazyAdminPage(() => import("../pages/adminBrandPage"));
export const AdminProductPage = lazyAdminPage(() => import("../pages/adminProductPage"));
export const AdminProductReviewsPage = lazyAdminPage(() => import("../pages/adminProductReviewsPage"));
export const AdminProductImportPage = lazyAdminPage(() => import("../pages/adminProductImportPage"));
export const AdminVariantPage = lazyAdminPage(() => import("../pages/adminVariantPage"));
export const AdminOrderPage = lazyAdminPage(() => import("../pages/adminOrderPage"));
export const AdminShippingPolicyPage = lazyAdminPage(() => import("../pages/adminShippingPolicyPage"));
export const AdminVoucherPage = lazyAdminPage(() => import("../pages/adminVoucherPage"));
export const AdminInventoryPage = lazyAdminPage(() => import("../pages/adminInventoryPage"));
export const AdminUserPage = lazyAdminPage(() => import("../pages/adminUserPage"));
export const AdminPaddleSpecsPage = lazyAdminPage(() => import("../pages/adminPaddleSpecsPage"));
export const AdminPaddleSpecDetailPage = lazyAdminPage(() => import("../pages/adminPaddleSpecDetailPage"));
export const AdminRecommendationAnalyticsPage = lazyAdminPage(() => import("../pages/adminRecommendationAnalyticsPage"));

export function prepareAdminEntry(pathname, routes, storage) {
  if (!/^\/admin(?:\/|$)/i.test(pathname)) return null;
  const matches = matchRoutes([{ path: "/admin", children: routes }], pathname);
  const route = matches?.at(-1)?.route;
  const loadPage = loaders.get(route?.component);
  if (!loadPage) return null;

  try {
    if (!storage.getItem("token") || Number(JSON.parse(storage.getItem("user"))?.role_id) !== 1) return null;
  } catch {
    return null;
  }

  return Promise.all([loadLayout(), loadPage()]).then(([layout, page]) => ({
    Layout: layout.default,
    route,
    Page: page.default,
  }));
}
