# LuzzShop — Phase 6C.2 Performance Optimization & Verification

Ngày 30/11/2026. **CONDITIONAL PASS.** Build, kiểm thử chức năng, entry JS và giảm request API đều đạt. Home còn 28 request so với mục tiêu 24. Admin deep link cần theo dõi LCP.

## Kết quả đo

Vite production build và preview, Chrome 1440×900, không throttling, loopback, một navigation đo mỗi route trong cùng browser context, quan sát 1,3 giây. Dữ liệu clone MariaDB cùng quy mô baseline. Một số resource được cache hoặc revalidate, nên tổng JS gzip bên dưới tính từ artifact của các file JS browser thực sự request, không lấy transferSize trong lượt ấm.

| Chỉ số | 6C.1 | 6C.2 | Thay đổi |
|---|---:|---:|---:|
| Entry JS | 546,12 kB | 279,76 kB | −48,8% |
| Entry JS gzip | 157,47 kB | 88,22 kB | −44,0% |
| Tổng JS ban đầu trên Home | 546,12 kB | 331,50 kB | −39,3% |
| Tổng JS gzip ban đầu trên Home | 157,47 kB | 108,41 kB | −31,2% |
| CSS ban đầu trên Home gzip | 49,82 kB | 37,11 kB | −25,5% |
| Home authenticated request | 32 | 28 | −12,5% |
| Home API request | 13 | 5 | −61,5% |

Home tải entry và bốn chunk chia sẻ, không tải chunk Admin. Chunk JS lớn nhất 279,76 kB, tiếp theo Axios 42,07 kB và Admin Paddle Specs Detail khoảng 25,51 kB. Không còn cảnh báo vượt 500 kB. Bốn request JS chia sẻ bù lại một phần tám request API đã loại bỏ. Không thay ngưỡng cảnh báo hoặc gom chunk chỉ để đạt chỉ tiêu request.

| Trang | Load ms trước → sau | LCP ms trước → sau | CLS trước → sau | Request trước → sau |
|---|---:|---:|---:|---:|
| Home | 57 → 62 | 112 → 116 | 0,0019 → 0,0019 | 32 → 28 |
| Product Detail | 71 → 64 | 172 → 184 | 0,0454 → 0,0768 | 13 → 17 |
| Paddle Finder | 35 → 46 | 168 → 120 | 0,0030 → 0,0030 | 15 → 19 |
| Admin Analytics | 42 → 52 | 156 → 388 | 0,0001 → 0,0001 | 7 → 17 |

Thử lazy Product Detail/Finder cho LCP 444/480 ms trong mẫu cùng môi trường. Bản cuối để hai route này eager và vẫn đạt mục tiêu entry. Admin lazy tách layout và trang, deep link có thêm bước tải nên LCP ghi nhận cao hơn 232 ms trong mẫu. Đây là đo đơn lượt, chưa có thống kê median lạnh/ấm nhiều lần để định lượng độ ổn định của chênh lệch.

## Source và kiểm thử

- `App.jsx`, `routes/index.jsx` và `routes/lazyPages.jsx` tách route với React.lazy và Suspense. Giữ nguyên các path và guard hiện tại.
- `layouts/userLayout/index.jsx`, `config/parentCategories.js`, Header và CategorySection chia sẻ một request danh mục cha.
- `api/wishlistState.js`, `config/wishlistStore.js`, ProductCard và WishlistPage dùng chung wishlist API. Cache theo tài khoản và phiên trong RAM. Gộp request đồng thời, bỏ response cũ khi đổi phiên và làm mới sau mutation. Luồng login/logout và HTTP 401 cập nhật trạng thái phiên.
- ScrollTopButton tái sử dụng icon font sẵn có, bỏ import runtime SVG của icon cuộn lên. Giữ nguyên ảnh LCP, font và chất lượng ảnh sản phẩm.
- Frontend **25/25 PASS**, gồm ba test wishlist mới. ESLint, production build và `git diff --check` PASS.
- Browser clone PASS khi thêm/bỏ wishlist, đổi hai tài khoản và đăng xuất. Home quan sát đúng một request danh mục cha, một wishlist list và không có per-card checks. Browser mở sâu Home, Product Detail, Finder, History và Admin Analytics. Tài khoản khách hàng bị chuyển khỏi route Admin và API Admin trả 403. History, Finder và Chatbot deterministic trả 200. Smoke Chatbot thực hiện qua API.
- Đã dừng hai listener và xóa clone `luzzshop_5e_uat_15656_1795977953161`. Database chính chỉ được đọc khi tạo clone. Không đổi schema, Backend, thuật toán, dependencies, commit, push hoặc deploy.

## Phase 6C.3 — Cold-load verification

Baseline `4cf72bc` được build từ Git archive trong thư mục riêng. Hai Vite preview dùng cùng Backend loopback chỉ nhận GET/HEAD/OPTIONS. Chrome 1440×900, không throttling, cùng quyền Admin, context trống riêng cho từng lượt. Xen kẽ thứ tự phiên bản, 5 lượt cho mỗi tổ hợp route/phiên bản và quan sát 1,3 giây mỗi lượt.

| Trang | LCP median trước → sau | LCP min–max trước → sau | JS transfer trước → sau | Request trước → sau |
|---|---:|---:|---:|---:|
| Home | 200 → 176 ms | 168–240 → 168–212 ms | 156.489 → 109.365 byte (−30,1%) | 32 → 28 |
| Admin Analytics | 160 → 428 ms | 136–244 → 420–464 ms | 156.489 → 115.713 byte (−26,1%) | 7 → 17 |

Home có 1 request danh mục cha và 1 wishlist list ở cả 5 lượt. Chấp nhận 28 request vì bốn chunk chia sẻ thực tế được dùng và tổng byte JS giảm. Không tái phát request kiểm tra từng thẻ.

Waterfall Admin cho thấy layout chunk tải xong ở 65–99 ms rồi trang Analytics ở 82–125 ms. API bắt đầu ở 415–455 ms, so với 135–162 ms trước tối ưu. API mất 8–10 ms sau tối ưu và 8–14 ms ở baseline. Khoảng trống 326–346 ms sau khi xong chunk trang và trước khi API bắt đầu nhất quán, phù hợp với việc chờ render/reveal qua các boundary lazy/Suspense. Resource Timing không trực tiếp phân biệt thời gian commit React với các phần việc render khác. Dữ liệu xác nhận độ trễ ở phía frontend, không chứng minh chính xác từng cơ chế nội bộ.

**Checkpoint NO-GO.** Median Admin tăng 268 ms (+167,5%) và hai khoảng đo không giao nhau. Giữ nguyên source 6C.2, tái sử dụng kết quả chức năng 25/25 và lint/smoke. Đã build lại cả hai phiên bản. Chưa có bản sửa Admin được kiểm chứng đủ thấp rủi ro để chốt. Đã dọn ba listener và baseline tạm. Phép đo là lab desktop localhost và không đại diện cho production hoặc mobile.

## Phase 6C.3A — Admin route stabilization

**PASS.** Dấu đo tạm trên bản trước sửa ghi layout module 99 ms, Analytics module 112 ms, DOM Analytics 388 ms, mount effect 425 ms, callback tải API 426 ms, request 429–439 ms. Khoảng chờ chính xảy ra từ khi module đã chạy đến lúc DOM xuất hiện. Mốc mount effect và request sau đó gần nhau. Kết quả xác định độ trễ ở bước reveal của cấu trúc lazy/Suspense lồng nhau, cộng thêm việc tải trang sau layout. Phép đo không phân giải scheduler nội bộ của React.

Khi mở thẳng một route Admin đã khớp với phiên Admin tại thời điểm khởi động, Frontend tải layout và đúng trang đích song song, rồi render bằng component đã resolve. Guard AdminLayout và quyền Backend giữ nguyên. Điều hướng sau khi ứng dụng đã mở vẫn dùng lazy, và Home không tải module Admin. Nếu import chuẩn bị thất bại, bootstrap quay về đường lazy hiện có. Đã gỡ instrumentation khỏi source.

| Trang | Median LCP baseline → 6C.3 → 6C.3A | LCP min–max 6C.3A | JS transfer 6C.3A | Request 6C.3A |
|---|---:|---:|---:|---:|
| Home | 200 → 176 → 172 ms | 164–208 ms | 109.690 byte | 28 |
| Admin Analytics | 160 → 428 → 156 ms | 152–172 ms | 116.034 byte | 17 |

5 lượt cold mỗi route, context riêng, Chrome 1440×900, loopback và quan sát 1,3 giây như 6C.3. API Admin bắt đầu ở 149–165 ms, thời lượng 8–9 ms. Entry lớn nhất 280,26 kB, gzip 88,53 kB. Browser xác nhận Home tải 0 chunk Admin và tài khoản khách mở deep link Admin bị chuyển về login, không gọi Analytics.

Targeted **10/10 PASS** gồm Admin bootstrap, Analytics và Wishlist. ESLint, production build và `git diff --check` PASS. Chỉ đo GET trên Backend localhost có chặn phương thức ghi. Không có sửa đổi database. Giới hạn desktop lab và mức request Admin cao hơn baseline vẫn được giữ trong đánh giá.
