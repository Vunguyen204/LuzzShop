# Phase 7.1B.2 — Frontend Pagination & Filter Integration

**PASS** · 02/12/2026. Phạm vi là storefront catalog và mở rộng bộ lọc của [API Phase 7.1B.1](phase-7.1b1-catalog-api-report.md). Catalog local có 134 sản phẩm đang bán.

## Contract đa chọn

`GET /api/products/catalog?category=vot-pickleball,giay-pickleball&brand=joola,asics&min_price=1000000&sort=price_asc&page=2`

- `category` và `brand` nhận một slug hoặc danh sách phân cách bằng dấu phẩy. Tối đa 20 phần tử thô mỗi nhóm. Mỗi slug giữ quy tắc ASCII, dài 1–100 ký tự. Từ chối tham số lặp, slug rỗng, khoảng trắng hoặc giá trị sai cú pháp. Loại slug trùng không phân biệt hoa thường.
- SQL dùng `IN` với tham số bind cho từng nhóm slug. OR trong cùng nhóm, AND giữa nhóm danh mục, thương hiệu, từ khóa và các điều kiện giá. Áp dụng trước khi đếm, sắp xếp và phân trang. Request cũ gửi một slug tiếp tục hoạt động.
- `price_band` nhận tối đa 5 mã `under500,500to1m,1to2m,2to3m,above3m`. Các khoảng theo giá bán VND giữ biên cũ là dưới 500.000, từ 500.000 đến 1 triệu, trên 1 đến 2 triệu, trên 2 đến 3 triệu, và trên 3 triệu. Nhóm này kết hợp AND với `min_price`/`max_price` nếu cùng gửi.
- `discount_band` nhận tối đa 4 mã `under20,20to40,40to60,above60`. Tính phần trăm từ giá bán và giá cũ, làm tròn về số nguyên, sau đó áp dụng các khoảng dưới 20, [20,40), [40,60) và từ 60 trở lên. Bộ lọc này chỉ xét sản phẩm đang giảm giá. Hai nhóm khoảng đều dùng OR nội bộ với biểu thức SQL cố định.
- Giữ response `items`, `page`, `limit`, `total_items`, `total_pages` và contract của các endpoint legacy. Storefront dùng giới hạn mặc định 12.

## URL và giao diện

`/products`, `/category/:slug`, `/products?search=...` và `/saleoff` dùng chung ProductPage. URL lưu `search`, `category`, `brand`, `price_band`, `discount_band`, `sort` và `page`. Đổi bộ lọc hoặc thứ tự xóa `page` để về trang 1. Header search đã điều hướng đến URL tìm kiếm mới từ trang 1 khi gửi form.

Route danh mục luôn áp dụng slug trên đường dẫn. Checkbox của danh mục đó được khóa và có liên kết về toàn bộ danh mục để chọn nhiều. SaleOff luôn gửi `sale_only=true` và giữ bộ lọc theo mức giảm. Trang vượt giới hạn hiển thị thông báo và nút về trang cuối, hoặc trang đầu nếu tổng bằng 0. Reload, Back và Forward đọc lại các bộ lọc từ URL.

Mỗi trạng thái catalog phát một request với các điều kiện kết hợp. Khi điều kiện đổi, request trước bị hủy và phản hồi chỉ hiển thị nếu còn thuộc lượt hiện hành. Header search chỉ gửi khi submit. Bộ lọc giá dùng checkbox. Loading, kết quả rỗng, lỗi và thử lại dùng thông báo tiếng Việt. CSS bổ sung cho phân trang dùng màu, phông chữ hiện hành, nút cao tối thiểu 44 px và tự xuống dòng.

## Kiểm thử

| Kiểm tra | Kết quả |
|---|---|
| HTTP Backend trên catalog local, chỉ đọc | PASS. Đi qua đủ 12 trang và 134 ID duy nhất, trang cuối có 2 sản phẩm. Đối chiếu đa danh mục, đa hãng, giá, sắp xếp giá tăng, search kết hợp, giá giảm và mức giảm với dữ liệu catalog. Filter một slug tương thích, tham số lặp trả 400. |
| Targeted tests | PASS 10/10. Ba ca Backend, bốn ca URL/pagination Frontend và ba ca wishlist store hiện có. |
| Chrome 390 px và 1440 px | PASS cho cả bốn trang. Mỗi lần mở phát một request catalog. Catalog chung 134/12 trang, vợt 64/6 trang, Scorpeus 7/1 trang, SaleOff 37/4 trang. Mỗi trang đầy có 12 thẻ. Các trang danh sách vừa chiều rộng ở hai viewport. |
| Tương tác Chrome | PASS. Sang trang, Back/Forward, reload giữ bốn lựa chọn, đổi lọc về trang 1, reset bộ lọc, sort giá tăng/giảm và mới nhất. Chọn nhanh giữ đủ hai danh mục và hai hãng. Mô phỏng lỗi HTTP một lần cho thấy nút Thử lại phục hồi. Giữ request cũ ở trạng thái chờ rồi chuyển sort xác nhận browser hủy request cũ. |
| Rỗng, vượt trang, chi tiết và wishlist | PASS. Tìm không thấy hiển thị trạng thái rỗng. Trang 99 về trang 12 có đúng hai thẻ. Bấm thẻ mở đúng slug và tên sản phẩm. Nút wishlist dành cho khách hiển thị yêu cầu đăng nhập. Wishlist đăng nhập được bao phủ ở mức store test. |
| Kiểm tra mã và build | PASS. ESLint theo tệp Frontend sửa, một lượt frontend build, `git diff --check`. |

## Tệp thay đổi

- `Backend/services/catalogQuery.js`, `Backend/test/catalogQuery.test.js`
- `Frontend/src/api/productApi.js`, `Frontend/src/components/productFilter/index.jsx`
- `Frontend/src/pages/productPage/index.jsx`, `Frontend/src/pages/productPage/catalogLocation.js`, `Frontend/src/pages/productPage/style.scss`
- `Frontend/src/pages/saleOffPage/index.jsx`, `Frontend/test/catalogLocation.test.js`
- `docs/phase-7/phase-7.1b2-catalog-frontend-integration-report.md`

Phân trang offset có thể dịch chuyển nếu catalog đổi giữa các request. Wishlist đăng nhập chưa được kiểm thử ghi qua browser. Dừng chờ nghiệm thu trước Phase 7.1B.3.
