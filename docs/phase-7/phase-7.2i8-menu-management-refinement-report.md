# Phase 7.2I.8 — Nghiệm thu quản lý menu

**Kết luận: PASS.** Kiểm thử CRUD và tích hợp Header bằng fixture HTTP cô lập.

## Thay đổi

- Trang Quản lý menu dùng style Admin Premium Forest cho tiêu đề, ba KPI, bộ lọc, bảng và badge. Tìm theo tên hoặc đường dẫn, lọc trạng thái và hiển thị số kết quả trên tổng số. KPI tính trên toàn danh sách. Sáu cột và thứ tự API được giữ nguyên.
- Modal thêm và sửa rộng tối đa 540 px, có label, hướng dẫn và lỗi cạnh trường. Kiểm tra tên, đường dẫn bắt đầu bằng `/`, thứ tự nguyên không âm và đường dẫn trùng theo quy tắc chuẩn hóa của API. Sửa tên không tự sửa đường dẫn. Thứ tự các menu khác được giữ.
- Modal xóa hiển thị tên menu và ảnh hưởng lên Header. Giao diện giữ form khi API lỗi, khóa thao tác trong lúc gửi và chỉ tải lại danh sách sau khi API xác nhận. Bộ lọc được giữ sau CRUD. Khi nút mở biến mất khỏi kết quả, focus quay về nút Thêm menu.

## Kết quả

| Hạng mục | Bằng chứng |
| --- | --- |
| Danh sách | Lọc đường dẫn và trạng thái ẩn cho 1/7 kết quả trong khi KPI giữ 7 tổng, 6 hiển thị, 1 ẩn. Kiểm tra tìm theo tên và đường dẫn bằng targeted tests. Khi mục vừa được hiện lại không còn khớp bộ lọc ẩn, giao diện giữ bộ lọc và báo 0/8. |
| CRUD và lỗi | Thêm menu, đổi tên và thứ tự, ẩn, hiện lại, hủy xóa, lỗi xóa và xóa thành công. Lỗi 503 khi thêm giữ dữ liệu nhập. Lỗi 503 khi xóa giữ danh sách và KPI. Hủy xóa và validation sai không gửi request ghi. Gửi lặp khi thử lại chỉ tạo một request mỗi thao tác. Kiểm tra GET lỗi 503, loading khi thử lại và danh sách tải thành công. |
| Storefront | Desktop và drawer mobile hiển thị tên, đường dẫn `/paddle-finder` và vị trí mới sau khi tải lại. Mục ẩn biến mất, hiện lại đúng và biến mất sau khi xóa. Truy cập trực tiếp `/paddle-finder` vẫn mở trang tương ứng. Mega Menu sản phẩm và nút giỏ hàng vẫn xuất hiện. Cơ chế tải menu của Header được giữ nguyên. |
| Responsive và bàn phím | Chrome kiểm tra ở 390, 768, 1440 và 1920 px. Không thấy tràn ngang cấp trang. Modal rộng 540 px ở 768 px và khoảng 362 px ở 390 px, với các trường xếp dọc ở mobile. Kiểm tra vòng Tab, đóng modal qua Escape và khôi phục focus. |
| Request | Fixture ghi nhận 21 request đến API menu: 9 GET danh sách Admin, 5 GET menu hiển thị trên 5 lần mở hoặc tải lại storefront, 2 POST, 3 PUT và 2 DELETE. POST và DELETE mỗi loại gồm một lỗi 503 được mô phỏng và một lần thử lại. Mỗi thao tác ghi thành công tải lại danh sách một lần. Lọc trên client không gửi request. |
| Kỹ thuật | 9/9 targeted tests cho menu Admin, điều hướng storefront và bộ lọc dùng chung. ESLint, frontend build và `git diff --check` đạt. |

Các tệp triển khai nằm trong `Frontend/src/pages/adminMenuPage/` và `Frontend/test/adminMenu.test.js`. Không thêm dependency. Baseline database chỉ được dùng để tham chiếu phạm vi. Dữ liệu CRUD trong ảnh và kiểm thử thuộc fixture, không ghi database chính. Backend, API contract và schema giữ nguyên.

## Ảnh nghiệm thu

- [Danh sách menu desktop](../../outputs/phase-7.2i8/admin-menu-desktop.webp)
- [Modal sửa menu mobile](../../outputs/phase-7.2i8/admin-menu-form-mobile.webp)
- [Menu storefront mobile](../../outputs/phase-7.2i8/storefront-menu-mobile.webp)
