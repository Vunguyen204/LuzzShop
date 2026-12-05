# Phase 7.3A.1A — Product Gallery Data & Backend

**Trạng thái hiện tại: DEFERRED theo Phase 7.3A.1R.** Backend từng PASS trên MariaDB cách ly, gồm migration 009 UP/DOWN. Product Gallery được tạm hoãn vì catalog hiện chỉ có một ảnh mỗi sản phẩm và dự án ưu tiên các nghiệp vụ khác.

## Điều chỉnh phạm vi 7.3A.1R

- Đã loại bỏ migration 009 UP/DOWN, route, service và test tích hợp riêng của Gallery. Đã gỡ mount route, truy vấn Gallery, nhánh dự phòng migration và trường `gallery` khỏi Product Detail. Hai phản hồi lỗi an toàn của truy vấn chi tiết và biến thể được giữ vì độc lập với Gallery.
- Đối chiếu metadata chỉ đọc trên database chính cho thấy không có bảng `product_gallery_images`. Migration 009 chỉ từng chạy trên môi trường cách ly. Không chạy DOWN trên database chính.
- Ảnh đại diện, ảnh biến thể, thumbnail, lightbox và fallback hiện có giữ nguyên. Không xóa ảnh hay sửa dữ liệu catalog. SHA-256 của các route và test hotfix A1/A5 khớp trước và sau khi gỡ Gallery.
- 7/7 test có trọng tâm cho ảnh Product Detail, fallback và thông số kỹ thuật đạt. Kiểm tra cú pháp `productRoutes.js` và `git diff --check` đạt. Không chạy full regression, commit hoặc push.

Dừng chờ phê duyệt trước Phase 7.3A.2. Các mục bên dưới lưu lại thiết kế và kết quả kiểm thử lịch sử của 7.3A.1A.

## Schema và migration

Schema đã đối chiếu bằng `SHOW CREATE TABLE product_images` ở lượt đánh giá trước. Bảng cũ bắt buộc ảnh thuộc biến thể và xóa dây chuyền theo biến thể. Migration `009_create_product_gallery_images` tạo bảng riêng có PK `image_id`, FK `product_id` đến `products`, đường dẫn, thứ tự và thời điểm tạo. Index `(product_id, sort_order, image_id)` hỗ trợ đọc ổn định. Xóa sản phẩm chỉ cascade bản ghi gallery. UP/DOWN giữ nguyên DDL và dữ liệu bảng cũ, không backfill ảnh.

## API

Các route dưới đây có tiền tố `/api/products`.

| Endpoint | Hợp đồng |
| --- | --- |
| `GET /:id/gallery` | Công khai, trả `{ gallery }` theo `sort_order, image_id`. Sản phẩm tắt hoặc không tồn tại trả 404. |
| `POST /:id/gallery` | Admin, multipart lặp trường `images`, trả 201 và `{ gallery }`. Tối đa 8 ảnh bổ sung. JPG, PNG, WebP tĩnh, tối đa 5 MiB mỗi ảnh. Vượt sức chứa còn lại trả 409, vượt dung lượng trả 413, nội dung sai trả 422. |
| `PUT /:id/gallery/order` | Admin, nhận `{ image_ids: [...] }` chứa đúng toàn bộ ID ảnh theo thứ tự mới. Danh sách thiếu, trùng hoặc chứa ảnh sản phẩm khác trả 400. |
| `DELETE /:id/gallery/:imageId` | Admin, trả 204 khi xóa liên kết thành công. Ảnh không thuộc sản phẩm trả 404. |

Chi tiết sản phẩm công khai theo ID/slug và chi tiết Admin bổ sung mảng `gallery`. Admin đọc được gallery của sản phẩm đang tắt qua route chi tiết Admin. Khi chưa có bảng migration 009, các route chi tiết hiện hành tiếp tục trả dữ liệu với `gallery: []`. API gallery chuyên biệt cần migration.

Luồng ghi khóa dòng sản phẩm trước khi đọc số ảnh hoặc sửa thứ tự. Upload tái sử dụng kiểm nội dung ảnh, chuẩn hóa và kiểm thư mục của `productImage`, dùng tên UUID và mở tệp độc quyền. Nếu rollback được xác nhận trước commit, các tệp mới của yêu cầu thất bại được dọn. Nếu commit hoặc rollback chưa rõ kết quả, giữ tệp để đối soát. Xóa liên kết, xóa sản phẩm và DOWN không xóa tệp vật lý. Việc thu gom tệp mồ côi cần cơ chế đối soát riêng. Lỗi API trả thông điệp an toàn.

## Tệp thay đổi

- `Database/migrations/009_create_product_gallery_images.{up,down}.sql`
- `Backend/services/productGallery.js`, `Backend/routes/productGalleryRoutes.js`, `Backend/routes/productRoutes.js`
- `Backend/test/productGallery.integration.test.js` và báo cáo này.

## Kiểm thử

**PASS** `node --test test/productGallery.integration.test.js` với `LUZZ_GALLERY_TEST_PORT` và `LUZZ_GALLERY_TEST_SCHEMA` trỏ MariaDB tạm trên loopback. Suite chạy một ca tích hợp gồm các nhóm assertion bên dưới. Không dùng database chính.

| Kiểm tra | Kết quả |
| --- | --- |
| Migration và dữ liệu cũ | UP tạo đúng FK/index và gallery rỗng. So sánh DDL và hàng dữ liệu của `products`, `product_variants`, `product_images` trước/sau UP và trước/sau DOWN. Chi tiết hoạt động cả khi chưa có bảng gallery. |
| Đọc và ghi | Gallery rỗng và có ảnh đọc đúng. Thêm được bộ JPG/PNG/WebP. Đảo thứ tự phản ánh ở chi tiết công khai và Admin. Route công khai ẩn sản phẩm tắt. |
| Validation và phân quyền | Chặn khách/người dùng thường ghi, ID không tồn tại, ảnh sai nội dung, sai đuôi, tên chứa đường dẫn, quá dung lượng, quá số lượng và thao tác với ảnh sản phẩm khác. |
| Đồng thời và lỗi một phần | Hai POST cạnh tranh khi còn năm chỗ trả một 201 và một 409. Tổng cuối là 8. Lỗi DB ở lần chèn thứ hai rollback toàn bộ và dọn tệp mới. Lỗi thư mục không hợp lệ không để lại bản ghi. 500 không chứa chi tiết DB. |
| Ảnh dùng chung | Gỡ liên kết vẫn giữ nguyên tệp được ảnh cũ và gallery sản phẩm khác tham chiếu. Cascade khi xóa sản phẩm không làm mất tệp còn dùng làm ảnh đại diện. Response chi tiết giữ URL ảnh đại diện và biến thể. |

`publicPaddleSpecs.test.js` đạt 3/3 ca hồi quy. `git diff --check` đạt. Không đổi frontend, bulk import hoặc các hotfix 7.3.0A/B. Không áp dụng migration lên database chính, không commit hoặc push.
