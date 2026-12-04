# Phase 7.2I.3E — Product Management Final UAT

**Kết luận I.3E: PASS. Kết luận toàn nhóm I.3: PASS.**

## UAT tích hợp mới

| Luồng | Kết quả |
| --- | --- |
| Danh sách → sửa sản phẩm | Với 44 sản phẩm mẫu, lọc tên Forest và danh mục rồi mở sửa ID 24 tại trang 2. PUT 503 giữ tên đã nhập, dữ liệu cũ trong bảng và không báo thành công. Lưu lại thành công cập nhật đúng dòng theo GET danh sách, giữ bộ lọc và khoảng 21–40. Focus trở về nút Sửa. |
| Thêm → danh sách đang lọc | Tạo SKU `NEW-FOREST` khớp tên và danh mục đang lọc. Sau POST thành công, dòng mới đứng đầu theo thứ tự API, bộ lọc được giữ và tổng tăng từ 44 lên 45. |
| Danh sách → biến thể → danh sách | Tăng tồn kho biến thể ID 71 từ 2 lên 11. Tổng tồn kho của sản phẩm ID 7 từ 5 lên 14 ở trang biến thể, sau đó danh sách hiển thị “Còn 14” theo dữ liệu fixture API. |
| Bulk Import → danh sách | Preview hợp lệ. Escape đóng xác nhận, trả focus về nút mở. Xác nhận 503 giữ Excel và không hiện kết quả thành công. Retry dùng cùng idempotency key và `CREATE_ONLY`. Sau HTTP 201, quay lại danh sách và lọc Ngừng bán thấy duy nhất SKU `BULK-001` ở đúng trạng thái. |
| Điều hướng | Back/Forward giữa danh sách, biến thể và Bulk Import cập nhật đúng route, breadcrumb, tiêu đề và active state Sản phẩm. Nút Quay lại và liên kết kết quả hoạt động. Bộ lọc được giữ khi lưu trong danh sách; sau khi rời trang rồi quay lại, nhập lại bộ lọc theo hành vi hiện có. |
| Responsive và focus | Chrome 390/768/1440/1920px không tràn ngang cấp trang trong các luồng kiểm tra. Tại 390px, bảng 1.020px cuộn trong vùng 342px. Modal sửa ở 1920 × 760px cuộn riêng phần thân, header/footer giữ vị trí. Modal nhập ở 390px đưa focus vào checkbox và trả focus khi đóng. |

## Bằng chứng tái sử dụng

- I.3A xác minh các tổ hợp lọc, phân trang cuối, KPI toàn danh sách và đổi trạng thái bán. I.3B xác minh validation giá/SKU/slug, ảnh, lỗi và vòng focus modal. I.3C xác minh tồn kho, kích thước cũ, ảnh và từ chối xóa. I.3D xác minh mẫu Excel, preview có lỗi/cảnh báo, xác nhận và retry.
- Tái sử dụng kết quả targeted tests, ESLint và frontend build PASS của I.3A–I.3D. Lượt này chạy `git diff --check` và đạt.

## Phạm vi và ảnh

- Không phát hiện lỗi sản phẩm cần sửa trong các luồng trên. Chỉ thêm báo cáo và ba ảnh nghiệm thu.
- Dùng một fixture HTTP có trạng thái dùng chung qua các lần điều hướng. Fixture Bulk Import xác nhận hợp đồng UI và trạng thái sản phẩm mới; không mô phỏng ghi toàn bộ biến thể của lô, parser Excel hoặc transaction thật. Không ghi database chính.
- `outputs/phase-7.2i3e/` gồm tồn kho biến thể tablet, xác nhận Bulk Import mobile và danh sách sản phẩm nhập ở 1920px.
