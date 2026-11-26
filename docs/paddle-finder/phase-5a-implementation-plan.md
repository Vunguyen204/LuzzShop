# Phase 5A — Implementation Plan cho Phase 5B

## 1. Phạm vi Phase 5B đề xuất

Xây Backend Recommendation Engine thuần rule, public API và automated tests. Không migration, không lưu lịch sử, không AI, không sửa cart/checkout/order/inventory. Frontend Finder nên là Phase 5C sau khi API được duyệt.

## 2. Cấu trúc Backend

```text
Backend/
  config/paddleFinderRules.js          # immutable versioned thresholds/weights
  validators/paddleFinderValidator.js  # request enum/budget/topK
  repositories/paddleFinderRepository.js
  services/paddleFinderService.js      # orchestration
  services/paddleScoringService.js     # pure normalize/score/rank
  services/paddleExplanationService.js # deterministic Vietnamese templates
  controllers/paddleFinderController.js
  routes/paddleFinderRoutes.js
  test/paddleFinder.unit.test.js
  test/paddleFinder.integration.test.js
```

Sửa tối thiểu `Backend/server.js` để đăng ký `/api/paddle-finder`; có thể tái sử dụng `paddleQualityService` nhưng không thay đổi policy hiện hành.

## 3. Trách nhiệm module

- Rules config: algorithm/rule version, bands, profiles, coverage gate; freeze object.
- Validator: reject unknown, normalize defaults, không cho client gửi weights.
- Repository: parameterized read-only queries; lấy snapshot products/specs/sources/variants; tránh N+1.
- Scoring: pure functions, không DB/HTTP, stable sort.
- Explanation: chỉ template từ activated rules/facts/source mapping.
- Service: hard filters, quality evaluation, scoring, exclusion summary, topK.
- Controller: public-safe errors, request ID; không lộ SQL/stack.

## 4. Query và consistency

Đề xuất transaction read-only nhất quán (`READ ONLY`, isolation phù hợp) hoặc tối thiểu lấy candidate facts/sources/variants trong cùng connection ngắn. Không lock rows và không cache stock dài hạn. Tại response time phải dùng variant status/stock hiện hành.

Price hiện ở `products.price`; repository contract ghi rõ, không tìm variant price không tồn tại.

## 5. Test plan

### Unit

- Enum/default/budget/topK/unknown field.
- Representative weight average-only, range-only, both, invalid range, NULL.
- Band boundaries 225/235 g; 188/200 width; 410/415 length; 135/140 handle.
- Precedence và suppressed rules.
- Atomic criteria không double count.
- Missing contribution bằng 0 để không hưởng lợi do thiếu fact; coverage quanh ngưỡng 65/70/85%.
- Clamp/rounding; deterministic tie-break.
- Radar/material/core không ảnh hưởng score.
- Vietnamese explanation không đưa claim ngoài facts.

### Integration trên DB clone

- Public guest và optional authenticated request cùng result.
- DRAFT/REJECTED/IN_REVIEW bị loại.
- VERIFIED nhưng evidence <100 hoặc not eligible bị loại.
- Product/variant inactive, stock 0, budget thấp.
- Nhiều variants chỉ trả variant active còn stock; một product một result.
- Product 7/18/20/21 snapshot expected.
- SQL/API error sanitized; no writes before/after counts/checksums.
- Rate limit và malformed JSON.

### Golden scenarios

Mã hóa S1–S15 từ simulation thành fixtures. Real snapshot assertions chỉ kiểm tra invariant/ranking theo version; synthetic edge cases được ghi rõ, không giả thành production facts.

## 6. Acceptance criteria

- Same request + snapshot + versions → byte-stable ranking fields.
- 0 DB writes; existing commerce regressions PASS.
- Hard filters không thể bypass từ request.
- NULL không thành 0; Radar không tham gia.
- Scoring coverage/confidence/quality tách riêng.
- Result có trace rule→fact→verified source.
- Empty result đúng reason; không tự nới điều kiện.
- P95 local với 17 products <200 ms là mục tiêu đo lường ban đầu, không cam kết production.

## 7. Frontend phase sau

```text
Frontend/src/api/paddleFinderApi.js
Frontend/src/config/paddleFinder.js
Frontend/src/pages/paddleFinderPage/index.jsx
Frontend/src/pages/paddleFinderPage/style.scss
Frontend/src/components/paddleFinder/...
Frontend/test/paddleFinder.test.js
```

Wizard 6 bước, progress, validation, empty state, result cards và compare table. Radar chỉ hiển thị nếu ready; không vẽ NULL. UI phải ghi “điểm phù hợp”, không gọi phần trăm xác suất.

## 8. Rollout

1. Phê duyệt Phase 5A rule/weights/thresholds.
2. Implement pure scoring + unit tests.
3. Repository/service/API + clone integration.
4. Security/error/rate-limit review.
5. Browser/API UAT với S1–S15.
6. Feature flag public endpoint; read-only smoke production.
7. Theo dõi empty-result/rule coverage dạng aggregate, không lưu câu trả lời cá nhân nếu chưa có consent/design.

Không cần rollback DB. Rollback ứng dụng bằng tắt route/feature flag; Paddle Specs và commerce không đổi.

## 9. Dữ liệu cần bổ sung

Ưu tiên verified facts cho 8–12 paddle thêm:

- ≥3 mẫu dưới 3 triệu, ≥3 mẫu 3–5 triệu, ≥2 mẫu 5–7 triệu.
- 14 và 16 mm; standard, elongated, widebody, hybrid.
- Weight band light/medium/heavy có phân bố thực.
- Nếu thu thập advanced metrics, chỉ dùng phương pháp comparable và nguồn rõ ràng.
- Sau MVP: expert pairwise ranking và user feedback có consent để đánh giá NDCG/precision@K; chưa dùng ML ở Phase 5B.

## 10. Quyết định cần phê duyệt trước Phase 5B

1. Question enums và việc trả empty khi preference không đủ.
2. Band thresholds draft.
3. Weight profiles và precedence.
4. Coverage gate 65% và confidence bands.
5. Không minimum suitability cứng.
6. Tie-break evidence→price→product_id; không dùng stock quantity sau khi đã qua điều kiện còn hàng.
7. Không score material/core/Radar ở v1.0.
8. Phase 5B Backend-only hay kèm Frontend trong cùng đợt.

Phase 5A không chỉnh application source/schema/production data và không commit/push.
