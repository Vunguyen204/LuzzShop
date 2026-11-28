import { Outlet } from "react-router-dom";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import ChatbotWidget from "../../components/chatbotWidget";
import "./style.scss";

function UserLayout() {
  return (
    <>
      <Header />

      <main className="main-content">
        <Outlet />
      </main>

      <Footer />
      <ChatbotWidget />
    </>
  );
}

export default UserLayout;
