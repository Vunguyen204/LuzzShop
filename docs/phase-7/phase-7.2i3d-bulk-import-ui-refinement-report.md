# Phase 7.2I.3D — Bulk Import UI Refinement

**Kết luận PASS** trong phạm vi giao diện Bulk Import.

## Thay đổi

- Chuẩn hóa tiêu đề, nút Quay lại, nút tải mẫu Excel tiếng Việt, hai vùng chọn tệp và hướng dẫn riêng. Hiển thị tên Excel, số ảnh, nút thay và bỏ chọn. Giữ giới hạn 150 sản phẩm/lô, 5 MiB/ảnh và 150 MiB/lượt tải.
- Tiến trình bốn bước phản ánh trạng thái thực tế. Preview giữ KPI, hạn hiệu lực, chi tiết sản phẩm, bảng biến thể, ảnh, thông số và thông báo kiểm tra. Lỗi chặn nhập và cảnh báo có nhãn và màu riêng.
- Modal xác nhận yêu cầu đồng ý rằng sản phẩm mới ở trạng thái ngừng bán. Khi kết quả chưa rõ, khóa thao tác đổi tệp và cho thử lại bằng cùng idempotency key. Kết quả thành công chỉ xuất hiện sau phản hồi API.

## Kết quả kiểm thử

| Hạng mục | Kết quả |
| --- | --- |
| Chrome 390/768/1440px | Hai vùng upload xếp dọc tại 390px, cạnh nhau ở 768/1440px. Không tràn ngang cấp trang. |
| Mẫu và tệp | Nút tải gọi endpoint mẫu dùng generator hiện có với dữ liệu danh mục/thương hiệu cô lập. Đã chọn, bỏ và thay Excel; fixture nhận hai ảnh trong multipart. |
| Preview | Phản hồi chậm hiển thị trạng thái kiểm tra. HTTP 503 giữ tệp. Fixture có lỗi SKU và cảnh báo hiện đủ vị trí, nút xác nhận không xuất hiện. Thay Excel xóa preview cũ. Preview có cảnh báo và `can_confirm=true` vẫn cho xác nhận. |
| Modal và retry | Focus vào checkbox khi mở. Tab tới Hủy, Escape trả focus về nút mở và gửi 0 request. Nút cuối chỉ bật sau đồng ý. Nhấp lặp không gửi thêm xác nhận. HTTP 503 không hiển thị thành công; retry gửi lại cùng key, digest và `CREATE_ONLY`. Sau HTTP 201 mới hiện kết quả cùng liên kết biến thể và về danh sách. |
| Kỹ thuật | Targeted tests 2/2, ESLint, frontend build và `git diff --check` đạt. |

Preview và xác nhận được kiểm thử bằng fixture HTTP. Parser, giới hạn tải, transaction và ràng buộc thực tế tiếp tục dựa trên nghiệm thu Phase 6D. Không ghi database hoặc đổi API, cấu trúc Excel hay nghiệp vụ.

## Tệp và ảnh

- `Frontend/src/pages/adminProductImportPage/index.jsx`
- `Frontend/src/pages/adminProductImportPage/style.scss`
- `outputs/phase-7.2i3d/` gồm bốn ảnh chuẩn bị tệp desktop/mobile, preview và kết quả.
