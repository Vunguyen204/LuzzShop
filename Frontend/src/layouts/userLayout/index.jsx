import { matchPath, Outlet, useLocation, useMatch } from "react-router-dom";
import { useEffect, useState } from "react";
import axios from "axios";
import { apiUrl } from "../../config/api";
import { ParentCategoriesContext } from "../../config/parentCategories";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import ChatbotWidget from "../../components/chatbotWidget";
import AuthLayout from "../../pages/AuthLayout";
import { ROUTERS } from "../../routes";
import "./style.scss";

const trustBarRoutes = ["HOME", "PRODUCT", "CATEGORY", "SALEOFF", "PRODUCT_DETAIL"];

function UserLayout() {
  const registerRoute = useMatch(ROUTERS.USER.REGISTER);
  const { pathname } = useLocation();
  const authRoute = ["LOGIN", "REGISTER", "FORGOT_PASSWORD", "RESET_PASSWORD"]
    .some((route) => matchPath(ROUTERS.USER[route], pathname));
  const showTrustBar = trustBarRoutes.some((route) => matchPath(ROUTERS.USER[route], pathname));
  const [categories, setCategories] = useState([]);
  useEffect(() => {
    const controller = new AbortController();
    // Reuse one category response for the header tree, footer and home.
    queueMicrotask(() => {
      if (controller.signal.aborted) return;
      axios.get(apiUrl("/api/categories"), { signal: controller.signal })
        .then(({ data }) => { if (!controller.signal.aborted) setCategories(data); })
        .catch(() => undefined);
    });
    return () => controller.abort();
  }, []);
  return (
    <ParentCategoriesContext.Provider value={categories}>
      {authRoute ? (
        <AuthLayout registration={Boolean(registerRoute)}>
          <Outlet />
        </AuthLayout>
      ) : (
        <>
          <Header />
          <main className="main-content">
            <Outlet />
          </main>
          <Footer showTrustBar={showTrustBar} />
          <ChatbotWidget />
        </>
      )}
    </ParentCategoriesContext.Provider>
  );
}

export default UserLayout;
