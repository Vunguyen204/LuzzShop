import { lazy } from "react";

export const LoginPage = lazy(() => import("../pages/loginPage"));
export const ForgotPasswordPage = lazy(() => import("../pages/passwordRecoveryPage").then((page) => ({ default: page.ForgotPasswordPage })));
export const ResetPasswordPage = lazy(() => import("../pages/passwordRecoveryPage").then((page) => ({ default: page.ResetPasswordPage })));
export const RegisterPage = lazy(() => import("../pages/registerPage"));
export const ProductPage = lazy(() => import("../pages/productPage"));
export const SaleOffPage = lazy(() => import("../pages/saleOffPage"));
export const CartPage = lazy(() => import("../pages/cartPage"));
export const CheckOutPage = lazy(() => import("../pages/checkOutPage"));
export const ProfilePage = lazy(() => import("../pages/profilePage"));
export const RecommendationHistoryPage = lazy(() => import("../pages/recommendationHistoryPage"));
export const NewsPage = lazy(() => import("../pages/newsPage"));
export const AboutUsPage = lazy(() => import("../pages/aboutUsPage"));
export const ContactUsPage = lazy(() => import("../pages/contactUsPage"));
export const WishListPage = lazy(() => import("../pages/wishListPage"));
