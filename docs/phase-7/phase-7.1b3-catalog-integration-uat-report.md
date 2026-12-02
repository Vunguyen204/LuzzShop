# Phase 7.1B.3 — Catalog Integration UAT

**PASS** · 02/12/2026. Đề xuất đóng Phase 7.1B sau khi chủ dự án nghiệm thu.

## Bằng chứng tái sử dụng

- Phase 7.1B.1 đối chiếu thứ tự ID với SQL trên tập dữ liệu cố định, xác nhận 134 ID duy nhất qua 12 trang, trang cuối có 2 sản phẩm. Báo cáo cũng xác nhận các quy tắc giá, sắp xếp, sản phẩm ngừng bán và response legacy. [Báo cáo API](phase-7.1b1-catalog-api-report.md)
- Phase 7.1B.2 đã xác nhận bộ lọc đa chọn, URL state, trạng thái rỗng/lỗi, hủy request cũ và smoke của bốn route danh sách. UAT này dùng lại các kết quả đó và tập trung vào luồng đăng nhập, điều hướng liên trang và consumer legacy. [Báo cáo Frontend](phase-7.1b2-catalog-frontend-integration-report.md)
- Đối chiếu bằng truy vấn chỉ đọc xác nhận 134 sản phẩm đang bán, 342 biến thể và 25 ứng viên Finder-ready trước lọc ngân sách.

## Browser UAT bổ sung

Chrome chạy ở **390 × 844px** và **1440 × 900px** với tài khoản khách hàng riêng đăng nhập qua form thật. Backend trỏ vào clone, dùng catalog, menu và thông số Finder sao chép từ local. Clone dùng tài khoản tổng hợp và wishlist rỗng lúc đầu.

| Luồng | Kết quả ở cả hai viewport |
|---|---|
| Home → danh mục → chi tiết → Back | PASS. Home hiện 8 sản phẩm nổi bật. Link Vợt Pickleball mở danh mục tương ứng. Thẻ mở đúng slug chi tiết và Back đưa về trang danh mục. |
| Wishlist đăng nhập trên danh sách phân trang | PASS. Thêm sản phẩm ở trang 2, chuyển sang trang 1 rồi quay lại vẫn thấy trạng thái đã yêu thích. Chọn hãng đưa về trang 1. Reload giữ bộ lọc. Bỏ lọc và trở lại trang 2 vẫn thấy trạng thái đã lưu. Xóa từ thẻ cập nhật trạng thái và GET wishlist cuối cùng trả danh sách rỗng. |
| ProductCard | PASS. Thẻ JOOLA Perseus CFS khớp tên, link slug, giá bán 3.724.000đ, giá cũ 3.920.000đ và đường dẫn ảnh với API chi tiết. Ảnh tải thành công và nút wishlist đổi `aria-pressed` khi thêm/xóa. |
| Header search trong catalog | PASS. Gửi “Scorpeus” từ trang 2 của danh mục đưa về `/products?search=Scorpeus`, trang 1, 7 kết quả và một request catalog. |
| Phạm vi danh mục và SaleOff | PASS. Các request danh mục luôn có `category=vot-pickleball` khi phân trang và đổi hãng. Hai request của SaleOff khi mở trang và sắp xếp giá đều gửi `sale_only=true`. Các thẻ sau khi sắp xếp đều có giá giảm. |

## Tương thích legacy

| Consumer | Kiểm tra bổ sung |
|---|---|
| Home | `GET /api/products/featured` trả mảng 8 sản phẩm, khớp số thẻ hiển thị. |
| Admin | Tài khoản Admin trên clone gọi `GET /api/products/admin` nhận mảng 134 sản phẩm và `GET /api/products/admin/74` nhận đúng sản phẩm cùng biến thể. |
| Chatbot | “Tim Scorpeus” trong chế độ deterministic trả 5 thẻ có tên khớp từ khóa. Lỗi tìm cụm nhiều từ đã biết vẫn thuộc Phase 7.1C. |
| Paddle Finder | HTTP trên clone trả 25 Finder-ready trước ngân sách. Với cùng input ca kiểm tra, kết quả khớp lời gọi service chỉ đọc trên local về tóm tắt ứng viên, phiên bản thuật toán, fingerprint, ID, thứ hạng và điểm. |

## Request behavior và kết luận

Resource Timing của Chrome ghi nhận một request `/api/products/catalog` cho từng lần đổi trang, đổi hãng, gửi search hoặc đổi thứ tự đã kiểm tra. Điều hướng Back và reload tải lại theo URL. Trang đầy hiện 12 thẻ theo mặc định của API. Không ghi nhận request tải toàn bộ `/api/products` hoặc request catalog lặp bất thường. Mỗi thao tác wishlist phát một request ghi và một lượt đọc lại, không có lượt tải wishlist riêng theo từng thẻ.

Chỉ thêm báo cáo này. Không phát hiện lỗi tích hợp mới cần sửa source, nên dùng lại targeted tests và build của Phase 7.1B.2. `git diff --check` đạt. Hai tiến trình loopback và tab UAT đã đóng, clone đã xóa và kiểm tra không còn trong MariaDB. Các thao tác ghi wishlist chỉ thực hiện trên clone.

**PASS.** Đề xuất đóng Phase 7.1B. Dừng chờ nghiệm thu trước Phase 7.1C.
