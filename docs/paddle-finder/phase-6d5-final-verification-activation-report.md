# Phase 6D.5 — Kích hoạt danh mục và xác minh cuối

Ngày 01/12/2026. **CONDITIONAL PASS cho Phase 6D.** Kích hoạt và postflight dữ liệu **PASS**. Chrome xác nhận các luồng demo chính ở 1440px và 390px. Storefront hiện chưa phân trang danh sách sản phẩm, và Chatbot tìm theo cụm nhiều từ có thể trả sản phẩm ngoài mẫu được hỏi.

## Preflight và backup

- HEAD `eca539576a38b00bb20a8b9afc458e8b8adea691`, MariaDB 11.5.2, `luzzshop` local. Baseline 22 bảng, 4 trigger, 134 sản phẩm, 342 biến thể, một job COMMITTED. Batch `dc0af034-24df-4280-9794-193544412aed` xác định đúng 112 ID duy nhất, đều chưa kích hoạt. 22 sản phẩm cũ đều đang bán.
- Đối chiếu workbook đã nghiệm thu, checksum ảnh trong manifest, mapping ledger, SKU, danh mục và thương hiệu hoạt động. Giá bán dương và giá gốc nếu có cao hơn giá bán. Cả 258 biến thể khớp màu, kích thước và tồn kho demo. Có 21 biến thể tồn kho 0. Cả 112 ảnh chính khớp mapping, có tệp WebP decode được. Chụp checksum kho runtime trước khi ghi.
- Backup `luzzshop_2026-12-01_02-04-35.sql`, **188.165 byte**, SHA-256 `50D086025B3AA783C73C7E7EE415EDF0184D13F318852A99EC8F661A88C044A9`. Restore-verify **PASS** trên clone `luzzshop_4d6b_restore_27316_1796065507666`. DDL, số dòng, checksum, constraints, FK, index và 4 trigger khớp baseline. Backup gốc được giữ nguyên.

## Kích hoạt và hậu kiểm trên luzzshop

Tạm dừng Backend/Vite thông thường và kiểm tra các phiên MariaDB. Bật `read_only` tạm thời để chặn tài khoản thường, chỉ cho phép luồng Admin API loopback có thẩm quyền ghi trong lượt thực hiện. Gọi `PATCH /api/products/:id/status` tuần tự cho đúng ID từ ledger, xác minh lại trạng thái sau mỗi 200. **112/112 thành công, 0 thất bại**. Khôi phục `read_only` và đóng Backend kích hoạt tạm sau khi chạy.

| Chỉ số | Trước | Sau |
| --- | ---: | ---: |
| Sản phẩm hoạt động | 22 | 134 |
| Sản phẩm chưa kích hoạt | 112 | 0 |
| Biến thể | 342 | 342 |
| Technical verified | 25 | 25 |
| Recommendation eligible | 25 | 25 |
| Finder-ready | 5 | 25 |
| Radar-ready | 0 | 0 |
| Import job | 1 | 1 |

- Danh mục sau kích hoạt gồm **64 vợt, 25 giày, 25 trang phục** (15 áo, 10 quần) và **20 phụ kiện**. 0 nhóm SKU hoặc slug trùng. Public API liệt kê đủ 134 sản phẩm.
- Dữ liệu của 22 sản phẩm cũ và toàn bộ 342 biến thể khớp từng trường. Với 112 sản phẩm trong batch, chỉ `status` đổi. Schema và checksum của 21 bảng ngoài `products` giữ nguyên, gồm thông số, nguồn, ledger, giá/tồn kho biến thể, Analytics, lịch sử và commerce. Sau smoke, `luzzshop` vẫn có 10 đơn hàng và một import job.
- **112/112 ảnh chính trả HTTP 200, decode thành công và khớp checksum trước kích hoạt.** Cả 28 tệp cũ giữ nguyên. Kích hoạt không tạo thêm file ảnh. Quyền phân phối ảnh công khai chưa được xác nhận; catalog dùng local cho đồ án và giá/tồn kho là dữ liệu demo.

## Targeted Storefront Smoke

Chrome headless với profile riêng ở desktop 1440px và mobile 390px. Backend và Vite loopback trỏ tới clone đã restore với đúng 112 trạng thái được kích hoạt để tái tạo catalog. Analytics phát sinh từ smoke chỉ ở clone. Giỏ hàng khách lưu trong profile Chrome tạm. Đường dẫn checkout, đơn hàng và thanh toán bị chặn trong harness. Provider `none`, Ollama và mock tắt.

| Ca kiểm tra | 1440px | 390px | Bằng chứng |
| --- | --- | --- | --- |
| Home | PASS | PASS | 8 thẻ sản phẩm nổi bật và CTA Finder hiển thị. |
| Danh sách, danh mục, tìm kiếm, lọc giá | PASS | PASS | 134 thẻ ở danh sách, 64 ở danh mục vợt, lọc 1–2 triệu còn 6, tìm Scorpeus trả 7. |
| Phân trang danh sách | Chưa có | Chưa có | Storefront render toàn bộ kết quả; giao diện và API danh sách hiện không có cơ chế phân trang. |
| Chi tiết, ảnh, biến thể và giỏ khách | PASS | PASS | Dominus 16 ID 36 hiển thị WebP; thêm được biến thể 111 và biến thể 112 hết hàng bị chặn. |
| Finder có kết quả | PASS | PASS | 25 ứng viên trước ngân sách, Top 3 mẫu kiểm soát/người mới là 52, 62, 76, không dùng Radar. |
| Finder thiếu ưu tiên và không có ứng viên | PASS | PASS | Thiếu ưu tiên trả `INSUFFICIENT_PREFERENCES` và nút Bổ sung ưu tiên; ngân sách 1 đồng trả `NO_CANDIDATE`. |
| Chatbot deterministic với một từ khóa và tư vấn | PASS | PASS | Tìm Scorpeus trả các vợt khớp từ khóa, có ID 52. Hội thoại đủ sáu tiêu chí cho Top 3 là 52, 62, 76. |
| Chatbot tìm cụm nhiều từ | FAIL | FAIL | “Tìm vợt Scorpeus Pro IV” trả 5 mẫu áo có chữ Pro, thiếu vợt đúng model. |

**Nguyên nhân giới hạn tìm kiếm Chatbot:** `chatbotCatalogService.search` dùng điều kiện khớp bất kỳ token nào và lấy 5 bản ghi đầu theo thứ tự tên catalog. Token chung “pro” đủ để các mẫu áo đứng trước vợt đúng tên. Giới hạn này thuộc tìm kiếm catalog của Chatbot, Recommendation Engine vẫn trả đúng tập và thứ hạng đã xác minh. Có thể xử lý riêng bằng ưu tiên cụm chính xác hoặc xếp hạng theo số token khớp, rồi mới lấy Top 5.

Lượt smoke đầu cần sửa cách nạp entry point ESM của Vite và xử lý sự kiện CDP bị hủy khi chuyển trang trong harness tạm. Các kết quả trên dùng lượt chạy lại có mục tiêu, không sửa source. Không chạy lại 37 ca A/B, full suite hay UAT. Clone, tài khoản restore, Chrome profile và tiến trình loopback đã dọn. Backend và Vite thông thường vẫn dừng cuối lượt. Chờ nghiệm thu danh mục local.
