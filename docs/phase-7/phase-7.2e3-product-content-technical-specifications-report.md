# Phase 7.2E.3 — Product Content & Technical Specifications

**PASS** · 03/12/2026.

## Giao diện và dữ liệu

- Hai tab có underline Forest Green và hỗ trợ chuột, phím mũi tên, Home và End. Mô tả giữ văn bản có sẵn, hiển thị trạng thái rỗng khi thiếu. Nội dung HTML được phân tích trong template trơ và chỉ dựng lại thẻ cấu trúc cho phép bằng React. Bảng dài cuộn trong khung riêng. Ảnh mô tả chỉ nhận đường dẫn ảnh sản phẩm nội bộ và giữ đúng tỷ lệ.
- Tab thông số tách thông tin chung, gồm màu và kích thước đang chọn, khỏi thông số chuyên môn. Số đo dùng đơn vị g hoặc mm theo trường dữ liệu. Trọng lượng trung bình, khoảng trọng lượng và một cận trọng lượng được trình bày riêng.
- Banner chỉ xuất hiện cho danh mục vợt Pickleball, dùng lại SVG trên Homepage và mở `/paddle-finder` với URL sạch.

## API và chính sách công khai

- `GET /api/products/slug/:slug` bổ sung `technical_specs`, là tập giá trị công khai hoặc `null`. Phép đọc chỉ áp dụng cho vợt đang hoạt động, dùng tối đa một truy vấn tham số hóa phụ để đọc hồ sơ và bằng chứng liên quan. API theo ID giữ cấu trúc cũ.
- Projection dùng allowlist cố định. Hồ sơ phải ở trạng thái `VERIFIED` và đạt `technical_verified` qua chính sách bằng chứng hiện hành. Các trường null, thông tin nguồn nội bộ, metadata xét duyệt và Radar không được đưa vào response. Hai trường quán tính chưa có đơn vị công khai cũng được loại khỏi allowlist.

## Kiểm thử

- Chrome smoke tại **390px, 768px, 1440px**. Sypik Triton 5 Pro hiển thị khoảng **223,96–235,3 g** và bỏ trọng lượng trung bình null. Joola Perseus Pro IV hiển thị trung bình **229,63 g**. Kamito Dominus DRAFT và Sypik Golden Horse chưa có hồ sơ hiển thị thông báo cập nhật. Giày Zocker chỉ có bảng thông tin chung và không có CTA vợt.
- Kiểm tra tab bằng chuột và bàn phím, đổi biến thể cập nhật bảng chung, CTA mở đúng URL và thử lại thêm giỏ local cùng lightbox. Fixture trình duyệt xác nhận mô tả dài, bảng 10 hàng cuộn riêng, ảnh lớn vừa khung, thuộc tính ngoài allowlist bị loại và mô tả thiếu có thông báo. Không ghi nhận tràn ngang.
- Targeted backend **3/3**, frontend **2/2** đạt. Kiểm tra HTTP với 5 sản phẩm xác nhận response theo slug sau khi bỏ trường mới khớp response theo ID. Slug không tồn tại vẫn trả 404. Dữ liệu local không có mẫu sản phẩm disabled để smoke trực tiếp. Điều kiện `p.status = 1` được kiểm tra trong targeted test. Kiểm tra cú pháp Backend, ESLint, frontend build và `git diff --check` đạt.

## Tệp và ảnh nghiệm thu

- `Backend/routes/productRoutes.js`, `Backend/services/publicPaddleSpecs.js`, `Backend/test/publicPaddleSpecs.test.js`.
- `Frontend/src/pages/productDetailPage/{index.jsx,style.scss,ProductContent.jsx,ProductDescription.jsx,technicalRows.js}`, `Frontend/test/technicalRows.test.js`.

[Thông số desktop](../../outputs/phase-7.2e3/technical-specifications-desktop.webp) · [Thông số mobile](../../outputs/phase-7.2e3/technical-specifications-mobile.webp) · [Mô tả](../../outputs/phase-7.2e3/product-description-desktop.webp) · [Paddle Finder CTA](../../outputs/phase-7.2e3/paddle-finder-cta.webp)

Dừng chờ nghiệm thu trước Phase 7.2E.4.
