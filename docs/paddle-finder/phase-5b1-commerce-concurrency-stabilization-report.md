# LuzzShop — Phase 5B.1 Commerce Concurrency Stabilization

Ngày thực hiện: 25/11/2026. Môi trường kiểm thử dùng database clone độc lập do test tạo và tự xóa. Không ghi `luzzshop`, không migration/schema change, không thay đổi Paddle Finder.

## 1. Kết luận

**GO — Ready for Phase 5C.**

Root cause đã được tái hiện và sửa tại lock ordering của transaction Checkout. Stress test case lỗi đạt 30/30 PASS sau sửa; full Backend suite đạt 39/39 PASS trong 5 lượt liên tiếp.

## 2. Root cause và bằng chứng tái hiện

Luồng cũ thực hiện:

1. `BEGIN`.
2. `SELECT orders WHERE checkout_token=? FOR UPDATE` với token mới chưa tồn tại.
3. `SELECT product_variants ... FOR UPDATE`.
4. `INSERT orders` chứa checkout token.

Ở isolation mặc định InnoDB/MariaDB, locking read token chưa tồn tại tạo gap/next-key lock trên unique index `checkout_token`. Hai checkout đồng thời với hai token khác nhau có thể cùng giữ gap lock, sau đó tranh row lock variant và cần insert vào vùng index đang bị transaction còn lại giữ. MariaDB chọn một transaction làm deadlock victim.

Tái hiện trước sửa, 30 database clone độc lập:

- 30/30 FAIL.
- HTTP: `[200, 500]`, thay vì `[200, 400]`.
- MariaDB: `ER_LOCK_DEADLOCK`.
- errno: `1213`.
- SQLSTATE: `40001`.
- Transaction thua cuộc được rollback; transaction thắng commit.
- Stock cuối: 0, không âm.
- Một order detail cho variant cạnh tranh; không oversell, nhưng error mapping không phản ánh kết quả nghiệp vụ hết hàng.

Vì lỗi được tái hiện ổn định với mã database cụ thể, đây không phải lỗi assertion, cleanup hoặc xung đột ngẫu nhiên giữa test suites.

## 3. Giải pháp

Thay đổi tối thiểu trong transaction tạo đơn:

1. Pre-check checkout token dùng consistent read, không khóa gap.
2. Chuẩn hóa item và sort theo `variant_id` tăng dần trước khi lấy row locks.
3. Khóa toàn bộ variants theo cùng một thứ tự bằng `FOR UPDATE`.
4. Sau khi giữ inventory locks, re-check checkout token bằng `FOR UPDATE`.
5. Chỉ sau re-check mới validate availability/stock, tính giá, insert order/details và giảm stock.

Re-check thứ hai là current locking read, nên thấy order vừa được transaction cùng token commit dù transaction hiện tại đang ở `REPEATABLE READ`. Kết quả:

- Hai token khác nhau tranh một sản phẩm: request thứ hai chờ row lock, sau đó thấy stock 0 và nhận HTTP 400 với thông báo `... không đủ tồn kho`.
- Cùng một checkout token: request thứ hai trả HTTP 200, `duplicate: true`, cùng `order_id`; không trừ stock lần hai.
- Hai cart có thứ tự items đảo ngược: cả hai khóa variants theo cùng thứ tự, tránh vòng A→B/B→A.

Không thêm blind retry. Nếu còn deadlock/lock timeout ngoài topology đã xử lý, transaction rollback và lỗi database thực vẫn là HTTP 500; server log chỉ `code`, `errno`, `sqlState`, không log SQL, payload hay credential. `ER_DUP_ENTRY` của checkout token vẫn chỉ được chuyển thành idempotent success khi truy vấn xác nhận order thực sự tồn tại.

## 4. Transaction và data integrity

Các invariant được xác minh trên clone:

- Một variant stock=1 với hai token: một 200, một 400; stock cuối 0.
- Không có stock âm.
- Chỉ một order và một order detail tương ứng được commit.
- Transaction thất bại rollback toàn bộ; không có order detail mồ côi.
- Hai request cùng token: một order, một detail, stock chỉ giảm một lần.
- Opposite item order: một order gồm đúng hai details; request còn lại 400; hai stocks về 0, không deadlock.
- Guest COD, authenticated COD, database price, cancel/restock, Admin Orders và terminal status đều PASS.

Checkout không commit trước khi order, details và stock update hoàn tất. Response chỉ được gửi sau `commit()` thành công.

## 5. Files thay đổi

- `Backend/routes/orderRoutes.js`
  - deterministic variant lock ordering;
  - non-locking token pre-check;
  - token current-read re-check sau inventory locks;
  - sanitized database error diagnostics.
- `Backend/test/order.integration.test.js`
  - regression concurrent same-token idempotency;
  - regression opposite item lock order;
  - integrity assertions cho stock/order/details.

Không sửa config pool, schema, migrations, Finder scoring/ranking hoặc Frontend.

## 6. Kết quả kiểm thử

### Stress case trước/sau

| Giai đoạn | Số lần | PASS | FAIL | Deadlock 1213 |
|---|---:|---:|---:|---:|
| Trước sửa | 30 | 0 | 30 | 30 |
| Sau sửa | 30 | 30 | 0 | 0 |

Mỗi lượt tạo clone riêng, chạy case concurrency, kiểm tra stock và order details, sau đó xóa đúng clone do lượt test tạo.

### Commerce regression

`order.integration.test.js`: **11/11 PASS**:

- guest COD;
- sequential và concurrent idempotency;
- validation/authentication;
- authenticated COD;
- one-unit oversell protection;
- deterministic multi-item locks;
- cancel/restock;
- Admin Orders/status;
- terminal statuses;
- rate limiting.

### Full Backend suite — 5 lượt liên tiếp

| Lượt | Kết quả | Thời gian |
|---:|---|---:|
| 1 | 39/39 PASS | 2716 ms |
| 2 | 39/39 PASS | 2866 ms |
| 3 | 39/39 PASS | 2862 ms |
| 4 | 39/39 PASS | 2915 ms |
| 5 | 39/39 PASS | 2918 ms |

Trong đó Finder unit 11/11, golden scenarios 6/6, Paddle Specs/Finder clone integration 11/11 và commerce 11/11 đều được chạy ở mỗi lượt.

## 7. Production compatibility và rủi ro còn lại

- Không cần migration; production đã có unique checkout token từ migration 003.
- Không thay API request/response thành công hiện hành.
- HTTP 400 chỉ dành cho validation/business availability; không đổi mọi lỗi DB thành 400.
- Pool vẫn giữ connectionLimit=10; không cần thay đổi để sửa lỗi.
- Sort item chỉ thay thứ tự xử lý nội bộ, không làm thay đổi tổng tiền hay nội dung order details.
- Chưa thực hiện load test quy mô production hoặc chaos test kill connection giữa commit/response.
- Các transaction khác trong tương lai phải tuân thủ lock order nhất quán khi đồng thời khóa order và inventory.

Không commit/push và không triển khai production trong phase này.
