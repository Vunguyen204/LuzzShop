import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import ScrollToTop from "./components/scrollToTop/index.jsx";
import ScrollTopButton from "./components/scrollToTopButton/index.jsx";
import "./index.scss";
import "./api/http.js";
import { adminRoutes } from "./routes";
import { prepareAdminEntry } from "./routes/adminEntry";
import { captureResetLink } from "./config/resetLink";

captureResetLink();

const root = ReactDOM.createRoot(document.getElementById("root"));
const render = (adminEntry) => root.render(
  <React.StrictMode>
    <BrowserRouter>
      <ScrollToTop />
      <App adminEntry={adminEntry} />
      <ScrollTopButton />
    </BrowserRouter>
  </React.StrictMode>
);

const adminEntry = prepareAdminEntry(window.location.pathname, adminRoutes, localStorage);
if (adminEntry) void adminEntry.then(render, () => render());
else render();
