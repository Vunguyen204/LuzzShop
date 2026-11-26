# LuzzShop — Phase 5B Backend Recommendation Engine v1.0

Ngày kiểm thử: 25/11/2026. Phạm vi chỉ Backend; không migration, không sửa schema, không ghi production, không Frontend/AI.

## 1. Kết quả

Đã triển khai public API `POST /api/paddle-finder/recommendations`, algorithm `finder-spec-v1.0`, rule set `geometry-v1.0`. Engine chỉ dùng technical facts có nguồn `VERIFIED`, giá hiện hành và variant active còn hàng. Radar, material, core và advanced metrics không tham gia điểm.

Production read-only smoke xác nhận MariaDB `11.5.2-MariaDB`, database `luzzshop`; row count trước/sau không đổi: products 22, variants 84, specs 5, sources 4.

## 2. Quy tắc chính thức

| Criterion | Fact | Bands | Component score |
|---|---|---|---|
| Weight | average; nếu không có thì midpoint của range | light ≤225 g; medium ≤235 g; còn lại heavy | exact 100, adjacent 70, opposite 40 |
| Face width | `paddle_width_mm` | narrow <188; standard 188–<200; wide ≥200 mm | 100/70/40 |
| Overall length | `paddle_length_mm` | compact ≤410; standard >410–<415; long ≥415 mm | 100/70/40 |
| Handle length | `handle_length_mm` | short ≤135; standard >135–<140; long ≥140 mm | 100/70/40 |

Preference precedence: explicit weight preference → primary priority → play style → sport background → skill level. Mỗi criterion chỉ được tính một lần; rule yếu hơn được trả trong `suppressed_rule_ids`.

Profiles W/F/L/H: BASE 25/25/25/25; forgiveness 20/40/15/25; maneuverability 40/10/20/30; reach 15/15/40/30; two-handed 15/15/25/45.

## 3. Công thức và missing data

```text
coverage = evaluable_weight / applicable_weight
raw_known = weighted_known_score / evaluable_weight
score = clamp(raw_known * coverage, 0, 100)
coverage gate = 0.65
```

Implementation cố ý đổi `missing_fill` draft từ `min(50, raw_known)` thành 0. Unit test chứng minh công thức draft có thể làm candidate thiếu một fact bất lợi vượt candidate đầy đủ; fill 0 loại bỏ lợi thế bất hợp lý đó. NULL không chuyển thành 0 technical value: component vẫn trả `score: null`, `evaluable: false`; chỉ phần đóng góp aggregate chưa có bằng chứng là 0.

Ranking: score DESC → scoring coverage DESC → technical evidence coverage DESC → product price ASC → product ID ASC. Không dùng stock quantity. Schema hiện không có variant price; giá purchasable variant trong response kế thừa `products.price`, chỉ variant active còn stock được trả.

## 4. Hard filters

Ứng viên phải thuộc category slug `vot-pickleball`, product active/có giá, technical `VERIFIED`, evidence coverage 100%, recommendation eligible, có variant active stock >0 và nằm trong ngân sách. Một product chỉ tạo một recommendation. DRAFT/IN_REVIEW/REJECTED, hết hàng và quá ngân sách bị loại trước scoring.

## 5. API mẫu

```json
{
  "answers": {
    "skill_level": "INTERMEDIATE",
    "play_style": "BALANCED",
    "sport_background": "TENNIS",
    "primary_priority": "REACH",
    "weight_preference": "MEDIUM",
    "budget_vnd": 8000000
  },
  "top_k": 3
}
```

Response 200 gồm `algorithm`, normalized `input`, `candidate_summary`, `results`, `limitations`. Mỗi result có product/variants công khai, suitability, breakdown rule→fact, quality, reasons, tradeoffs, missing specs và verified source references. Empty result vẫn là 200 với `NO_CANDIDATE` hoặc `INSUFFICIENT_PREFERENCES`. Validation trả 400; rate limit 30 request/phút/IP trả 429; lỗi nội bộ không trả SQL/stack.

## 6. Files

Tạo:

- `Backend/config/paddleFinderRules.js`
- `Backend/validators/paddleFinderValidator.js`
- `Backend/repositories/paddleFinderRepository.js`
- `Backend/services/paddleScoringService.js`
- `Backend/services/paddleExplanationService.js`
- `Backend/services/paddleFinderService.js`
- `Backend/controllers/paddleFinderController.js`
- `Backend/middleware/paddleFinderRateLimit.js`
- `Backend/routes/paddleFinderRoutes.js`
- `Backend/test/paddleFinder.unit.test.js`
- `Backend/test/paddleFinder.scenarios.test.js`
- `Database/scripts/phase-5b-readonly-smoke.js`

Sửa: `Backend/server.js`, `Backend/test/paddleSpec.integration.test.js` và bốn tài liệu Phase 5A để đồng bộ version, tie-break, missing-data formula và kết quả S1/S2.

## 7. Test results

| Suite | Kết quả |
|---|---|
| Finder unit | 11/11 PASS |
| Synthetic golden S10–S15 | 6/6 PASS |
| Clone Paddle Specs + public Finder integration | 11/11 PASS |
| Order/guest/auth/inventory regression chạy riêng | 9/9 PASS |
| Full backend suite | 36/37 PASS |
| Production read-only smoke S1–S9 | 9/9 PASS; row counts invariant |

Full suite còn một lỗi timing ở regression commerce có sẵn: test concurrent one-unit order đôi lúc nhận `[200,500]` thay vì `[200,400]`. Chạy file order độc lập ngay sau đó PASS 9/9 và không có code commerce nào được sửa trong Phase 5B. Đây là flaky/error-mapping debt cần xử lý riêng; không được ghi là PASS tuyệt đối cho full suite.

Production rankings:

- S1: 18 → 7 → 20 → 21, scores 100/72/72/72.
- S2: 18 → 7 → 20 → 21, scores 100/85/85/85.
- S3: 7 → 20 → 21 → 18.
- S4: 7 → 20 → 21 → 18.
- S5: 18 → 20 → 21 → 7.
- S6: 18 → 20 → 21 → 7.
- S7: chỉ product 7; S8 `NO_CANDIDATE`; S9 `INSUFFICIENT_PREFERENCES`.

S1/S2 khác simulation draft vì draft đã gán criterion không thực sự được câu trả lời kích hoạt. Tài liệu Phase 5A đã sửa theo rule execution thực tế. S10–S15 dùng fixture clone/synthetic, không giả là production facts.

## 8. Hạn chế và Phase 5C

- Chỉ 4/17 paddle production đủ điều kiện; phân bố giá và hình học còn hẹp.
- Bands/weights là heuristic chưa có ground truth hay user study.
- Width/length/handle chỉ là proxy hình học, không phải phép đo forgiveness, power hay two-handed comfort.
- Không có variant price riêng; dùng product price.
- Rate limiter in-memory phù hợp một process, chưa chia sẻ giữa nhiều instance.
- Nên xử lý flaky concurrent-order error mapping trước release gate tổng thể.

Phase 5C có thể xây wizard 6 bước, result cards và compare UI từ contract hiện tại; phải giữ NULL, không vẽ Radar chưa ready, và gọi score là “điểm phù hợp”, không phải xác suất.
