# Phase 7.2I.3A — Product Listing Refinement

**Kết luận PASS** trong phạm vi giao diện danh sách Admin.

## Thay đổi

- Chuẩn hóa ba KPI theo Dashboard, đưa SKU xuống dưới tên, gộp giá vào một cột và chỉ hiện giá cũ gạch ngang khi giảm giá hợp lệ. Bảng giữ ID, ảnh, danh mục, thương hiệu và các thao tác cũ. Tồn kho và trạng thái bán có nhãn riêng.
- Tìm theo tên và SKU, kết hợp danh mục, thương hiệu và trạng thái bán. Kiểu sắp xếp và xóa bộ lọc vẫn có. Đổi truy vấn hoặc bộ lọc đưa danh sách về trang 1.
- Giữ modal Thêm/Sửa và route Biến thể, Nhập hàng loạt. Chỉ cập nhật trạng thái bán trên giao diện sau khi PATCH thành công. Khi PATCH lỗi, giữ trạng thái trước đó và hiển thị thông báo.

## Phân trang thực tế

`GET /api/products/admin` trả mảng đầy đủ sản phẩm có trạng thái 0 hoặc 1, kèm SKU, giá và tổng tồn kho, theo thứ tự ID giảm dần. Frontend lọc và sắp xếp cả mảng trước khi cắt 20 mục/trang. Bộ đếm hiển thị khoảng mục của tập kết quả đã lọc. KPI tính trên toàn mảng, gồm cả sản phẩm ngừng bán theo phạm vi thống kê hiện có. Không có thay đổi Backend. Cách này phù hợp quy mô hiện tại và phụ thuộc vào việc endpoint tiếp tục trả toàn bộ danh sách.

## Nghiệm thu

- Chrome 390/768/1440px với fixture HTTP. Ở 390px và 768px bảng cuộn ngang trong vùng riêng. Kiểm tra hit target tại cột thao tác ở 390px sau khi cuộn. Không tràn ngang cấp trang.
- Với 43 sản phẩm, ba trang có 20/20/3 mục, không trùng hoặc thiếu. KPI giữ 43/10/8. Tìm SKU ở ngoài trang đầu và tên đều đúng. Kết hợp danh mục, thương hiệu, ngừng bán và giá tăng dần trả các ID 12, 24, 36. Xóa bộ lọc trở về trang 1. Các thao tác tra cứu, lọc và phân trang chỉ dùng một GET danh sách.
- Đã mở modal thêm và sửa, xác nhận SKU được điền khi sửa. Điều hướng đến Biến thể và Nhập hàng loạt đúng route. PATCH ngừng bán và mở bán đều thử thành công và lỗi 503 trên fixture. Khi lỗi, nhãn và nút giữ nguyên.
- Đã kiểm tra loading với phản hồi trễ, tìm kiếm rỗng, lỗi GET 503 và Thử lại. Danh sách khôi phục đủ 20 mục trang đầu sau retry.
- Targeted tests 5/5, ESLint, frontend build và `git diff --check` đạt. Dữ liệu và ghi trạng thái chỉ dùng fixture HTTP. Ảnh mẫu dùng fallback thumbnail.

## Tệp và ảnh

- `Frontend/src/pages/adminProductPage/{index.jsx,style.scss,productListing.js}`
- `Frontend/test/adminProductListing.test.js`
- `outputs/phase-7.2i3a/`: desktop, tablet, mobile và trang cuối.
