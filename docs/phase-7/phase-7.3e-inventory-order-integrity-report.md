# Phase 7.3E — Tồn kho và toàn vẹn đơn hàng

## Đợt A — Đánh giá, triển khai và kiểm thử cách ly

- **A1 — VERIFY ONLY, PASS trong kiểm thử.** Checkout giữ kiểm tra trạng thái sản phẩm và biến thể, tồn khả dụng và cặp sản phẩm–biến thể dưới khóa dòng. Kiểm thử hồi quy xác nhận từ chối biến thể ngừng bán, kể cả đơn nhiều dòng.
- **A10 — bảo vệ đơn mới và hoàn tồn an toàn.** Database chính có 11 dòng thiếu `variant_id`, gồm 5 dòng của 4 đơn Pending, 2 dòng Completed và 4 dòng Cancelled. Không có mã biến thể mồ côi hoặc sai sản phẩm trong các dòng có mã. Đơn mới lưu biến thể do Backend xác minh, FK ghép bảo vệ cặp biến thể–sản phẩm. Các dòng NULL cũ được giữ nguyên. Hủy đơn thiếu liên kết hoặc chi tiết không hợp lệ trả 409 kèm hướng dẫn đối soát, giữ nguyên trạng thái, tồn kho và lịch sử. Bốn đơn Pending cần chứng từ đối soát và quyết định riêng nếu muốn xử lý.
- **Migration 016** tạo `inventory_movements`, CHECK tồn không âm và FK ghép `order_details(variant_id, product_id)`. Stock thành NOT NULL. FK giữ tham chiếu đơn và biến thể, còn actor có thể về NULL nếu tài khoản được phép xóa. Không phát sinh movement cho stock có trước kích hoạt. Baseline dự kiến chụp ở đợt B. Lần đọc trong đợt A có 342 biến thể, 4.381 đơn vị, không có tồn NULL hoặc âm.
- **Đường ghi tồn đã rà:** Checkout trừ, Hủy đơn hoàn, Admin điều chỉnh chênh lệch, Product Admin tạo biến thể có tồn ban đầu, Bulk Import nhập biến thể có tồn ban đầu. Năm luồng ghi movement cùng transaction. Sửa metadata biến thể từ chối payload có stock và giao diện chỉ sang mục Tồn kho. Xóa biến thể còn tồn bị từ chối. FK từ đơn và movement giữ lịch sử kể cả khi tồn bằng 0. Script thao tác SQL trực tiếp ngoài luồng ứng dụng không được tự bổ sung movement.
- **Khóa và retry:** Checkout giữ thứ tự account rồi variant ID tăng dần. Hủy khóa đơn, kiểm tra chi tiết rồi khóa variant ID tăng dần. Điều chỉnh Admin xác minh quyền hiện hành dưới khóa tài khoản rồi khóa biến thể. Khóa yêu cầu duy nhất giúp retry trả kết quả cũ. Khóa đơn và khóa checkout token hiện có ngăn hoàn/trừ lần hai. Lỗi ghi movement làm rollback toàn bộ thao tác.
- **Admin:** mục Tồn kho có tìm tên/SKU/màu/kích thước, bộ lọc, phân trang, tồn thấp từ 1–5, hết hàng tại 0, điều chỉnh có lý do và lịch sử. Tệp chính gồm migration 016, `Backend/services/inventory.js`, `Backend/routes/inventoryRoutes.js`, route đơn/biến thể, dịch vụ Bulk Import và `Frontend/src/pages/adminInventoryPage/`.

## Bằng chứng

| Hạng mục | Kết quả |
| --- | --- |
| MariaDB cách ly, Backend | **25/25 PASS**. Hồi quy A1, Shipping/Voucher, replay, hủy lặp, checkout tranh tồn cuối và quyền truy cập. Xác minh cặp variant của đơn mới, movement trừ/hoàn, hủy đơn thiếu biến thể, tranh tồn với Admin, nhiều điều chỉnh đồng thời, không tồn âm, Product Admin và rollback khi chèn movement lỗi. |
| Bulk Import qua API trên bản phục hồi | Nhập workbook tạo biến thể tồn 4 và đúng một movement loại import 0 → 4. Gửi lại xác nhận giữ một movement. |
| Migration 016 | **UP/DOWN/UP PASS** trên fixture và bản phục hồi schema 015. Không tạo dữ liệu movement lúc UP, giữ dòng NULL sau UP. Sau DOWN, checksum và cấu trúc đối chiếu khớp. |
| Chrome 390px mô phỏng và 1440px | API Admin từ chối Guest/Customer. Tìm SKU, báo tồn thấp, chặn tồn âm, lưu một lần khi gửi lặp, xem lịch sử import/điều chỉnh. Mobile điều chỉnh tới 0, badge hết hàng, nút lưu nhận thao tác, không overflow cấp trang. |
| Kiểm tra kỹ thuật | 13/13 targeted Frontend, ESLint, Vite build, Node syntax và diff check đạt. |

**Đợt A PASS trên MariaDB cách ly.** Biện pháp bảo vệ A10 đã được kiểm chứng. Đối soát 4 đơn Pending lịch sử vẫn cần quyết định nghiệp vụ riêng. Database chính giữ schema 015 và không có thao tác ghi trong đợt A.

**Đề xuất đợt B:** sao lưu và kiểm chứng restore trên dữ liệu mới nhất, chụp baseline tồn, kiểm tra lại NULL/orphan/mismatch rồi áp dụng 016 sau phê duyệt. UAT giới hạn một biến thể và một đơn mới được phép, đối chiếu movement trước/sau, thử hủy lặp và so sánh checksum. Không hủy hoặc sửa đơn Pending lịch sử thiếu mã biến thể trước khi có quyết định đối soát.
## Đợt B — Kích hoạt và nghiệm thu trên database chính

### Kiểm tra trước kích hoạt

- Tái sử dụng 25/25 Backend, 13/13 Frontend và bằng chứng Bulk Import, migration UP/DOWN/UP, ESLint và build từ đợt A. Bằng chứng bao gồm checkout tranh tồn cuối, checkout đồng thời với điều chỉnh tồn, rollback stock và movement, Product Admin/Bulk Import, bảo vệ tham chiếu biến thể và hồi quy Shipping/Voucher.
- Bổ sung ca MariaDB cách ly trong `Backend/test/order.integration.test.js` dùng hai tài khoản Admin khác nhau và giữ khóa dòng để cả hai yêu cầu chờ trên cùng biến thể. Kiểm thử đích đạt 1/1.
- Đã tạo bản sao lưu mới. Đường dẫn lưu trong bản nghiệm thu nội bộ. Phục hồi cách ly và đối chiếu DDL, số dòng và checksum của 28 bảng cùng định nghĩa 4 trigger đạt. Diễn tập UP trên bản phục hồi trước khi chạy đúng một lần trên database chính.
- Kiểm tra sau migration đạt 29 bảng, 4 trigger, 14 đơn và 18 chi tiết cũ. CHECK, index và khóa ngoại khớp bản diễn tập. Baseline gồm 342 biến thể, tổng 4.381 đơn vị tồn, 0 movement. Backend khởi động lại trên schema 016.

### Đối soát A10 chỉ đọc

| Đơn | Chi tiết | Sản phẩm | Trạng thái | Biến thể hiện có của sản phẩm | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 1 | 1 | 13 | Pending | 1 | Cần đối soát thủ công |
| 1 | 2 | 7 | Pending | 3 | Cần đối soát thủ công |
| 5 | 7 | 12 | Pending | 1 | Cần đối soát thủ công |
| 6 | 8 | 13 | Pending | 1 | Cần đối soát thủ công |
| 7 | 9 | 13 | Pending | 1 | Cần đối soát thủ công |
| 2 | 3 | 7 | Cancelled | 3 | Cần đối soát thủ công |
| 2 | 4 | 12 | Cancelled | 1 | Cần đối soát thủ công |
| 3 | 5 | 12 | Completed | 1 | Cần đối soát thủ công |
| 4 | 6 | 12 | Completed | 1 | Cần đối soát thủ công |
| 8 | 10 | 13 | Cancelled | 1 | Cần đối soát thủ công |
| 8 | 11 | 9 | Cancelled | 1 | Cần đối soát thủ công |

Cả 11 dòng thiếu mã biến thể và snapshot SKU, màu, kích thước có thể dùng để đối chiếu. Số biến thể hiện tại là số ứng viên, kể cả khi chỉ còn một ứng viên. Có 0 tham chiếu mồ côi hoặc sai sản phẩm trong các dòng có mã. Bốn đơn Pending #1, #5, #6 và #7 giữ nguyên. Ưu tiên tìm chứng từ soạn hàng hoặc sổ kho gốc có mã biến thể của năm dòng Pending. Nếu vẫn thiếu chứng từ, cần quyết định riêng cho từng đơn về cách xử lý thủ công và ảnh hưởng tồn kho trước khi đóng A10.

### Main UAT và đối chiếu cuối

| Hạng mục | Kết quả |
| --- | --- |
| Quyền và giao diện | Guest nhận 401, Customer nhận 403. Admin tìm/ lọc tồn, kiểm tra cảnh báo tồn thấp và hết hàng, mở lịch sử trên Chrome 1440px. Chrome 390px mô phỏng mở được hộp thoại điều chỉnh, nút lưu nhận hit test, Checkout thao tác được và trang không tràn ngang. |
| Điều chỉnh tồn | Biến thể #360 có đúng hai movement của Admin UAT, 9 → 10 và 10 → 9, mỗi thao tác có lý do. |
| Checkout và replay | Chrome 390px tạo đúng đơn UAT với sản phẩm #143, biến thể #360, số lượng 1. Tiền hàng 460.000 VNĐ, phí 30.000 VNĐ, tổng 490.000 VNĐ. Replay trả HTTP 200, cùng ID và `duplicate: true`. Chỉ có một movement checkout 9 → 8. |
| Hủy đơn | Hủy đơn UAT trả 200, lần lặp trả 400. Đơn giữ Cancelled và chỉ có một movement hoàn tồn 8 → 9. |
| Bảo toàn dữ liệu | Đối chiếu với bản phục hồi xác nhận nguyên vẹn 14 đơn và 18 chi tiết trước UAT, mọi dòng biến thể, Voucher, Shipping Policy, Address Book và dữ liệu catalog. Sau UAT có 15 đơn, 19 chi tiết, 29 bảng, 4 trigger và đúng 4 movement. Tồn toàn catalog về 4.381. |
| Tài khoản UAT | Khôi phục qua Mailpit cho đúng hai tài khoản UAT được phê duyệt. Mỗi tài khoản đổi mật khẩu, tăng `session_version` đúng 1 và có thêm 1 bản ghi reset đã dùng. Sáu tài khoản còn lại và thông tin hồ sơ/quyền của cả 8 tài khoản được bảo toàn. Cả hai trình duyệt đã đăng xuất. Còn 0 reset token hợp lệ. |

**Đợt B PASS** cho kích hoạt và Main UAT. **A1 RESOLVED** theo kiểm thử checkout từ chối biến thể ngừng bán. **A10 PARTIAL**. Đơn mới có tham chiếu và hoàn tồn đã được kiểm chứng, nhưng 11 dòng lịch sử còn thiếu bằng chứng. **Phase 7.3E CONDITIONAL PASS, chưa đóng**. Chờ nghiệm thu và quyết định riêng về đối soát A10 trước khi chuyển phase.

## 7.3E.R — Bảo vệ đơn lịch sử chưa đối soát

**SIMPLIFY.** Tái sử dụng danh sách 11 dòng ở đợt B. Phục hồi 36 bản SQL trong kho sao lưu dự án trên MariaDB loopback cách ly. Cả 36 bản đều có đủ 11 dòng khớp với đơn, sản phẩm, tên, số lượng, giá và thời điểm đặt trong baseline. Không bản nào cung cấp `variant_id`, SKU, màu hoặc kích thước lưu trên 11 dòng đó. Catalog trong backup là ảnh chụp theo thời điểm sao lưu và không nối được tới lựa chọn trong đơn. Kết quả xác định được biến thể là **0/11**, gồm **0/5** dòng Pending. Không có căn cứ để khôi phục tự động.

| Đường trạng thái | Trước E.R với đơn thiếu liên kết | Sau E.R |
| --- | --- | --- |
| Admin Pending → Confirmed, áp dụng cho #1, #5, #6, #7 | Cho phép | 409, cần đối soát |
| Admin Pending → Shipping hoặc Completed trực tiếp | 400 theo quy tắc chuyển trạng thái | 400 như cũ |
| Admin Confirmed → Shipping và Shipping → Completed | Cho phép sau khi đã đi qua bước Confirmed | 409 nếu đơn vẫn thiếu liên kết |
| Admin hủy qua PUT hoặc PATCH, khách chính chủ hủy đơn Pending qua PATCH | Cơ chế hoàn tồn chặn và rollback khi thiếu liên kết | Giữ 409 và trả mã đối soát nhất quán |
| Đọc chi tiết đơn và các dòng hàng | Cho phép theo quyền hiện có | Giữ quyền xem, Admin thấy cảnh báo và không có thao tác lưu trạng thái |

API chi tiết trả cờ `requires_variant_reconciliation` cho Admin. Điều kiện kiểm tra chi tiết và cặp biến thể–sản phẩm cũng nằm trong câu lệnh cập nhật trạng thái để chặn ngay tại điểm ghi. Luồng hủy tiếp tục dùng giao dịch và khóa dòng hiện có. Tệp đổi gồm `Backend/routes/orderRoutes.js`, `Backend/test/order.integration.test.js` và `Frontend/src/pages/adminOrderPage/OrderDetailModal.jsx`.

- **MariaDB cách ly 3/3 PASS.** Kiểm tra đơn legacy ở Pending, Confirmed và Shipping, hủy qua hai endpoint, bảo toàn tồn và movement. Đơn hợp lệ đi hết luồng Confirmed → Shipping → Completed. Hồi quy điều chỉnh đồng thời và rollback movement đạt.
- **Chrome 390px mô phỏng và 1440px PASS với fixture HTTP tại Axios.** Cảnh báo và lịch sử hiển thị, đơn thiếu liên kết không có nút lưu hoặc bộ chọn trạng thái, đơn hợp lệ vẫn chọn và lưu được, giao diện không tràn ngang. Ca giao diện chỉ kiểm tra trạng thái nút và không gửi PUT.
- ESLint file UI, Vite build, cú pháp Node và `git diff --check` đạt. Database chính không được ghi trong E.R. Bản sửa Backend chỉ được kiểm chứng trên môi trường cách ly.

**A10 — Application Integrity PASS trên môi trường cách ly. A10 — Legacy Data Reconciliation chưa giải quyết.** Giữ nguyên 11 dòng, bao gồm bốn đơn Pending. Để đóng phần dữ liệu lịch sử, cần chứng từ gắn dòng đơn với biến thể hoặc quyết định nghiệp vụ cho từng đơn nếu chứng từ không còn. **Phase 7.3E giữ CONDITIONAL PASS**, chờ nghiệm thu E.R và quyết định xử lý tồn đọng trước 7.3F.

### 7.3E.R — Nghiệm thu cuối trên ứng dụng local chính

- Đã khởi động lại Backend local với bản sửa đã kiểm thử. Chrome Admin đọc phản hồi từ API thật qua bộ kiểm thử loopback chỉ cho phép GET, dùng thông tin xác thực ngắn hạn trong bộ nhớ. Cả bốn đơn Pending #1, #5, #6 và #7 đều trả cờ cần đối soát, hiển thị cảnh báo, giữ lịch sử 5 dòng hàng và không có thao tác lưu trạng thái.
- Đơn hợp lệ #17 ở trạng thái Confirmed, hiển thị chi tiết và giữ lựa chọn giao hàng hoặc hủy. Đơn hợp lệ #20 ở trạng thái Cancelled, vẫn hiển thị lịch sử và giữ trạng thái kết thúc. Ca kiểm thử chuyển trạng thái thực tế tái sử dụng kết quả **3/3 PASS** trên MariaDB cách ly.
- Đối chiếu read-only trước/sau khớp checksum của `users`, `orders`, `order_details`, `inventory_movements` và `product_variants`. Schema giữ migration 016 với 29 bảng, 4 trigger, 8 tài khoản, 15 đơn, 4 movement và tổng tồn 4.381. Giữ nguyên 11 dòng thiếu `variant_id`.

**7.3E PASS WITH APPROVED LIMITATION & CLOSED.** A1 **RESOLVED**. A10 Application Integrity **RESOLVED**. A10 Legacy Data Reconciliation **DEFERRED** vì thiếu chứng từ gốc. A10 tổng thể **PARTIAL**. Giới hạn đã được phê duyệt là giữ nguyên 11 dòng lịch sử, gồm 5 dòng của bốn đơn Pending. Bốn đơn này vẫn xem được và bị chặn xử lý trạng thái cho đến khi có căn cứ đối soát. Chờ nghiệm thu trước 7.3F.
