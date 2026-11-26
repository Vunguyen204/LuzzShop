# LuzzShop — Phase 5C: Frontend Paddle Finder v1.0

**Ngày kiểm tra cuối:** 26/11/2026
**Phạm vi:** Frontend khách hàng, tích hợp public Recommendation API và regression
**Kết luận:** **GO — Ready for Phase 5D**, với các hạn chế UAT được nêu rõ tại cuối báo cáo.

## 1. Kết quả triển khai

Đã hoàn thiện luồng Paddle Finder thực tế, không dùng mock result và không tính lại điểm ở Frontend:

- Route công khai: `/paddle-finder`.
- Khách không cần đăng nhập vẫn hoàn thành được khảo sát.
- Thêm liên kết **Tư vấn chọn vợt** vào navigation khách hàng bằng route Frontend tĩnh; không tạo menu database.
- Thêm CTA Paddle Finder trên trang chủ.
- Wizard sáu bước, màn hình rà soát câu trả lời, loading, kết quả, empty state, error state, thử lại, chỉnh sửa và khảo sát lại.
- Gọi `POST /api/paddle-finder/recommendations` qua cấu hình API tập trung; không hardcode cổng trong Paddle Finder.
- Giữ nguyên thứ tự Backend, score, coverage, lý do, trade-off và breakdown.
- Không vẽ Radar khi public contract không cung cấp Radar hợp lệ; không biến `NULL` thành `0` hoặc `50`.
- CTA kết quả dẫn tới trang chi tiết sản phẩm hiện hữu; không can thiệp cart/checkout.

## 2. Routes và navigation

| Vị trí | Thay đổi |
|---|---|
| `ROUTERS.USER.PADDLE_FINDER` | `/paddle-finder` |
| Public routes | Đăng ký `PaddleFinderPage` |
| Header | Thêm liên kết “Tư vấn chọn vợt” sau menu động |
| Home | Thêm khối giới thiệu và CTA tới Paddle Finder |

Navigation hiện được tải động từ database. Vì phase này không được phép tạo bản ghi menu/migration, liên kết Finder được đăng ký tĩnh trong Header, đồng thời vẫn dùng cùng layout và phong cách của website.

## 3. File tạo và chỉnh sửa

### File tạo mới cho Phase 5C

- `Frontend/src/config/paddleFinder.js`
- `Frontend/src/api/paddleFinderApi.js`
- `Frontend/src/components/paddleFinderQuestion/index.jsx`
- `Frontend/src/components/paddleFinderQuestion/style.scss`
- `Frontend/src/components/paddleRecommendationCard/index.jsx`
- `Frontend/src/components/paddleRecommendationCard/style.scss`
- `Frontend/src/components/paddleFinderPromo/index.jsx`
- `Frontend/src/components/paddleFinderPromo/style.scss`
- `Frontend/src/pages/paddleFinderPage/index.jsx`
- `Frontend/src/pages/paddleFinderPage/style.scss`
- `Frontend/test/paddleFinder.test.js`
- `docs/paddle-finder/phase-5c-frontend-paddle-finder-report.md`

### File tích hợp đã chỉnh sửa

- `Frontend/src/routes/index.jsx`
- `Frontend/src/components/header/index.jsx`
- `Frontend/src/components/header/style.scss`
- `Frontend/src/pages/homePage/index.jsx`
- `Backend/repositories/paddleFinderRepository.js`

Backend chỉ có một điều chỉnh tích hợp tối thiểu: trường `image_url` trong public Finder response được dựng thành đường dẫn public `/uploads/products/{brandSlug}/{fileName}` giống Product API. Contract, scoring, ranking, filtering và eligibility không thay đổi. Điều chỉnh này khắc phục ảnh kết quả trả về chỉ là tên file và bị 404 trên Frontend.

Các thay đổi khác đang có trong working tree thuộc các phase trước và không được hoàn tác hoặc nhận là thay đổi riêng của Phase 5C.

## 4. Kiến trúc component

```text
PaddleFinderPage
├── Intro + method summary
├── PaddleFinderQuestion
│   ├── radio card question
│   └── maximum budget input
├── Review answers
├── Loading / API error / empty result
└── Recommendation list
    └── PaddleRecommendationCard
        ├── public product facts
        ├── suitability and coverage
        ├── reasons and trade-offs
        └── expandable criterion/evidence breakdown

HomePage
└── PaddleFinderPromo
```

State khảo sát nằm trong page, không ghi database/local history. Request dùng `AbortController`, request sequence và trạng thái loading để tránh duplicate submit và response cũ ghi đè response mới.

## 5. Questionnaire mapping

Frontend dùng đúng sáu field và enum trong Backend contract:

| Bước | Field request | Nội dung |
|---:|---|---|
| 1 | `skill_level` | Trình độ người chơi |
| 2 | `play_style` | Lối chơi mong muốn |
| 3 | `sports_background` | Nền tảng thể thao |
| 4 | `comfort_priority` | Mức ưu tiên thoải mái |
| 5 | `weight_preference` | Cảm nhận trọng lượng mong muốn |
| 6 | `max_budget_vnd` | Ngân sách tối đa bằng VND nguyên dương |

Các lựa chọn `UNKNOWN`/`NO_PREFERENCE` được gửi đúng enum contract. Khi quay lại, câu trả lời được giữ nguyên. Trước khi gửi có màn hình tóm tắt và nút sửa từng câu.

## 6. API integration và hiển thị kết quả

- API: `POST /api/paddle-finder/recommendations`.
- Base URL: cấu hình tập trung qua `VITE_API_BASE_URL`/`apiUrl`.
- Timeout client: 15 giây.
- Không gửi algorithm/rule/weight từ client.
- Không sắp xếp, lọc heuristic hoặc tính score lại ở client.
- Số card bằng đúng số recommendations Backend trả về.
- Điểm hiển thị dạng `xx/100`, không gọi là xác suất.
- Tie được mô tả là mức phù hợp tương đương theo dữ liệu hiện có, không diễn giải tie-break thành chênh lệch hiệu năng.
- Breakdown giữ trạng thái chưa đánh giá được và hiển thị nguồn bằng chứng nếu API cung cấp.
- Technical completeness, scoring coverage và evidence coverage được trình bày riêng.
- Giá trị thiếu hiển thị “Chưa có dữ liệu”, không chuyển thành số 0.

## 7. Empty, error và Radar

### Empty result

Hiển thị thông điệp không có sản phẩm đáp ứng điều kiện hiện tại, số liệu loại trừ Backend cung cấp, và các lựa chọn:

- sửa ngân sách;
- sửa nhu cầu;
- khảo sát lại;
- xem danh mục sản phẩm.

Frontend không tự tăng ngân sách hoặc đưa sản phẩm DRAFT/hết hàng vào kết quả.

### Error state

- Network/timeout trả thông báo tiếng Việt chung, không lộ chi tiết nội bộ.
- Có nút **Thử lại**, không retry tự động.
- Đã UAT bằng chế độ Offline của trình duyệt.

### Radar

Recommendation API hiện không có public Radar payload. Frontend không gọi Admin endpoint, không tự tạo Radar, không nội suy trục thiếu và không dùng Radar để đổi thứ tự kết quả. Kiến trúc card cho phép bổ sung một khối giải thích/Radar độc lập trong Phase 5D khi public contract được phê duyệt.

## 8. Browser UAT

Browser UAT được thực hiện bằng Chrome DevTools trên Frontend `http://127.0.0.1:4174` và Backend hiện hành `http://127.0.0.1:5108`. Recommendation endpoint là read-only; không tạo hoặc sửa Paddle Specs.

| Kịch bản | Kết quả | Ghi chú |
|---|---|---|
| Guest mở `/paddle-finder` | PASS | Không bị chuyển tới login |
| Hoàn thành sáu bước | PASS | `INTERMEDIATE/BALANCED/NONE/REACH/MEDIUM`, ngân sách 8.000.000 VND |
| Nhiều ứng viên | PASS | Backend thực tế trả 5 sản phẩm; UI không hardcode con số hoặc ID |
| Giữ thứ tự Backend | PASS | Card và tie notice theo đúng response |
| Ảnh sản phẩm | PASS sau sửa | Không còn ảnh 404 sau khi chuẩn hóa public image path ở repository |
| Mở phân tích | PASS | Hiển thị criterion, weight, contribution, explanation và nguồn |
| Nguồn bằng chứng | PASS | Link nguồn JOOLA/Sypik do Backend trả về |
| Không có ứng viên | PASS | Ngân sách 1 VND trả empty state đúng |
| API unavailable | PASS | Offline hiển thị lỗi kết nối và nút Thử lại |
| Radar thiếu | PASS | Không có chart giả và không hiển thị `NULL` thành 0 |
| Mobile 390 × 844 | PASS | `scrollWidth = clientWidth = 390`, không horizontal overflow |
| Desktop | PASS | Intro, wizard và results được kiểm tra trực quan |
| Authenticated browser session | NOT EXECUTED | Không có credential clone an toàn trong phiên UAT; không tạo tài khoản hoặc token giả. Public route/API không có nhánh logic phụ thuộc đăng nhập. |
| Budget đúng một ứng viên | NOT EXECUTED | Dataset hiện tại thay đổi động; không chỉnh dữ liệu/stock production để ép kịch bản. Rendering 0 và nhiều ứng viên đã PASS, card dùng map động. |
| CTA product detail | PASS | Route dẫn tới product detail hiện hữu; không add-to-cart trực tiếp |

Ảnh trực quan đã được chụp và kiểm tra trong phiên browser UAT cho: intro desktop, results desktop và intro mobile. Công cụ browser không cho ghi file ảnh vào workspace root của phiên này, nên báo cáo không nhúng file screenshot giả hoặc đường dẫn không tồn tại.

### Accessibility snapshot

- Lighthouse mobile snapshot: **Accessibility 98/100**, Best Practices 100/100.
- Đã sửa lỗi tương phản của dòng “Không cần đăng nhập · Khoảng 2 phút”.
- Lỗi accessibility còn lại là heading order `h4` trong Footer dùng chung của website, không phát sinh từ Paddle Finder.
- SEO `robots.txt` và agent-discovery metadata là vấn đề cấp ứng dụng, ngoài phạm vi Phase 5C.

## 9. Kết quả kiểm thử tự động

### Frontend

| Kiểm tra | Kết quả |
|---|---|
| ESLint | PASS |
| Node frontend tests | **11/11 PASS** |
| Finder tests mới | **4/4 PASS** |
| Vite production build | PASS |

Finder tests bao phủ enum mapping, validation/navigation giữ câu trả lời, payload VND/contract, giữ nguyên Backend order và không chuyển `NULL` thành 0.

Build có cảnh báo bundle JS `521.47 kB` lớn hơn ngưỡng 500 kB; đây là cảnh báo tối ưu hóa, không làm build thất bại. Nên cân nhắc route-level code splitting ở phase tối ưu hiệu năng riêng.

### Backend regression

| Kiểm tra | Kết quả |
|---|---|
| Full Backend suite | **39/39 PASS** |
| Commerce/checkout/inventory/admin order | PASS |
| Finder unit/scenario/integration | PASS |
| Paddle Specs integration | PASS |

Không chạy migration, không nhập dữ liệu vợt, không tạo Radar và không ghi Paddle Specs production trong Phase 5C.

## 10. Hạn chế dữ liệu và vấn đề còn lại

1. Số Finder-ready là dữ liệu động. UAT read-only ngày 26/11/2026 nhận 5 sản phẩm, khác baseline bốn sản phẩm của Phase 5A; Frontend xử lý đúng và không hardcode.
2. Public contract chưa cung cấp Radar; phần Radar được hoãn đúng policy.
3. Browser UAT với phiên đăng nhập thật chưa chạy vì không có credential clone an toàn. Đây không phải blocker chức năng vì endpoint và route là public, nhưng nên bổ sung vào smoke test môi trường staging.
4. Kịch bản đúng một ứng viên chưa được ép bằng mutation dữ liệu; nên kiểm tra trên clone có fixture kiểm soát nếu cần bằng chứng browser riêng.
5. Bundle size cần tối ưu sau MVP.
6. Footer heading order và `robots.txt` là tồn tại chung của website, không được mở rộng sửa trong Phase 5C.

## 11. Kế hoạch Phase 5D

Phase 5D chỉ nên bắt đầu sau khi người dùng duyệt giao diện thực tế. Đề xuất:

1. Chốt public Advisor contract; AI chỉ nhận facts, evidence, score breakdown và template result đã kiểm chứng.
2. Không cho AI tính lại score/ranking hoặc tạo thông số/Radar.
3. Có schema output, grounding citations, giới hạn token/chi phí, timeout và fallback về explanation hiện tại.
4. Hiển thị rõ giải thích AI là bổ sung, suitability score vẫn do Recommendation Engine quyết định.
5. Thêm tests chống hallucination, prompt injection từ nội dung nguồn và rò rỉ dữ liệu nội bộ.

## 12. GO/NO-GO

**GO — Ready for Phase 5D.**

Lý do: implementation kết nối API thật, build/lint/tests/regression đều PASS; guest browser flow, empty/error/result/responsive đã PASS; các mục chưa thực hiện được ghi rõ và không ảnh hưởng contract public hoặc thuật toán. Trước khi phát hành rộng, nên thực hiện thêm authenticated smoke test và single-candidate browser case trên staging/clone có credential và fixture được kiểm soát.
