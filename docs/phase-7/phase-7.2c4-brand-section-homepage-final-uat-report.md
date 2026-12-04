# Phase 7.2C.4 — Brand Logo Strip và Homepage Final UAT

**PASS** · 03/12/2026.

## Brand Logo Strip

- Homepage gọi một lần `GET /api/brands` và hiển thị 7 thương hiệu theo tên. Theo yêu cầu hiển thị đủ 7 hãng, Kaiwin và Wika vẫn xuất hiện dù hiện có 0 sản phẩm hoạt động. Facolos chưa có trong danh sách API.
- Cả 7 logo khớp với nguồn ảnh chủ dự án cung cấp và được sao chép nguyên bản vào `Frontend/src/assets/images/brands/`. Tệp được đặt theo slug chuẩn hóa chữ thường. Wika dùng `wikia.jpg` vì slug hiện tại là `Wikia`. Logo thiếu hoặc lỗi sẽ hiển thị tên hãng một lần ở giữa thẻ. Hiện không có hãng nào trong dải phải dùng tên thay logo.
- Thẻ cao 86px, cách nhau 16px, bo góc 8px. Logo căn giữa, giới hạn 100 × 44px và dùng `object-fit: contain`. Chrome hiển thị đủ 7 thẻ đều nhau trên một hàng ở 1440px và 1920px. Ở 390px và 768px, dải cuộn ngang trong section và trang không tràn.
- Link dùng `/products?brand=<slug>`. Đã kiểm tra Asics còn được chọn sau reload và Back/Forward. Trên mobile, Tab đưa Wika vào vùng nhìn thấy và Enter mở `/products?brand=Wikia` với bộ lọc Wika và kết quả rỗng đúng dữ liệu. Fixture trình duyệt xác minh loading, lỗi, retry, danh sách rỗng, thiếu ảnh và ảnh tải lỗi.

## Homepage Final UAT

- Thứ tự Header → Hero → Khám phá danh mục → Paddle Finder → Sản phẩm bán chạy → Ưu đãi nổi bật → Thương hiệu nổi bật → Footer đúng ở 390px, 768px, 1440px và 1920px. Container và lề hai bên đồng nhất. Kiểm tra trực tiếp màu thương hiệu, dấu tiếng Việt, ảnh đã tải và không thấy tràn ngang hoặc dịch chuyển bố cục rõ rệt.
- Tái sử dụng bằng chứng CTA Hero, Paddle Finder và Product Card từ Phase 7.2C.1–7.2C.3. Smoke bổ sung xác nhận đích CTA Paddle Finder, fallback danh mục Giày, 8 thẻ có mức giảm từ giá Catalog, Sticky Mega Menu mở và đóng trong viewport, và liên kết Liên hệ của Footer.
- Homepage khách tăng từ **8 lên 9 request API** bởi một request danh sách thương hiệu. Không tải toàn bộ catalog hoặc gửi request API riêng cho từng hãng. Logo được phục vụ như tài nguyên tĩnh.
- ESLint các tệp liên quan, frontend build và `git diff --check` đạt. Không có thay đổi Backend hoặc database trong kết quả cuối.

## Tệp và ảnh nghiệm thu

- `Frontend/src/components/brandSection/{index.jsx,style.scss}` và `Frontend/src/pages/homePage/index.jsx`
- `Frontend/src/assets/images/brands/{asics.png,joola.jpg,kaiwin.jpg,kamito.png,sypik.jpg,wikia.jpg,zocker.png}`
- Báo cáo này và ba ảnh trong `outputs/phase-7.2c4/`.

[Homepage 390px](../../outputs/phase-7.2c4/homepage-mobile-390.webp) · [Homepage 1440px](../../outputs/phase-7.2c4/homepage-desktop-1440.webp) · [Brand Logo Strip](../../outputs/phase-7.2c4/brand-section-desktop.webp)

Đề xuất đóng Phase 7.2C sau khi chủ dự án nghiệm thu. Ảnh vận động viên Hero Slide 1 vẫn là tài nguyên tạm, chờ ảnh thay thế được duyệt. Dừng trước Phase 7.2D.
