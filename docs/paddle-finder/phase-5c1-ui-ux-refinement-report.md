# LuzzShop — Phase 5C.1: Paddle Finder UI/UX Refinement

**Ngày hoàn thành:** 26/11/2026
**Phạm vi:** UI/UX Paddle Finder và CTA liên quan trên trang chủ
**Kết luận:** **PASS — sẵn sàng để chủ dự án kiểm tra trực tiếp**

## 1. Kết quả

Đã nâng cấp toàn bộ trải nghiệm Paddle Finder theo hướng Premium Sports E-commerce, giữ nguyên sáu câu hỏi, enum, validation, request payload, Recommendation API, scoring và thứ tự kết quả.

- Hero mới sử dụng ba ảnh vợt thật đang có trong kho ảnh LuzzShop.
- Loại bỏ hình paddle CSS khổng lồ và số 6 ở giữa.
- Nội dung hướng tới khách hàng, không hiển thị phiên bản thuật toán, Backend/API hoặc quy trình nội bộ.
- CTA trang chủ có ảnh vợt và bố cục thể thao, cùng chiều rộng với các section hiện hữu.
- Wizard có stepper hoàn thành/hiện tại/chưa hoàn thành, progress rõ ràng và nút Tiếp tục disabled khi thiếu dữ liệu.
- Review dùng thẻ tóm tắt hai cột và nút sửa từng câu.
- Result card tách thông tin mua hàng nhanh khỏi phân tích chi tiết dạng accordion.
- Empty state, loading, retry và các hành động khảo sát lại được đồng bộ.
- Không tạo Radar giả, không thay đổi dữ liệu recommendation.

## 2. Typography và nguyên nhân lỗi font

### Hệ thống font thực tế

Frontend không có `@font-face`, Google Fonts hoặc font text asset riêng. Font toàn website được khai báo tại `Frontend/src/index.scss`:

```css
body { font-family: Arial, sans-serif; }
button, input, select, textarea { font: inherit; }
```

Chrome computed style xác nhận:

| Thành phần | Font thực tế |
|---|---|
| Body website | `Arial, sans-serif` |
| Hero Finder | `Arial, sans-serif` |
| Heading Finder | `Arial, sans-serif`, weight 700 |
| Button/CTA Finder | `Arial, sans-serif`, weight 700 |
| Form controls | kế thừa `Arial, sans-serif` |
| Home CTA | `Arial, sans-serif`, weight 700 |

Không phát hiện lỗi tải font hoặc lỗi Unicode tiếng Việt. Font Awesome chỉ được dùng cho icon qua class riêng, không áp lên text.

### Nguyên nhân giao diện cũ trông bất thường

1. Finder cũ dùng nhiều `font-weight: 800`, trong khi Arial trên Windows chủ yếu có các mặt chữ 400/700. Trình duyệt phải tổng hợp nét đậm, làm heading và button nặng, thiếu đồng nhất.
2. Heading hero cũ lên tới 76px với letter spacing âm mạnh; tỷ lệ này khác rõ các trang LuzzShop còn lại.
3. CSS Finder chưa khai báo rõ phạm vi kế thừa font cho toàn page/control, khiến việc đọc computed style và override theo component khó kiểm soát.
4. Hình paddle CSS và typography quá lớn làm cảm giác “lỗi font” nổi bật hơn dù Unicode vẫn hợp lệ.

### Cách sửa

- Không thêm font mới.
- Khóa phạm vi `.paddle-finder-page` về `Arial, sans-serif`, các control kế thừa font.
- Dùng weight 400/700, tránh weight 800 cho nội dung Finder mới.
- Thu nhỏ heading và điều chỉnh line-height/letter-spacing theo typography chung.
- Không dùng `!important`.
- Không thay đổi typography global của website.

## 3. Hướng thiết kế cũ và mới

| Khu vực | Trước | Sau |
|---|---|---|
| Hero | Paddle CSS lớn, số 6 chiếm trọng tâm | Ba ảnh sản phẩm thật, đường sân hình học nhẹ, tiêu đề gọn |
| Thông tin giá trị | Nội dung có “Backend” và thứ tự kỹ thuật | Thông số đáng tin cậy, cá nhân hóa, đúng ngân sách |
| Home CTA | Khối chữ xanh đơn giản | Banner thể thao có ảnh vợt, CTA và hai tín hiệu tin cậy |
| Wizard | Rail cơ bản, nhiều khoảng trống | Stepper rõ trạng thái, tỷ lệ 250px/content, question card gọn |
| Options | Radio cards trung tính | Selected/hover/focus rõ ràng, mô tả ngắn, icon theo câu hỏi |
| Review | Danh sách dạng bảng | Sáu thẻ tóm tắt, nút sửa từng lựa chọn |
| Results | Nhiều thông tin kỹ thuật cùng cấp | Giá/score/reason ở cấp 1; coverage/evidence ở accordion cấp 2 |
| Empty | Icon paddle CSS và giải thích dài | Hướng dẫn hành động rõ, icon tìm kiếm gọn |

## 4. File thay đổi

- `Frontend/src/pages/paddleFinderPage/index.jsx`
- `Frontend/src/pages/paddleFinderPage/style.scss`
- `Frontend/src/components/paddleFinderQuestion/index.jsx`
- `Frontend/src/components/paddleFinderQuestion/style.scss`
- `Frontend/src/components/paddleRecommendationCard/index.jsx`
- `Frontend/src/components/paddleRecommendationCard/style.scss`
- `Frontend/src/components/paddleFinderPromo/index.jsx`
- `Frontend/src/components/paddleFinderPromo/style.scss`
- `docs/paddle-finder/phase-5c1-ui-ux-refinement-report.md`
- `docs/paddle-finder/screenshots/phase-5c1-*.png`

Không sửa Backend contract, scoring, database, schema, checkout hoặc dữ liệu Paddle Specs.

## 5. Nội dung khách hàng

Đã loại khỏi lớp hiển thị chính:

- algorithm version;
- Backend/API;
- rule set/ranking policy;
- các limitation dạng “heuristic v1.0”;
- từ khóa band kỹ thuật viết hoa như `LONG`, `STANDARD`, `COMPACT`, `SHORT`, `MEDIUM`.

Các reason/trade-off vẫn lấy nguyên dữ liệu Backend nhưng lớp hiển thị thay tên band thành tiếng Việt dễ hiểu. Swingweight được giữ vì đây là thông số sản phẩm thực sự hữu ích, đi kèm giải thích rằng dữ liệu chưa có.

## 6. Browser UAT và ảnh chụp

Ảnh được chụp trực tiếp từ Chrome trên implementation kết nối API thật:

- [Hero desktop](screenshots/phase-5c1-hero-desktop.png)
- [Hero mobile 390px](screenshots/phase-5c1-hero-mobile.png)
- [CTA trang chủ](screenshots/phase-5c1-home-cta.png)
- [Questionnaire](screenshots/phase-5c1-questionnaire.png)
- [Review](screenshots/phase-5c1-review.png)
- [Results](screenshots/phase-5c1-results.png)
- [Empty state](screenshots/phase-5c1-empty-desktop.png)

Ảnh “Before” của Phase 5C đã được kiểm tra trong phiên UAT trước nhưng không được lưu thành artifact trong repository. Báo cáo không tạo lại hoặc gắn nhãn một ảnh giả là “Before”; bảng so sánh ở mục 3 dựa trên source và giao diện baseline thực tế.

### Kịch bản UAT

| Kịch bản | Kết quả |
|---|---|
| Navigation Header → Finder | PASS |
| CTA trang chủ → Finder | PASS |
| Sáu bước questionnaire | PASS |
| Disabled Next khi chưa chọn | PASS |
| Giữ câu trả lời khi Back/Edit | PASS |
| Review và sửa từng câu | PASS |
| API thật, ngân sách 8.000.000đ | PASS — 5 ứng viên |
| Giữ nguyên thứ tự Backend | PASS |
| Result images | PASS |
| Accordion phân tích | PASS |
| Empty result với ngân sách 1đ | PASS |
| Product detail link | PASS |
| Không có Radar giả | PASS |
| Guest user | PASS |
| Authenticated clone user | Chưa chạy — không có credential clone an toàn |
| Một ứng viên trên clone | Chưa chạy — không thay đổi fixture/dữ liệu trong phase này |

## 7. Responsive và accessibility

Kiểm tra trực tiếp ở 390, 768, 1024, 1440 và 1920px:

- không horizontal overflow;
- không chữ tiếng Việt bị cắt;
- không button chồng lấn trong các viewport kiểm tra trực quan;
- hero chuyển một cột ở tablet/mobile;
- stepper rút gọn thành sáu nút trạng thái trên mobile;
- result card chuyển một cột ở mobile;
- focus-visible giữ nguyên từ global và radio card có focus riêng;
- hỗ trợ `prefers-reduced-motion` qua global stylesheet.

Lighthouse desktop snapshot sau refinement:

- Best Practices: **100**.
- Accessibility ban đầu: 96 do nhãn “Gợi ý” thiếu contrast đúng 0,03 điểm tỷ lệ; đã tăng màu chữ sau audit.
- Các cảnh báo còn lại về `robots.txt`, `llms.txt` và ARD thuộc cấu hình toàn site, ngoài phạm vi Phase 5C.1.

## 8. Regression typography/layout

Đã mở và kiểm tra read-only các route:

- Home;
- Product listing;
- Product detail;
- Login;
- Cart;
- Checkout;
- Admin route (redirect về login khi chưa xác thực).

Tất cả dùng `Arial, sans-serif`, không horizontal overflow ở viewport desktop kiểm tra. Không sửa global font nên không phát sinh typography regression ngoài Finder/CTA.

## 9. Kết quả kiểm thử

| Kiểm tra | Kết quả |
|---|---|
| Frontend ESLint | PASS |
| Frontend tests | **11/11 PASS** |
| Vite production build | PASS |
| Backend full regression | **39/39 PASS** |
| `git diff --check` | PASS |

Build tiếp tục có cảnh báo bundle JS khoảng 524,68 kB lớn hơn ngưỡng 500 kB. Đây là tồn tại tối ưu hiệu năng, không làm build thất bại; nên xử lý bằng route-level code splitting ở phase riêng.

## 10. Hạn chế còn lại

1. Chưa chạy authenticated browser UAT vì không dùng credential production và không có credential clone an toàn.
2. Chưa tạo fixture một ứng viên; không thay đổi dữ liệu hoặc tồn kho chỉ để phục vụ ảnh UAT.
3. Giải thích recommendation vẫn có một số thuật ngữ sản phẩm như swingweight; đây là thông tin kỹ thuật hữu ích và được đặt trong ngữ cảnh dễ hiểu.
4. Header mobile hiện hữu của toàn site dùng navigation cuộn ngang; Finder không làm thay đổi hành vi này.
5. Bundle size cần tối ưu riêng.

## 11. Kết luận

**PASS — Phase 5C.1 hoàn thành.**

UI/UX Paddle Finder đã được nâng cấp đầy đủ, kết nối API thật, dùng font và nhận diện hiện hữu, có ảnh chụp browser UAT, responsive và không thay đổi nghiệp vụ recommendation. Dừng tại đây để chủ dự án kiểm tra trực tiếp trước Phase 5D.

## 12. Background Removal & Visual Polish

Đã bổ sung vòng tinh chỉnh ảnh banner sau Phase 5C.1:

- Giữ nguyên toàn bộ ảnh sản phẩm gốc trong `Backend/uploads/products`.
- Tạo ba WebP có alpha riêng tại `Frontend/public/images/paddle-finder`.
- Mask được xác định từ vùng nền trắng liên thông với biên ảnh, không xóa mọi pixel trắng; vì vậy phần tay cầm trắng của hai vợt JOOLA vẫn được giữ.
- Ảnh được crop theo alpha có padding, thêm partial-alpha ở đường biên và giữ nguyên logo/màu sắc/tỷ lệ.
- Hero dùng ba vợt xếp quạt, vợt trung tâm nổi bật và có `drop-shadow`.
- Home CTA dùng asset Sypik trong suốt, hòa trực tiếp vào nền xanh và hiển thị toàn bộ sản phẩm.
- Các asset đều có cả pixel trong suốt, pixel đục và pixel alpha một phần; kích thước khoảng 562–569 × 1232px, dung lượng 73–101KB.

### Before / After

| Khu vực | Before | After |
|---|---|---|
| Hero desktop | [Ảnh nền trắng](screenshots/phase-5c1-hero-desktop.png) | [Ảnh trong suốt](screenshots/phase-5c1-bg-after-hero-desktop.png) |
| Hero mobile | [Ảnh nền trắng](screenshots/phase-5c1-hero-mobile.png) | [Ảnh trong suốt](screenshots/phase-5c1-bg-after-hero-mobile.png) |
| Home CTA | [Ảnh nền trắng](screenshots/phase-5c1-home-cta.png) | [Ảnh trong suốt](screenshots/phase-5c1-bg-after-home-cta.png) |

Đã kiểm tra Browser UAT tại 390, 768, 1440 và 1920px: không horizontal overflow, ảnh giữ tỷ lệ, không còn khung trắng và tay cầm không bị mất. Frontend ESLint và Vite build đều PASS.

## 13. Đồng bộ Paddle Finder với hệ thống quản lý Menu

### Nguyên nhân

Header vốn đã gọi `GET /api/menus/active` để dựng navigation nhưng Phase 5C chèn thêm “Tư vấn chọn vợt” trực tiếp trong JSX. Vì vậy mục này xuất hiện ngoài website nhưng không có trong bảng `menus` và trang `/admin/menus`. Website không có mobile navigation riêng; cùng một danh sách trong Header được CSS điều chỉnh theo viewport, nên mục hardcode ảnh hưởng cả desktop và mobile.

### Thay đổi

- Gỡ hoàn toàn mục Paddle Finder hardcode khỏi Header; `menus` và Menu API trở thành nguồn navigation duy nhất.
- Giữ nguyên route `/paddle-finder` và Home CTA, nên ẩn/xóa menu không vô hiệu hóa tính năng.
- Thêm active-state dựa trên pathname cho mọi menu động, gồm `aria-current="page"`; menu Finder giữ trạng thái active khi đang ở `/paddle-finder`.
- Trang Admin chuẩn hóa slug, kiểm tra trùng trước khi gửi và hiển thị thông báo lỗi do API trả về.
- Menu API kiểm tra trùng slug không phân biệt hoa/thường và dấu `/` cuối; payload sai trả `400`, trùng trả `409`, không trả chi tiết lỗi SQL.
- Không hardcode menu ID và không thay đổi schema.

Kiểm tra read-only production ngày 26/11/2026 xác nhận sáu menu hiện tại có thứ tự 1–6, chưa có slug `/paddle-finder`; do đó thứ tự 7 hiện không xung đột. Không có bản ghi production nào được tạo hoặc sửa.

### Kiểm thử clone

Test integration tạo database độc lập `luzzshop_menu_it_<pid>_<timestamp>`, sao chép read-only các bảng `roles`, `users`, `menus`, thực hiện test rồi chỉ xóa đúng clone do test tạo.

| Tình huống | Kết quả |
|---|---|
| Không đăng nhập / không phải Admin tạo menu | PASS — 401/403 |
| Tạo `Tư vấn chọn vợt`, `/paddle-finder`, thứ tự 7 | PASS — 201 |
| Thêm lại slug khác hoa/thường hoặc có `/` cuối | PASS — 409, không tạo trùng |
| Đổi tên và thứ tự | PASS |
| Ẩn khỏi `/api/menus/active` | PASS |
| Hiển thị lại đúng một lần | PASS |
| Xóa menu | PASS |
| Sáu menu baseline sau chu trình CRUD | PASS — khớp hoàn toàn |
| Payload không hợp lệ và không lộ lỗi SQL | PASS |

### Regression

| Kiểm tra | Kết quả |
|---|---|
| Menu integration trên clone | **3/3 PASS** |
| Backend full regression | **42/42 PASS** |
| Frontend tests | **11/11 PASS** |
| Frontend ESLint | PASS |
| Vite production build | PASS |
| `git diff --check` | PASS (chỉ còn cảnh báo line-ending ở file cũ) |

Vite vẫn cảnh báo bundle khoảng 524,83 kB vượt ngưỡng khuyến nghị 500 kB; đây là cảnh báo đã biết, không liên quan Menu và không làm build thất bại.

### File liên quan

- `Frontend/src/components/header/index.jsx`
- `Frontend/src/components/header/style.scss`
- `Frontend/src/pages/adminMenuPage/index.jsx`
- `Backend/routes/menuRoutes.js`
- `Backend/test/menu.integration.test.js`
- `docs/paddle-finder/phase-5c1-ui-ux-refinement-report.md`

**PASS — Navigation Paddle Finder đã được đồng bộ với hệ thống Menu hiện hữu.** Việc tạo bản ghi production được giữ lại để chủ dự án thực hiện qua giao diện Admin theo yêu cầu.
