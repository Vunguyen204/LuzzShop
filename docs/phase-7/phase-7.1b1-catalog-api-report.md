# Phase 7.1B.1 — Catalog API & Query Foundation

**PASS** · 02/12/2026 · Branch `develop`, HEAD `eca539576a38b00bb20a8b9afc458e8b8adea691`. Đối chiếu phần catalog của [báo cáo Phase 7.1](phase-7.1-system-audit-feature-gap-report.md). Baseline Phase 6D.5 ghi nhận 134 sản phẩm đang bán, 342 biến thể và 25 Finder-ready. Hai số catalog đầu được xác nhận lại trong đợt kiểm thử này.

## API chính thức

`GET /api/products/catalog` là endpoint public trả kết quả phân trang mặc định. Tham số đều tùy chọn và mỗi tên chỉ được truyền một lần.

| Tham số | Giá trị |
|---|---|
| `page` | Số nguyên từ 1 đến 2147483647, mặc định 1 |
| `limit` | Số nguyên từ 1 đến 48, mặc định 12 |
| `search` | Từ khóa tối đa 120 ký tự sau trim và chuẩn hóa NFC. Bắt đầu bằng chữ, số hoặc dấu tổ hợp. Chuỗi rỗng và ký tự điều khiển bị từ chối. |
| `category`, `brand` | Một slug mỗi tham số. Tối đa 100 ký tự ASCII gồm chữ, số, gạch ngang hoặc gạch dưới. Ký tự đầu là chữ hoặc số. |
| `min_price`, `max_price` | Giá VND không âm, tối đa 10 chữ số phần nguyên và hai chữ số thập phân. Cả hai biên đều bao gồm. |
| `sale_only` | `true` chỉ lấy sản phẩm giảm giá. `false` hoặc bỏ qua giữ mọi sản phẩm đang bán. |
| `sort` | `relevance`, `newest`, `price_asc`, `price_desc`. Mặc định `relevance` khi có từ khóa, còn lại là `newest`. |

Ví dụ `GET /api/products/catalog?search=Scorpeus%20Pro%20IV&category=vot-pickleball&brand=Joola&limit=1`. Phản hồi dưới đây rút gọn các trường của sản phẩm.

```json
{
  "items": [
    {
      "product_id": 53,
      "product_name": "JOOLA Scorpeus Pro IV 16mm Pickleball Paddle",
      "sku": "JOO-300820",
      "price": "2232000.00",
      "old_price": "2400000.00",
      "created_at": "2026-11-30T18:15:05.000Z"
    }
  ],
  "page": 1,
  "limit": 1,
  "total_items": 2,
  "total_pages": 2
}
```

Mỗi item có các trường của list cũ và thêm `created_at`. API trả HTTP 400 cùng `code: "INVALID_CATALOG_QUERY"` và `field` khi tham số sai, trùng, không được hỗ trợ hoặc khoảng giá bị đảo. Slug đúng cú pháp nhưng không tồn tại và tìm kiếm không khớp đều trả HTTP 200 với `items: []`, `total_items: 0` và `total_pages: 0`. Trang hợp lệ vượt số trang cũng trả HTTP 200 và mảng rỗng, giữ nguyên tổng và số trang yêu cầu.

## Quy tắc truy vấn

- Áp dụng `products.status = 1` và toàn bộ bộ lọc trước khi đếm và phân trang. Danh mục khớp slug trực tiếp. Giá lọc và sắp xếp lấy từ `products.price`. Giảm giá khi `old_price > 0` và `old_price > price`, đúng quy tắc SaleOff.
- Tìm trên tên, SKU, hãng và danh mục. SKU hoặc tên khớp chính xác đứng đầu, tiếp theo là khớp cụm từ rồi đến số token khớp. Bỏ các từ dẫn như “tìm”, “xem”. Khi có token cụ thể, kết quả khớp theo token cần đủ các token cụ thể. Các từ chung như “vợt”, “pickleball” và “pro” bổ sung điểm. Khi truy vấn chỉ có từ chung, các từ đó vẫn được dùng để tìm.
- Mức độ liên quan sắp theo điểm, rồi ngày tạo. Mới nhất dùng `products.created_at DESC`. Cả bốn kiểu sắp xếp dùng `product_id DESC` để phân định khi bằng nhau. Giá và từ khóa được truyền qua tham số SQL. Mệnh đề sắp xếp lấy từ bảng ánh xạ cố định.
- Một câu SQL lấy tổng và ID của trang trên cùng snapshot. Tồn kho và số biến thể được tổng hợp theo từng ID của trang, nên một sản phẩm có nhiều biến thể vẫn chỉ xuất hiện một lần.
- MariaDB 11.5.2 dùng collation `utf8mb4_uca1400_ai_ci` cho các trường tên và SKU đã kiểm tra. “vợt” và “vot” cùng trả 64 kết quả và cùng thứ tự trên dữ liệu kiểm thử. “Tìm vợt Scorpeus Pro IV” và bản không dấu cùng trả hai mẫu đúng.

## Tương thích và kiểm thử

`GET /api/products`, `/search/:keyword`, `/category/:slug`, `/featured`, `/admin` và các route chi tiết giữ contract cũ. ProductPage hiện dùng list/search và lọc category ở client. SaleOff lấy list và tự áp dụng giảm giá. Home dùng featured, Admin dùng các route có phân quyền. Chatbot dùng repository riêng. Endpoint riêng cho phép Frontend chuyển sang response có metadata theo lịch của Phase 7.1B.2.

| Kiểm tra backend | Kết quả |
|---|---|
| Phân trang trên baseline | PASS. 11 trang đầu có 12 sản phẩm mỗi trang, trang 12 có 2. Toàn bộ thứ tự ID khớp SQL đối chứng, đủ 134 ID duy nhất. `limit=48` trả 48. |
| Search, danh mục, hãng, giá và giảm giá | PASS. Bộ lọc kết hợp trả đúng hai mẫu Scorpeus Pro IV. Kiểm tra biên giá bao gồm, kết hợp sai hãng, không khớp biên giá và chế độ giảm giá theo SQL đối chứng. |
| Sort và visibility | PASS. Hai thứ tự giá khớp SQL đối chứng. Đổi ngày tạo một sản phẩm trên clone đưa sản phẩm đó lên đầu. Tắt ID 52 trên clone loại sản phẩm khỏi kết quả và tổng. |
| Relevance và tiếng Việt | PASS. Kiểm tra tên/SKU khớp chính xác, nhiều token, tên hãng và hai biến thể có dấu/không dấu. |
| Lỗi và kết quả rỗng | PASS. 11 truy vấn sai trả 400. Từ khóa không khớp và trang vượt giới hạn trả đúng metadata. |
| Contract cũ | PASS. List trả mảng 134 sản phẩm, featured trả mảng 8 phần tử, search/category tiếp tục trả mảng và Admin từ chối request thiếu xác thực. |
| Kiểm tra cú pháp và diff | PASS. `node --check` cho hai tệp JS và `git diff --check`. Backend hiện không khai báo script lint. |

Smoke HTTP chạy qua ứng dụng Express thật trên clone bốn bảng catalog. Harness cũ yêu cầu đúng 17 bảng, trong khi schema hiện có 22 bảng, nên lượt này dùng clone riêng từ `products`, `product_variants`, `categories` và `brands`. Hai thay đổi fixture chỉ chạy trên clone và clone đã được dọn. `EXPLAIN` chỉ đọc trên database chính cho thấy list và search kết hợp quét bảng sản phẩm cho bước đếm/chọn trang. Các truy vấn tổng hợp biến thể dùng index `product_id`. Quy mô 134 sản phẩm chưa có bằng chứng cần thêm index.

## Handoff Phase 7.1B.2

ProductPage có thể dùng cùng endpoint cho list, danh mục và tìm kiếm. SaleOff truyền `sale_only=true`. Frontend dùng `total_items` cho bộ đếm, `total_pages` cho điều hướng và đưa trang về 1 khi điều kiện lọc hoặc sort đổi. Contract hiện hỗ trợ một slug danh mục và một slug thương hiệu mỗi request. UI hiện có đa chọn, nên Phase 7.1B.2 cần chốt cách giữ hành vi đó trước khi chuyển consumer. Phân trang theo offset có thể dịch chuyển nếu catalog thay đổi giữa hai request. Tìm kiếm token theo chuỗi con chưa hỗ trợ sửa lỗi chính tả hoặc tách từ theo ngôn ngữ.

Tệp thay đổi trong phase này:

- `Backend/routes/productRoutes.js`
- `Backend/services/catalogQuery.js`
- `docs/phase-7/phase-7.1b1-catalog-api-report.md`

Dừng chờ nghiệm thu trước Phase 7.1B.2.
