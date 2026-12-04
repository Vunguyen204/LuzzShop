# Phase 7.2C.1 — Hero Banner & Category Redesign

**CONDITIONAL PASS** · 02/12/2026. Slider và danh mục đạt kiểm tra triển khai. Ảnh vận động viên hiện có là phương án tạm để chủ dự án duyệt bố cục.

## Triển khai

- Hero full-width phối Forest Dark và Primary, căn theo container Header. Ba slide Sport Performance, Premium Equipment và Special Offers dùng nội dung đã duyệt. Cấu hình tập trung trong `slides.js` để có thể tích hợp Banner Management sau này.
- Slider tự chuyển mỗi 6 giây, có nút trước/sau, chỉ báo, pause, điều khiển bàn phím và gesture ngang. Autoplay tạm ngưng khi hover hoặc focus, và tắt theo `prefers-reduced-motion`. Các slide chia sẻ cùng ô lưới để giữ chiều cao.
- Bốn thẻ danh mục dùng dữ liệu cha/con hiện có. Mỗi nhóm lấy tối đa ba sản phẩm từ Catalog API để tìm ảnh đại diện, sau đó dùng cơ chế fallback ảnh hiện tại. Link cha có danh mục con dùng bộ lọc đa chọn. Grid hai cột ở 390px và bốn cột ở 768px, 1440px.

## Typography tiếng Việt

Chrome ban đầu tính `Arial, sans-serif`, weight 800, line-height 1,04 và tracking −0,035em. Tiêu đề đã ở dạng NFC. Kiểm tra file Arial Bold cục bộ `ARIALBD.TTF` xác nhận đủ glyph cho toàn bộ ký tự xuất hiện trong ba tiêu đề. Trang chỉ đăng ký `@font-face`/unicode-range cho Font Awesome đang dùng để vẽ icon. Hero dùng font hệ thống và không cần tải font asset mới.

Giữ Arial, đặt weight **700**, line-height **1,2**, letter-spacing **−0,02em** cho cả ba tiêu đề. Ở 390px, 768px và 1440px, mỗi tiêu đề hiển thị đúng hai dòng. Độ cao glyph tối đa lần lượt 34px, 34px và 61px, nằm trong line box 34,8px, 35,02px và 64,8px. Không ghi nhận cắt dấu hoặc tràn ngang trong smoke Chrome.

## Asset

- Sport Performance tái sử dụng `/images/banner2.jpg` với overlay Forest. Bản gốc có chữ và đường trắng nhúng sẵn. Cần chủ dự án duyệt hoặc cung cấp ảnh vận động viên không có chữ và viền cho bản chính thức.
- Premium Equipment tái sử dụng `/images/paddle-finder/joola-agassi-blue.webp`. Special Offers dùng minh họa sân CSS và dẫn đến Sale Off hiện tại. Bốn thẻ danh mục lấy ảnh WebP của sản phẩm thực tế từ Catalog.

## Kiểm thử và ảnh

- Chrome 390px, 768px và 1440px xác nhận chiều cao Hero **470px** cho cả ba slide sau chỉnh typography. Chrome cũng xác nhận autoplay, pause thủ công, dừng khi focus, phím mũi tên, chế độ giảm chuyển động, CTA Sale Off, link danh mục Trang phục và fallback từ ảnh lỗi về placeholder.
- Theo dõi request trên Homepage cho thấy bốn truy vấn catalog với `limit=3`. Targeted slider tests **3/3 PASS**, ESLint đạt. Frontend build một lượt đạt trước bổ sung typography. Vite preview đã biên dịch SCSS cuối trong smoke. `git diff --check` đạt.

| Viewport | Hero | Featured Categories |
|---|---|---|
| 390px | [Hero](../../outputs/phase-7.2c1/hero-390.webp) | [Danh mục](../../outputs/phase-7.2c1/categories-390.webp) |
| 1440px | [Hero](../../outputs/phase-7.2c1/hero-1440.webp) | [Danh mục](../../outputs/phase-7.2c1/categories-1440.webp) |

## Tệp thay đổi

- `Frontend/src/components/banner/{index.jsx,slides.js,style.scss}`
- `Frontend/src/components/categorySection/{index.jsx,style.scss}`
- `Frontend/test/heroSlider.test.js`, bốn ảnh nghiệm thu và báo cáo này.

## Xác minh bổ sung trong Phase 7.2C.2

- Targeted Hero tests **3/3 PASS** sau khi cập nhật kỳ vọng CTA theo thứ tự đã duyệt. Các assertion autoplay, điều hướng vòng và swipe được giữ lại.
- Smoke Chrome tại 390px, 768px và 1440px xác nhận số CTA lần lượt **1 / 2 / 1**. Slide 2 có “Tư vấn chọn vợt” làm nút chính nền trắng, dẫn đến `/paddle-finder`. “Khám phá vợt” giữ kiểu nút phụ và dẫn đến danh mục vợt thực tế. Hai nút vừa viewport mobile.
- Cả ba tiêu đề vẫn dùng Arial 700, line-height 1,2 và letter-spacing −0,02em. Chiều cao Hero 470px giữ nguyên khi chuyển slide ở ba viewport kiểm tra. Frontend build cuối trong Phase 7.2C.2 **PASS** với typography và CTA hiện hành.
- Ảnh Hero tạm giữ nguyên. Các ảnh ở bảng trên ghi lại giao diện trước lần đổi CTA. Phase 7.2C.1 vẫn **CONDITIONAL PASS** do ảnh chờ duyệt hoặc thay thế.
