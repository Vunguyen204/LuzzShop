# Phase 7.2I.3B — Product Form Redesign

**Kết luận PASS** trong phạm vi modal Thêm và Cập nhật sản phẩm.

## Thay đổi

- Chia biểu mẫu thành Thông tin cơ bản, Thông tin giá bán và Hình ảnh sản phẩm. Modal dùng dialog native, token Premium Forest và AdminButton. Header và footer giữ vị trí trong modal, nội dung cuộn riêng. Tên và mô tả chiếm trọn hàng.
- Đánh dấu đúng bốn trường bắt buộc. Lỗi thiếu dữ liệu, giá và trùng SKU/slug hiển thị cạnh trường tương ứng. Giá hiển thị theo tiếng Việt khi rời trường, giữ chuỗi dữ liệu cho API. Giá mới theo quy tắc số nguyên đồng hiện có; số lẻ lưu sẵn được giữ nguyên khi không sửa.
- Khu vực ảnh có preview, chọn/thay ảnh, hủy lựa chọn mới và bỏ ảnh khỏi sản phẩm. Giữ JPG/PNG/WebP và giới hạn 5 MB. Hủy modal không gửi thao tác xóa ảnh. Backend tiếp tục xác minh nội dung tệp.
- Chặn gửi lặp trong khi lưu. Lỗi giữ dữ liệu và ảnh đã chọn. Nếu upload đã thành công nhưng CRUD lỗi, thử lại với cùng ảnh và thương hiệu dùng lại kết quả upload. Danh sách chỉ tải lại sau khi lưu thành công.

## Nghiệm thu

| Ca | Kết quả |
| --- | --- |
| Chrome 390/768/1440px | Hai cột ở 768/1440px, một cột ở 390px. Modal mở ở đầu, header/footer đứng yên khi cuộn thân, nút lưu luôn thấy và không tràn ngang. |
| Bàn phím và validation | Tab/Shift+Tab khép vòng trong modal. Escape đóng và trả focus về nút mở. Submit rỗng hiển thị bốn lỗi cạnh trường và đưa focus về tên. |
| Giá, SKU và slug | Khi sửa, giá hiển thị 460.000,25 ₫ và 520.000 ₫. Payload giữ `460000.25`, `520000.00`, `FOREST-16` và `forest-16`. |
| Ảnh | Chọn/thay bằng hai tệp mẫu, đổi preview, hủy lựa chọn khôi phục ảnh hiện có. Bỏ ảnh ẩn preview, hủy modal rồi mở lại vẫn giữ ảnh cũ. Fixture nhận đúng các trường multipart. |
| Lưu và lỗi | Upload 422 hiển thị cạnh khu vực ảnh. PUT 409 đưa focus về SKU và giữ biểu mẫu, POST 503 giữ dữ liệu. Kiểm tra submit lặp và thử lại, chỉ gửi một request cho mỗi lần xử lý. PUT/POST thành công cập nhật bảng đúng; thêm không ảnh gửi `image_url: null`. |
| Kỹ thuật | Targeted tests 5/5, ESLint, frontend build và `git diff --check` đạt. |

Kiểm thử sử dụng fixture HTTP và dữ liệu giả lập. Chưa kiểm thử ghi tệp thực hoặc thao tác CRUD trên Backend thật. Không thay đổi API, database hay nghiệp vụ.

## Tệp và ảnh

- `Frontend/src/pages/adminProductPage/{index.jsx,ProductFormModal.jsx,productFormValues.js,productForm.scss}`
- `Frontend/test/adminProductForm.test.js`
- `outputs/phase-7.2i3b/`: ba ảnh modal tại desktop, tablet và mobile.
