# Phase 7.2I.3C — Variant Management Refinement

**Kết luận PASS** trong phạm vi trang và modal quản lý biến thể.

## Thay đổi

- Chuẩn hóa tiêu đề, thẻ sản phẩm, SKU và ba KPI theo Premium Forest. KPI lấy từ danh sách biến thể API. Bảng dùng nhãn Kích thước, phân biệt còn hàng và hết hàng, cuộn ngang trong vùng riêng ở mobile.
- Truy vấn chỉ đọc xác nhận 25 biến thể có kích thước `<>`, đều thuộc Phụ kiện. Source Backend lưu kích thước dưới dạng chuỗi. Giao diện diễn giải giá trị cũ thành “Không áp dụng” và giữ nguyên `<>` trong payload khi người dùng chưa sửa trường.
- Modal thêm, sửa và xác nhận xóa tái sử dụng stylesheet Product Form I.3B cùng AdminButton và ProductImage. Header/footer đứng yên khi cuộn thân. Ảnh biến thể dùng đúng URL được lưu và fallback chung khi thiếu.
- Form giữ quy tắc số nguyên không âm cho tồn kho, hỗ trợ chọn/thay/bỏ ảnh, giữ dữ liệu khi API lỗi và chặn gửi lặp. Danh sách và KPI chỉ tải lại sau khi thao tác ghi được xác nhận.

## Kiểm thử

| Hạng mục | Kết quả |
| --- | --- |
| Chrome 390/768/1440px | Không tràn ngang cấp trang. Ở 390px bảng 580px cuộn trong vùng 357px. Modal mobile một cột, header/footer giữ vị trí khi cuộn và nút lưu vẫn thấy. |
| Danh sách và tải | Đã kiểm tra loading trễ 2 giây, HTTP 503 và Thử lại về danh sách rỗng. KPI rỗng là 0/0/0. Ảnh thiếu dùng fallback và dòng có tồn 0 hiển thị “Hết hàng”. |
| Sửa và validation | Tồn 0 điền đúng khi mở. Số âm và thập phân bị chặn. Sửa sang 3 gửi `stock: "3"` và giữ `size: "<>"`. PUT lỗi giữ dữ liệu, PUT thành công đổi KPI từ 2/5/1 sang 2/8/0. Submit lặp chỉ gửi một request mỗi lần thử. |
| Thêm và ảnh | Đổi tệp preview, hủy modal không ghi. POST lỗi giữ biểu mẫu, lần thử sau có upload multipart thành công và cập nhật KPI thành 3/15/0. |
| Xóa | Xác nhận hiện màu và kích thước. Hủy gửi 0 request. Fixture từ chối xóa do đơn hàng và giữ KPI 3/15/0. Xóa thành công đưa KPI về 2/12/0 và focus về Thêm biến thể khi dòng đã biến mất. |
| Bàn phím | Tab/Shift+Tab khép vòng. Escape đóng modal và trả focus về nút Sửa đã mở. |
| Kỹ thuật | Targeted tests 6/6, ESLint, frontend build và `git diff --check` đạt. |

Kiểm thử CRUD và upload chỉ dùng fixture HTTP. Ràng buộc đơn hàng được mô phỏng qua phản hồi từ chối xóa. Database hiện có chỉ được đọc để đối chiếu kích thước. Không thay đổi Backend, API hoặc dữ liệu.

## Tệp và ảnh

- `Frontend/src/pages/adminVariantPage/{index.jsx,VariantModal.jsx,variantValues.js,style.scss}`
- `Frontend/test/adminVariantValues.test.js`
- `outputs/phase-7.2i3c/` gồm danh sách desktop, modal tablet/mobile và thông báo từ chối xóa.
