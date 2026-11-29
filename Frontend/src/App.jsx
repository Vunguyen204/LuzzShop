import { Routes, Route } from "react-router-dom";
import { Suspense } from "react";

import UserLayout from "./layouts/UserLayout";
import { userRoutes, adminRoutes } from "./routes";

import { AdminLayout } from "./routes/adminEntry";
const routeLoading = <p className="container" role="status">Đang tải trang…</p>;

function App({ adminEntry }) {
  const Layout = adminEntry?.Layout || AdminLayout;
  return (
    <Routes>
      <Route path="/" element={<UserLayout />}>
        {userRoutes.map((route, index) => {
          const Page = route.component;

          return (
            <Route
              key={index}
              path={route.path === "/" ? "" : route.path.substring(1)}
              element={<Suspense fallback={routeLoading}><Page /></Suspense>}
            />
          );
        })}
      </Route>

      <Route path="/admin" element={<Suspense fallback={routeLoading}><Layout /></Suspense>}>
        {adminRoutes.map((route, index) => {
          const Page = adminEntry?.route === route ? adminEntry.Page : route.component;

          return <Route key={index} path={route.path} element={<Suspense fallback={routeLoading}><Page /></Suspense>} />;
        })}
      </Route>
    </Routes>
  );
}

export default App;
