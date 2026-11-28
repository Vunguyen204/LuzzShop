# LuzzShop — Phase 5D.1C.0 Chatbot Business Requirements

## 1. Nguyên tắc chung

Chatbot là trợ lý đọc dữ liệu, không phải tác nhân giao dịch. Giá/tồn kho/spec/rank phải lấy lại từ Backend; không tra cứu đơn cá nhân, không thanh toán, không ghi database và không tự suy thông tin thiếu.

## 2. Use cases CB01–CB11

| ID | Actor/precondition | Input và main flow | Nguồn/validation/output | Alternative/failure/security |
|---|---|---|---|---|
| CB01 Chào hỏi | Khách bất kỳ | Greeting → Backend deterministic reply/suggestions | Template versioned | Không cần LLM; rate limit vẫn áp dụng |
| CB02 Tìm sản phẩm | Khách, catalog khả dụng | Router trích brand/category/keyword/budget → whitelist validate → Product Service | Products/brands/categories; cards + URL slug | Mơ hồ hỏi lại; tối đa 5 cards; không SQL tự do |
| CB03 Giá/tồn kho | Đã nhận diện sản phẩm | Resolve product → query current price/active variants | Product/variants; timestamp và cards | Nhiều match phải clarify; không dùng history value cũ |
| CB04 Giải thích spec | Paddle có VERIFIED spec | Build FACT/GENERAL_EXPLANATION claims | Paddle Specs + VERIFIED sources | NULL → “Chưa có dữ liệu”; không ước tính |
| CB05 So sánh | 2–3 product được resolve | Fetch snapshot đồng thời → catalog differences/limitations | Catalog + specs + stock/price | Không đủ evidence → partial comparison; không score mới |
| CB06 Chọn vợt | Có/thu thập đủ input Finder | Hỏi thiếu tiêu chí → validate contract → Recommendation Engine | Finder response/fingerprint | Không tự điền; no candidate dùng Finder fallback |
| CB07 Giải thích Finder | Có answers + fingerprint | Backend recompute → compare fingerprint → claim selection/render | Recommendation Engine | Drift → yêu cầu chạy lại; AI không đổi cards |
| CB08 Multi-turn giới hạn | Session hợp lệ | Dùng state intents/entities/opaque IDs đã xác thực | Server session TTL | Hết TTL/restart → reset rõ ràng; không tin facts client |
| CB09 Kiến thức Pickleball | Corpus được duyệt | Retrieve đoạn versioned → claims/citations → render | Tài liệu chính thức/đáng tin đã nhập | Chưa có corpus → out-of-scope; không web browsing tự do |
| CB10 Chính sách shop | Policy document được duyệt | Resolve policy intent → exact versioned excerpt/summary | Nội dung chính thức LuzzShop | Không có tài liệu → hướng liên hệ; không bịa |
| CB11 Điều hướng | Product/menu đã xác thực | Backend tạo route từ slug allow-list | Catalog/Menu API | Không cho model tạo URL; chỉ internal route |

Mọi output phải là plain text/structured data; Frontend escape mặc định và không render HTML từ model.

## 3. Intent router

Các intent v1: `GREETING`, `PRODUCT_SEARCH`, `PRODUCT_PRICE`, `PRODUCT_AVAILABILITY`, `PRODUCT_DETAIL`, `PRODUCT_COMPARISON`, `SPEC_EXPLANATION`, `PADDLE_RECOMMENDATION`, `FINDER_RESULT_EXPLANATION`, `PICKLEBALL_KNOWLEDGE`, `STORE_POLICY`, `CLARIFICATION`, `OUT_OF_SCOPE`.

Deterministic-first:

- GREETING, giá/tồn kho/detail/navigation sau khi product được resolve: Backend trực tiếp.
- Recommendation: Recommendation Engine trực tiếp sau khi đủ contract.
- LLM chỉ dùng cho intent/entity selection khi heuristic không đủ, lựa chọn claim và diễn đạt từ claim.
- Knowledge/policy chỉ dùng nếu corpus/version/evidence tồn tại.

## 4. Product context

Luồng chuẩn: question → deterministic/LLM intent → filter schema → Backend validation → repository/service parameterized query → authoritative snapshot → claim catalog → optional provider → output validator → renderer.

Filter whitelist: keyword ≤100 ký tự, brand/category slug tồn tại, min/max price hợp lệ, in-stock boolean, product IDs tối đa 5. Không truyền SQL/operator/column từ model.

Truy vấn SQL/catalog hiện tại đủ cho MVP nhỏ; chưa cần vector database. Chỉ cân nhắc vector search khi corpus kiến thức/policy lớn và lexical retrieval đo được không đạt.

## 5. Finder conversation

Chatbot giữ draft answers dưới dạng enum/number đã validate. Mỗi giá trị phải do người dùng nói rõ hoặc xác nhận; trạng thái phân biệt `UNKNOWN`, `PROPOSED`, `CONFIRMED`. Chỉ `CONFIRMED` đi vào Finder. Khi nhận context từ results page, client gửi answers + fingerprint; Backend tái tính như Advisor hiện tại.

## 6. Phi chức năng

- Tiếng Việt có dấu/không dấu/typo; mobile-first; không chặn commerce.
- P95/deadline chỉ chốt sau benchmark; tổng deadline đề xuất ban đầu 12 giây.
- Anonymous use được rate limit; không yêu cầu login; không lưu lâu dài.
- Không gửi PII, cart/order/payment hoặc auth token tới model.
