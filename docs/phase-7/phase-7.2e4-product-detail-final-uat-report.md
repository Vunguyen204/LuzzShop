# Phase 7.2E.4 — Product Detail Final UAT

**Phase 7.2E.4: PASS. Phase 7.2E: PASS.** · 03/12/2026.

## Bằng chứng kế thừa

- [7.2E.1](phase-7.2e1-product-detail-layout-image-report.md) đạt bố cục 45/55, gallery, ảnh lỗi và lightbox.
- [7.2E.2](phase-7.2e2-product-information-purchase-actions-report.md) đạt giá, wishlist Guest/Customer, biến thể, tồn kho và luồng mua.
- [7.2E.3](phase-7.2e3-product-content-technical-specifications-report.md) đạt tab bàn phím, mô tả dài, bảng cuộn riêng, chính sách `technical_verified`, trường null và CTA Paddle Finder.

## Responsive

- Chrome đạt ở **390px, 768px, 1440px và 1920px**. Lề trái Header, breadcrumb và Product Detail khớp lần lượt 16px, 30,72px, 70px và 312,4px. Ở 1920px, Homepage và Catalog cũng có lề 312,4px.
- Ảnh vuông, vùng wishlist và badge không chồng nhau. Thumbnail ở dưới ảnh. Lightbox nằm trong viewport ở cả bốn kích thước. Hai nút mua rộng bằng nhau và cao 48px. Tên dài xuống dòng, không cắt giá hay nút mua.
- Tên dùng Arial hỗ trợ tiếng Việt. Bảng thông số, CTA và vùng mô tả vừa khung. Tab nằm dưới Sticky Header khi cuộn tới nội dung. Không phát hiện tràn ngang.

## Integrated UAT

| Sản phẩm | Kết quả |
| --- | --- |
| Sypik Triton 5 Pro Ultimate | Từ Catalog mở đúng chi tiết. Đổi Dreamviolet cập nhật ảnh và tồn kho còn 8. Giỏ local lưu đúng biến thể và số lượng 2. Có giá khuyến mãi, bảng VERIFIED và CTA vợt. |
| Zocker Aspire Speed | Khi chuyển từ vợt, ảnh và tiêu đề thuộc đúng sản phẩm mới, màu Đen cam, size 36, số lượng 1 và tab Mô tả được khởi tạo. Size 39 màu Trắng xám bị khóa vì hết hàng. Bảng chỉ có thông tin chung. Mua ngay mở Checkout với đúng size 36. |
| Kamito Dominus 16 mm | Biến thể đầu hết hàng và cả nút mua lẫn stepper bị khóa. Hồ sơ DRAFT hiển thị thông báo cập nhật. CTA mở đúng `/paddle-finder` và không thêm query. |

- Wishlist Customer fixture cập nhật đồng thời nút chi tiết, badge Header và thẻ Catalog với một lần ghi mô phỏng. Chuyển tab, mở và đóng lightbox đều đạt. Khoảng trọng lượng VERIFIED và quy tắc bỏ trường null được đối chiếu với bằng chứng E.3.
- Back/Forward và reload khôi phục đúng URL, dữ liệu và lựa chọn mặc định của từng sản phẩm. Hai lượt mở chi tiết từ Catalog đo được **một request chi tiết mỗi lượt**. Không ghi nhận lỗi JavaScript hoặc request trùng bất thường trong lượt smoke. Không gửi đơn hàng và không ghi database.

## Kiểm tra kỹ thuật và phần chuyển tiếp

- Không sửa source. Tái sử dụng kết quả targeted tests, ESLint và frontend build của E.3. Phase này chỉ thực hiện UAT tích hợp trên Chrome và `git diff --check`, đạt.
- Tệp mới gồm báo cáo này và hai ảnh đại diện. Các ảnh 390px và 1440px đã có trong báo cáo E.1–E.3.
- Gallery hiện dùng ảnh bìa và ảnh biến thể hiện tại. Giá lấy ở cấp sản phẩm. Quản lý gallery nhiều ảnh, Related Products và Product Reviews chuyển sang Phase 7.3A. Sticky purchase bar, giá theo biến thể và Radar nằm ngoài phạm vi nghiệm thu này.

[Product Detail 1920px](../../outputs/phase-7.2e4/product-detail-1920.webp) · [Thông số và CTA 768px](../../outputs/phase-7.2e4/technical-content-768.webp)

Dừng chờ nghiệm thu trước Phase 7.2F — Cart & Checkout Redesign.
