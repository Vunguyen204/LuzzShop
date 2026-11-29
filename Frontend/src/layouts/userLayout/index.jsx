import { Outlet } from "react-router-dom";
import { useEffect, useState } from "react";
import axios from "axios";
import { apiUrl } from "../../config/api";
import { ParentCategoriesContext } from "../../config/parentCategories";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import ChatbotWidget from "../../components/chatbotWidget";
import "./style.scss";

function UserLayout() {
  const [categories, setCategories] = useState([]);
  useEffect(() => {
    const controller = new AbortController();
    axios.get(apiUrl("/api/categories/parents"), { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setCategories(data); })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  return (
    <ParentCategoriesContext.Provider value={categories}>
      <Header />

      <main className="main-content">
        <Outlet />
      </main>

      <Footer />
      <ChatbotWidget />
    </ParentCategoriesContext.Provider>
  );
}

export default UserLayout;
