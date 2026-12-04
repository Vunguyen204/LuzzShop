# Phase 7.2E.2 — Product Information & Purchase Actions

**PASS** · 03/12/2026.

## Thay đổi

- Thương hiệu nằm trên tên sản phẩm. SKU, tồn kho, giá và mô tả có thứ tự rõ ràng. Product Detail và Product Card dùng chung quy tắc giá. Giá khuyến mãi hiển thị màu đỏ cùng giá gốc, phần trăm giảm và số tiền tiết kiệm.
- Wishlist dùng chung nút, store và API hiện có. Nút nằm góc trên phải ảnh và giữ trạng thái đang xử lý khi đổi biến thể.
- Nhãn hiển thị màu và size đang chọn. Phân biệt lựa chọn hiện tại và tổ hợp hết hàng. Đổi biến thể đặt lại số lượng về 1. Stepper nhận số nguyên và giới hạn theo tồn kho. Hai nút mua cao bằng nhau và khóa trong lúc chuyển checkout. Giỏ hàng vẫn lưu đúng biến thể, ảnh, giá và số lượng.
- Khung yên tâm mua hàng dùng bố cục 2×2 với bốn nội dung chính sách đã có và icon outline dùng chung. Gallery và lightbox Phase 7.2E.1 được giữ lại.

## Kiểm thử

- Chrome **390px, 768px, 1440px** đạt. Tên dài xuống dòng, gallery vuông và không tràn ngang. Hai nút mua cao 48px và chia đều chiều rộng.
- Sypik Triton 5 Pro hiển thị **giảm 17%, tiết kiệm 718.000đ**. Zocker Aspire Speed hiển thị giá thường và không có giá gốc hay badge. Đổi sang Trắng xám khóa size 39 hết hàng. Chọn size 37 cập nhật còn 17 sản phẩm. ASICS GAME FF nam khóa stepper và cả hai nút mua ở biến thể hết hàng.
- Sypik đổi sang Dreamviolet cập nhật ảnh, tồn kho và đặt lại số lượng. Nhập vượt tồn kho được giới hạn, số lẻ bị từ chối. Thêm giỏ lưu đúng biến thể và số lượng. Click lặp khi Mua ngay đang xử lý chỉ thêm một lần và mở `/checkout`.
- Guest nhận thông báo đăng nhập khi bấm yêu thích. Fixture Customer xác nhận thêm/xóa, cập nhật đếm ở Header và đồng bộ trạng thái qua Homepage và Catalog. Đổi biến thể giữa lúc lưu không phát sinh thao tác wishlist thứ hai. Kiểm tra mở và đóng lightbox đạt.
- Targeted tests **7/7**, ESLint, frontend build và `git diff --check` đạt. Browser dùng giỏ local và fixture wishlist. Không tạo đơn hoặc ghi dữ liệu sản phẩm.

## Tệp và ảnh nghiệm thu

- `Frontend/src/pages/productDetailPage/{index.jsx,style.scss}`
- `Frontend/src/components/productCard/{index.jsx,style.scss}`, `Frontend/src/components/wishlistButton/{index.jsx,style.scss}`
- `Frontend/src/config/productPricing.js`, `Frontend/test/productPricing.test.js`, báo cáo này và ba ảnh trong `outputs/phase-7.2e2/`.

[Desktop giá khuyến mãi](../../outputs/phase-7.2e2/purchase-desktop.webp) · [Mobile màu và size](../../outputs/phase-7.2e2/purchase-mobile.webp) · [Biến thể hết hàng](../../outputs/phase-7.2e2/purchase-out-of-stock.webp)

API cung cấp giá ở cấp sản phẩm và ảnh, tồn kho ở cấp biến thể. Giao diện dùng dữ liệu theo các cấp hiện có. Dừng chờ nghiệm thu trước Phase 7.2E.3.
