# Phase 7.1 — System Audit & Feature Gap Analysis

Ngày rà soát: **02/12/2026**. Phạm vi: read-only audit tại branch `develop`, HEAD `eca539576a38b00bb20a8b9afc458e8b8adea691`. Không chạy full test/build, không gọi AI provider, không ghi database và không sửa source.

## 1. Baseline và nguồn bằng chứng

- Baseline Phase 6D.5: **134 sản phẩm đang bán, 342 biến thể, 25 Finder-ready**, 22 bảng và 4 trigger. Public API đã liệt kê đủ 134 sản phẩm.
- Tái sử dụng `docs/paddle-finder/phase-6d5-final-verification-activation-report.md`: storefront smoke 1440/390 px, catalog, chi tiết/biến thể/giỏ khách, Finder và Chatbot.
- Tái sử dụng `docs/paddle-finder/phase-5e-full-stack-uat-report.md`: API UAT 14/14, commerce regression 11/11, frontend 16/16, responsive Finder/Chatbot. Không suy rộng kết quả này sang các trang chưa được kiểm tra.
- Tái sử dụng báo cáo Phase 6A/6B/6D0 cho Analytics, History, Bulk Import và dependency advisories. Không chạy lại các bộ đã đạt.
- Worktree có sẵn nhiều artifact/ảnh/báo cáo Phase 6 chưa track; audit không thay đổi chúng.

Quy ước: **COMPLETE** = có đủ chuỗi UI–API–nghiệp vụ–dữ liệu và có bằng chứng phù hợp; **PARTIAL** = đã dùng được nhưng thiếu phần quan trọng; **MISSING** = chưa có chuỗi triển khai; **DEFECT** = lỗi đã tái hiện/được nghiệm thu ghi nhận; **OPTIONAL** = không bắt buộc cho phạm vi đồ án hiện tại.

## 2. Feature Gap Analysis

| Nhóm / chức năng | Trạng thái | Bằng chứng và nhận định |
|---|---|---|
| Danh sách sản phẩm | PARTIAL | `/products`, `/category/:slug`, `ProductPage`, `GET /api/products`; hiển thị/lọc catalog thật nhưng tải và render toàn bộ 134 bản ghi. |
| Tìm kiếm | PARTIAL | Header/query `?search=`, `GET /api/products/search/:keyword`; LIKE theo tên/SKU/hãng/danh mục, chưa phân trang, chưa xếp hạng mức khớp. |
| Bộ lọc và sắp xếp | PARTIAL | `ProductFilter` và `ProductPage` lọc danh mục/hãng/giá, sort giá/ngày ở client; API không nhận filter/sort, trường `created_at` không được trả trong list nên sort “mới nhất” không có dữ liệu tin cậy. |
| Phân trang storefront | MISSING | UI không có pagination; list/search/category API không nhận `page/limit`, Phase 6D.5 xác nhận render toàn bộ kết quả. |
| Chi tiết, biến thể, tồn kho | COMPLETE | `/products/:slug`, `ProductDetailPage`, `GET /api/products/slug/:slug`; trả variants, ảnh và stock; smoke Phase 6D.5 kiểm tra biến thể còn/hết hàng. |
| Bộ sưu tập ảnh sản phẩm | PARTIAL | Có ảnh chính và ảnh variant, nhưng UI thumbnail chỉ lặp ảnh hiện hành; bảng `product_images` tồn tại nhưng không có route/service/UI sử dụng. |
| Sản phẩm liên quan | MISSING | Không có API, service hay component related-products. |
| Đánh giá sản phẩm | MISSING | Không có route/API/schema/component review/rating storefront. |
| Giỏ hàng | COMPLETE | `CartPage`/localStorage hỗ trợ thêm, sửa số lượng, xóa; checkout server xác thực lại giá/tồn kho. Phù hợp phạm vi giỏ khách hiện hành. |
| Checkout và tạo đơn | COMPLETE | `/checkout`, `POST /api/orders`; hỗ trợ khách/đăng nhập, idempotency, transaction, khóa tồn kho và chống oversell; đã có commerce UAT. |
| Địa chỉ giao hàng | PARTIAL | Chỉ có một trường `users.address` hoặc nhập địa chỉ khác theo đơn; chưa có sổ nhiều địa chỉ/mặc định/API riêng. |
| Phí vận chuyển | MISSING | Không có bảng/quy tắc/API/UI tính phí; tổng đơn chỉ là tổng dòng hàng. |
| Khuyến mãi/coupon | MISSING | Chỉ dùng `old_price` để thể hiện giảm giá; không có promotion/coupon schema, validation hay áp dụng tại checkout. |
| Thanh toán | PARTIAL | Checkout chỉ COD và lưu `payment_method`; bảng `payments` có trong baseline cũ nhưng không có route/service/flow đối soát. Thanh toán online là OPTIONAL nếu không nằm trong phạm vi đồ án được duyệt. |
| Đăng ký/đăng nhập/hồ sơ | PARTIAL | Auth JWT, register/login và sửa hồ sơ có đủ; chưa có đổi/quên mật khẩu, xác minh email hoặc quản lý phiên. |
| Lịch sử/chi tiết đơn | COMPLETE | `ProfilePage`, `GET /api/orders/user/:userId`, `/:id/detail`; ownership được kiểm tra. |
| Theo dõi đơn | PARTIAL | Hiển thị trạng thái Pending→Confirmed→Shipping→Completed/Cancelled; chưa có mã vận đơn, hãng vận chuyển hoặc timeline sự kiện. |
| Hủy đơn | COMPLETE | Khách chỉ hủy Pending; Admin theo transition; transaction hoàn tồn kho và đã có regression concurrency. |
| Admin sản phẩm | COMPLETE | CRUD logic, bật/tắt, upload ảnh, biến thể và Bulk Import preview/confirm có route/UI; import đã có UAT riêng. |
| Admin tồn kho | PARTIAL | Sửa `stock` trực tiếp theo biến thể; chưa có nhập/xuất/điều chỉnh, lịch sử tồn hoặc cảnh báo tồn thấp. |
| Admin đơn hàng | COMPLETE | Danh sách, chi tiết và state transition hợp lệ; hủy hoàn tồn kho. |
| Admin khách hàng | PARTIAL | Danh sách, đổi role, xóa user; thiếu tìm kiếm/phân trang, khóa tài khoản và lịch sử hoạt động. |
| Admin khuyến mãi | MISSING | Không có route/page/service/schema promotion/coupon. |
| Admin doanh thu | PARTIAL | Dashboard có tổng doanh thu, số liệu tổng và doanh thu theo tháng; thiếu bộ lọc thời gian, báo cáo chi tiết/export/refund. |
| Admin nội dung website | PARTIAL | Có CRUD menu/category/brand; `news/about/contact` là trang tĩnh, không có quản trị bài viết/banner/chính sách. |
| Paddle Finder | COMPLETE | UI questionnaire, API recommendation, deterministic scoring, 25 Finder-ready; Phase 6D.4/6D.5 xác minh rank, budget, empty-result và mobile. Radar chưa kích hoạt do 0 Radar-ready, không được coi là lỗi Finder. |
| Chatbot | DEFECT | Luồng deterministic, session, guardrail và Finder conversation đã có; tìm cụm nhiều từ trả sai loại sản phẩm (mục 3). Policy/knowledge corpus chưa cấu hình là OPTIONAL theo phạm vi hiện tại. |
| Recommendation History | COMPLETE | List/detail, pagination, saved, delete, rerun, ownership và UI `/recommendation-history`; Phase 6B có UAT. |
| Recommendation Analytics | COMPLETE | Event ingest, Admin report/dashboard, auth/rate limit và responsive; Phase 6A có nghiệm thu. |

## 3. Known Issues — phạm vi và nguyên nhân sơ bộ

1. **Storefront chưa phân trang — xác nhận.** `ProductPage` gọi list/search một lần rồi filter/sort/render toàn bộ; `productRoutes` list/search/category không có `page`, `limit`, metadata hay LIMIT/OFFSET. Ảnh hưởng thời gian tải, DOM, băng thông và khả năng mở rộng của cả `/products`, category và search.
2. **Chatbot sai với “Tìm vợt Scorpeus Pro IV” — xác nhận.** `chatbotCatalogService.search()` loại stop-word rồi chấp nhận `tokens.some(...)`, cắt `slice(0,5)` mà không chấm điểm/xếp hạng. Token chung `pro` làm năm mẫu áo đứng trước sản phẩm đúng; Phase 6D.5 tái hiện ở cả 1440 và 390 px. Lỗi nằm ở catalog search Chatbot, không nằm ở Finder engine.
3. **Product detail tràn ngang tại 390 px — DEFECT theo bằng chứng chủ dự án.** CSS đổi grid thành một cột nhưng chưa đặt `min-width: 0` cho grid/flex children; `.tab-content img` chỉ `max-width: 480px` (không ràng buộc `100%` theo vùng nội dung), trong khi container/tab có gutter. Đây là các điểm nghi ngờ chính cần targeted browser regression ở Phase 7.2; chưa tự kết luận redesign.
4. **Dependency advisories — còn tồn tại.** Audit gần nhất ghi nhận 6 production advisories: 1 critical (`proxy-addr`), 1 high (`body-parser`), 4 moderate (`mysql2`, `qs`, chuỗi `exceljs`/`uuid`). Hiện Backend không bật trust proxy và import có Admin auth/limits, nhưng đường JSON chung và cấu hình reverse proxy phải xử lý trước khi mở ra mạng. Không chạy `npm audit` lại và không nâng dependency trong Phase 7.1.
5. **README/tài liệu cài đặt lệch hiện trạng — xác nhận.** README gốc chỉ mô tả commerce/Admin cơ bản, thiếu Finder, Chatbot, History, Analytics, migrations/import và feature flags; vẫn gọi DB là MySQL trong khi baseline nghiệm thu dùng MariaDB 11.5.2. `Frontend/README.md` vẫn là nội dung mẫu Vite. Hướng dẫn env/start/migration/restore và trạng thái AI OFF chưa được hợp nhất.

## 4. Frontend Inventory

Các trang đều nằm dưới `Frontend/src/pages/<page>/index.jsx`, stylesheet cùng thư mục `style.scss` (trừ `saleOffPage` dùng style chung theo import hiện hành); layout dùng `userLayout` hoặc `adminLayout`.

### Storefront

| Route | Trang/component chính | Thành phần liên quan |
|---|---|---|
| `/` | `HomePage` | `Banner`, `CategorySection`, `ProductSection`, `PaddleFinderPromo`; `homePage/style.scss` |
| `/products`, `/category/:slug` | `ProductPage` | `ProductFilter`, `ProductCard`, `Breadcrumb`; `productPage/style.scss` |
| `/saleoff` | `SaleOffPage` | `ProductFilter`, `ProductCard` |
| `/products/:slug` | `ProductDetailPage` | `ProductImage`, `Breadcrumb`, `Toast`; `productDetailPage/style.scss` |
| `/cart` | `CartPage` | `ProductImage`, `Breadcrumb`, `Toast`; `cartPage/style.scss` |
| `/checkout` | `CheckOutPage` | `ProductImage`, `Breadcrumb`, `Toast`; `checkOutPage/style.scss` |
| `/login`, `/register` | `LoginPage`, `RegisterPage` | `auth.scss`, page styles |
| `/profile` | `ProfilePage` | order list/detail/cancel, link History; `profilePage/style.scss` |
| `/wishlist` | `WishListPage` | wishlist state, product detail lookup; `wishListPage/style.scss` |
| `/paddle-finder` | `PaddleFinderPage` | questions, recommendation cards, advisor/radar; `paddleFinderPage/style.scss` và component styles |
| `/recommendation-history`, `/:id` | `RecommendationHistoryPage` | `HistoryActions`, recommendation cards; page style |
| `/news`, `/aboutus`, `/contactus` | `NewsPage`, `AboutUsPage`, `ContactUsPage` | page styles; nội dung tĩnh |
| Toàn storefront | `UserLayout` | `Header`, `Footer`, `ChatbotWidget`, scroll controls; styles tương ứng |

### Admin (`/admin` + route con)

| Route | Trang chính | Stylesheet/chức năng |
|---|---|---|
| `/admin` | `AdminDashBoardPage` | dashboard totals/revenue; page style + `adminLayout/style.scss` |
| `/admin/menus` | `AdminMenuPage` | CRUD menu; page style |
| `/admin/categories` | `AdminCategoryPage` | CRUD category; page style |
| `/admin/brands` | `AdminBrandPage` | CRUD brand; page style |
| `/admin/products` | `AdminProductPage` | CRUD/status/upload; page style |
| `/admin/products/import` | `AdminProductImportPage` | template/preview/confirm; page style |
| `/admin/products/:productId/variants` | `AdminVariantPage` | variant/stock/image; page style |
| `/admin/orders` | `AdminOrderPage` | detail/status; page style |
| `/admin/users` | `AdminUserPage` | customer/role/delete; page style |
| `/admin/paddle-specs` | `AdminPaddleSpecsPage` | spec inventory/readiness; page style |
| `/admin/paddle-specs/:productId` | `AdminPaddleSpecDetailPage` | technical/source/review/radar data; page style + `PaddleRadarChart` |
| `/admin/recommendation-analytics` | `AdminRecommendationAnalyticsPage` | filters/KPI/top products; page style |

UI/UX có bằng chứng: storefront list render 134 cards không pagination; product detail tràn ngang 390 px; Chatbot multi-token hiển thị kết quả sai; Vite build Phase 5E từng cảnh báo bundle 526,17 kB; Finder/Chatbot/Analytics responsive đã PASS trong phạm vi từng báo cáo. Không đề xuất đổi nhận diện, màu hay bố cục trong audit này.

## 5. Backlog ưu tiên đề xuất

| Ưu tiên | Hạng mục | Hiện trạng / bằng chứng | Ảnh hưởng | Phụ thuộc | Phase đề xuất |
|---|---|---|---|---|---|
| P0 | Xử lý dependency advisories đường HTTP | 1 critical, 1 high, 4 moderate theo audit Phase 6D0 | Bảo mật/availability khi mở mạng | Xác minh phiên bản fix, regression auth/upload/order, cấu hình proxy | 7.2A Security hardening |
| P0 | Giữ invariant checkout/stock khi thay commerce | Hiện PASS; transaction/idempotency/concurrency là vùng dữ liệu trọng yếu | Oversell, trừ/hoàn tồn sai | Bắt buộc giữ targeted commerce tests; không cần viết lại | Xuyên suốt 7.2 |
| P1 | Pagination + server-side search/filter/sort | MISSING/PARTIAL; 134 cards render một lần | Hiệu năng và trải nghiệm catalog | Contract API, URL query state, metadata, regression category/search | 7.2B Storefront catalog |
| P1 | Sửa tìm kiếm Chatbot theo mức khớp | DEFECT Phase 6D.5; token `pro` lấn cụm chính xác | Kết quả tư vấn bán hàng sai | Ranking exact phrase/token count/category intent; fixture regression, không gọi provider | 7.2C Chatbot |
| P1 | Sửa overflow product detail 390 px | DEFECT; điểm nghi ngờ ở intrinsic sizing/image | Mobile không dùng được đầy đủ | Targeted 390 px measurement và regression screenshot/DOM | 7.2B UI fix |
| P1 | Phí vận chuyển và quy tắc tổng đơn | MISSING | Tổng tiền checkout chưa phản ánh vận chuyển | Chủ dự án chốt quy tắc/phạm vi; schema/API/order snapshot | 7.3 Commerce completion |
| P1 | Khuyến mãi/coupon nếu thuộc yêu cầu đồ án | MISSING; `old_price` không phải promotion engine | Nghiệp vụ checkout/Admin thiếu | Cần duyệt rule, usage limit, thời gian, transaction | 7.3 sau phê duyệt |
| P2 | Product gallery, related products, reviews | PARTIAL/MISSING | Nội dung PDP và tin cậy mua hàng | Duyệt phạm vi; reviews cần schema/auth/moderation | 7.3; reviews có thể chuyển P3 |
| P2 | Sổ địa chỉ và order tracking rõ hơn | PARTIAL | Tái mua/tra cứu chưa thuận tiện | Schema address; quyết định có tích hợp vận chuyển không | 7.3 |
| P2 | Admin inventory/customer/revenue/content | PARTIAL | Vận hành thủ công, thiếu lọc/audit/export/CMS | Ưu tiên từng module, không gom thành redesign | 7.4 Admin completion |
| P2 | Đồng bộ README và cài đặt | DEFECT tài liệu | Onboarding/deploy dễ sai | Chốt lệnh migration, env mẫu, feature flags, MariaDB | 7.2D Documentation |
| P2 | Giảm bundle theo route | Cảnh báo 526,17 kB Phase 5E | Tải lần đầu | Đo lại sau thay đổi; giữ lazy routes | 7.4 Performance |
| P3 | Thanh toán online | OPTIONAL; hiện COD hoạt động | Mở rộng phương thức thanh toán | Chọn cổng, webhook, idempotency, reconciliation và sandbox | Chỉ làm khi chủ dự án duyệt |
| P3 | Chatbot policy/knowledge corpus | OPTIONAL; hiện trả limitation an toàn | Mở rộng nội dung hỗ trợ | Corpus được duyệt/versioned; không giao LLM tự tạo policy | Sau Phase 7 |
| P3 | Radar storefront | OPTIONAL; 0 Radar-ready, Finder không phụ thuộc Radar | Trực quan hóa nâng cao | Dữ liệu/rubric Radar được xác minh | Sau khi có dữ liệu duyệt |

## 6. Đề xuất thứ tự triển khai

1. **7.2A:** xử lý advisories có nguy cơ cao và giữ commerce invariants.
2. **7.2B:** pagination server-side và sửa responsive product detail; không redesign.
3. **7.2C:** sửa ranking Chatbot bằng deterministic logic + targeted regression.
4. **7.2D:** đồng bộ README sau khi contract/cấu hình 7.2 ổn định.
5. **7.3–7.4:** chỉ nhận các mục commerce/Admin/PDP đã được chủ dự án duyệt; P3 không tự đưa vào phạm vi.

**Điểm dừng:** chờ chủ dự án duyệt backlog, đặc biệt phạm vi shipping/promotion/reviews/payment, trước khi sửa source hoặc schema.
