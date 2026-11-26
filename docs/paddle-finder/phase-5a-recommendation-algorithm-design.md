# LuzzShop — Phase 5A Recommendation Algorithm Design

Ngày: 25/11/2026 · Trạng thái: **DESIGN ONLY**
Phiên bản đề xuất: `finder-spec-v1.0-draft` / rule set `geometry-v1.0-draft`

## 1. Kết luận và dữ liệu thực tế

Kiến trúc: **Hard filtering → rule-based suitability → weighted scoring → deterministic ranking → template explanation**. Specification-first, Radar-optional; Radar không tham gia mặc định. AI ở phase sau chỉ diễn đạt structured context, không sửa score/ranking/facts.

Read-only production xác nhận 17 sản phẩm vợt, 5 specs; products 7/18/20/21 đều VERIFIED, recommendation eligible và Finder-ready. Product 24 là DRAFT rỗng. Bốn ứng viên có nguồn MANUFACTURER VERIFIED, giá/tồn kho:

| ID | Mẫu | Giá | Variant mua được | Weight đại diện | Shape | Dài × rộng | Cán / grip |
|---:|---|---:|---:|---:|---|---|---|
| 7 | Sypik Triton 5 Pro Ultimate 16mm | 3.590.000đ | 3 / stock 28 | midpoint 229,63 g | ELONGATED | 417,83 × 189,99 | 144,78 / 104,78 mm |
| 18 | JOOLA Scorpeus Pro V Collin Johns 16mm | 7.890.000đ | 1 / stock 10 | average 232,47 g | STANDARD | 406,40 × 203,20 | 133,35 / 107,95 mm |
| 20 | JOOLA Graf Pro V Steffi Graf 16mm | 7.890.000đ | 1 / stock 10 | average 229,63 g | ELONGATED | 419,10 × 190,50 | 139,70 / 104,78 mm |
| 21 | JOOLA Perseus Pro V Simone Jardim 16mm | 7.890.000đ | 1 / stock 10 | average 229,63 g | ELONGATED | 419,10 × 190,50 | 139,70 / 104,78 mm |

Products 20/21 có facts giống nhau nên thuật toán phải cho điểm bằng nhau; tie-break không được giả tạo khác biệt hiệu năng.

## 2. Bộ câu hỏi MVP (6 bước)

### Q1 — Trình độ (`skill_level`)

- Nội dung: “Bạn đang ở trình độ nào?”
- Input: single select; bắt buộc.
- Payload: `BEGINNER | INTERMEDIATE | ADVANCED | UNSURE`.
- Validation: đúng enum; không nhận chuỗi tự do.
- Ảnh hưởng: soft preference. BEGINNER tăng ưu tiên mặt rộng/thiết kế gọn; ADVANCED không tự động cộng power.
- Hợp lệ: `BEGINNER`; không hợp lệ: `PRO`.

### Q2 — Lối chơi mong muốn (`play_style`)

- “Bạn muốn thiên về điều gì?”
- Single select; bắt buộc; `POWER | CONTROL | BALANCED | UNSURE`.
- `POWER`: chỉ dùng length/handle như proxy reach/leverage, không tuyên bố power thực đo.
- `CONTROL`: chỉ dùng width/compactness như heuristic về diện tích và thao tác; không tuyên bố control thực đo.
- `BALANCED`: không ép extreme; `UNSURE`: không tạo rule từ câu này.
- Soft preference; không hard filter.

### Q3 — Nền tảng thể thao (`sport_background`)

- “Bạn từng chơi môn nào nhiều nhất?”
- Single select; tùy chọn; `TENNIS | BADMINTON | TABLE_TENNIS | NONE | OTHER`.
- Tennis → cán dài/reach; badminton/table tennis → thiết kế gọn/cán ngắn hơn. Đây là heuristic LOW/MEDIUM, cần kiểm chứng người dùng.
- `NONE/OTHER`: không áp rule.

### Q4 — Ưu tiên chính (`primary_priority`)

- “Bạn ưu tiên trải nghiệm nào?”
- Single select; bắt buộc; `FORGIVENESS | MANEUVERABILITY | REACH | TWO_HANDED | BALANCED | UNSURE`.
- Forgiveness dùng width như proxy và phải gọi là “mặt rộng hơn”, không cam kết sweet spot.
- Maneuverability dùng weight/length/handle, không suy ra swingweight.
- Reach dùng length/handle. Two-handed dùng handle length.
- Soft preference; là nguồn chính điều chỉnh trọng số.

### Q5 — Cảm giác trọng lượng (`weight_preference`)

- “Bạn muốn vợt nhẹ, trung bình hay đầm hơn?”
- Single select; tùy chọn; `LIGHTER | MEDIUM | HEAVIER | NO_PREFERENCE`.
- Người dùng không cần biết gram. Mapping band chỉ là heuristic versioned: LIGHT `≤225 g`, MEDIUM `(225,235] g`, HEAVY `>235 g`.
- Không hard filter; `NO_PREFERENCE` loại weight khỏi scoring numerator và coverage denominator.

### Q6 — Ngân sách (`budget_vnd`)

- “Ngân sách tối đa của bạn?”
- Number/integer VND; bắt buộc; `1 ≤ value ≤ 100000000`.
- Hard filter theo `products.price` vì schema hiện không có giá variant. Chỉ variant `status=1 AND stock>0` mới chứng minh sản phẩm mua được.
- Không tự nới ngân sách. `3500000` hợp lệ nhưng có thể trả empty; `"8 triệu"`, số âm không hợp lệ.

Không hỏi comfort/chấn thương ở MVP: không có vibration/feel evidence để dùng an toàn. Không hỏi swingweight/twistweight.

## 3. Hard filtering

Ứng viên product chỉ tồn tại nếu tất cả điều kiện đúng:

1. Category slug `vot-pickleball`.
2. `products.status = 1`, `products.price > 0`, `products.price <= budget_vnd`.
3. Có `paddle_specs.verification_status = VERIFIED`.
4. `calculateQuality(...).technical_verified = true`.
5. `recommendation_eligible = true` và `finder_ready = true`.
6. Có ít nhất một variant `status=1 AND stock>0`.
7. Các source VERIFIED bao phủ 100% technical facts đã nhập.

Không dùng stock của variant inactive/hết hàng; không đưa DRAFT vào; không tự nới budget. Nếu empty, trả các reason counts như `OVER_BUDGET`, `OUT_OF_STOCK`, `NOT_TECHNICALLY_VERIFIED`, không tự thêm sản phẩm.

## 4. Chuẩn hóa facts

### 4.1 Weight đại diện

```text
if average_weight_g != NULL: representative = average_weight_g
else if min != NULL AND max != NULL: representative = (min + max) / 2
else: unknown
```

Nếu có cả average và range, average được dùng một lần và phải nằm trong range; range chỉ dùng explanation. Không cộng điểm hai lần.

### 4.2 Các band heuristic v1.0

- Weight: LIGHT `≤225`; MEDIUM `(225,235]`; HEAVY `>235` g.
- Width: WIDE `≥200`; STANDARD `[188,200)`; NARROW `<188` mm.
- Length: COMPACT `≤410`; STANDARD `(410,415)`; LONG `≥415` mm.
- Handle: SHORT `≤135`; STANDARD `(135,140)`; LONG `≥140` mm.

Các mốc này là **heuristic vận hành**, không phải chuẩn hiệu năng hay kết luận y sinh. Cần chuyên gia và catalog rộng hơn hiệu chỉnh trước khi gọi stable.

Suitability theo band: đúng band mong muốn `100`, band liền kề `70`, band đối nghịch `40`. Nếu rule không tạo preference thì criterion không áp dụng. Nếu field NULL thì criterion “unknown”, không phải 0.

## 5. Weighted scoring

### 5.1 Nhóm atomic, tránh double counting

Chỉ bốn nhóm độc lập:

- `weight_fit` — representative weight.
- `face_fit` — paddle width.
- `length_fit` — paddle length/shape (shape chỉ xác nhận template, không cộng lần hai).
- `handle_fit` — handle length; grip chỉ hiển thị, chưa score vì không hỏi hand size.

Core thickness/material/construction là facts giải thích, **không score ở v1.0** do chưa có causal rule đủ mạnh. Radar và advanced metrics không score.

Base weights: 25/25/25/25. `primary_priority` thay đổi:

| Priority | Weight | Face | Length | Handle |
|---|---:|---:|---:|---:|
| FORGIVENESS | 20 | 40 | 15 | 25 |
| MANEUVERABILITY | 40 | 10 | 20 | 30 |
| REACH | 15 | 15 | 40 | 30 |
| TWO_HANDED | 15 | 15 | 25 | 45 |
| BALANCED | 25 | 25 | 25 | 25 |

Style/background có thể chọn preferred band nhưng không tạo thêm nhóm, nhờ vậy không đếm length/handle nhiều lần. Khi tín hiệu xung đột, priority > explicit weight preference > style > background > skill; conflict được ghi trong explanation.

### 5.2 Công thức

Với tập criterion áp dụng `A`, weight cấu hình `w_k`, criterion có dữ liệu `E`:

```text
coverage = Σ(k∈E) w_k / Σ(k∈A) w_k
raw_known = Σ(k∈E) w_k*s_k / Σ(k∈E) w_k
missing_fill = 0
score = clamp(raw_known*coverage, 0, 100)
```

Implementation 5B dùng đóng góp bằng 0 cho phần criterion không đánh giá được. Công thức draft `min(50, raw_known)` bị loại vì vẫn có thể làm hồ sơ thiếu một fact bất lợi vượt hồ sơ đầy đủ. Coverage được trả riêng; minimum scoring coverage là `0.65`.

Confidence (không phải xác suất): HIGH coverage ≥0,85 và ≥3 criteria; MEDIUM coverage ≥0,70; LIMITED coverage ≥0,65. Technical completeness/evidence coverage lấy từ quality service và không trộn vào suitability.

So sánh missing-data:

- Re-normalize known-only: dễ làm sản phẩm thiếu dữ liệu hưởng lợi — không chọn.
- NULL=0: coi chưa biết là kém — không chọn.
- Neutral 50 đơn thuần: có thể nâng một score thấp — không chọn.
- Conservative fill như trên + coverage gate — chọn cho MVP.

## 6. Ranking

Sort giảm dần theo:

1. suitability score;
2. scoring coverage;
3. technical evidence coverage;
4. giá tăng dần (chỉ tie-break, không coi rẻ hơn là hiệu năng tốt hơn);
5. tổng stock giảm dần;
6. `product_id` tăng dần.

Top K mặc định 3, cho phép 1–5. Nếu chỉ 1–2 ứng viên đạt thì trả đúng số đó. Không ép đủ ba. Mỗi product xuất hiện một lần; trả toàn bộ purchasable variants, variant mặc định là stock cao nhất rồi `variant_id` nhỏ nhất.

Không đặt minimum suitability cứng ở v1.0 vì chưa có ground truth. UI hiển thị band: ≥80 “phù hợp cao”, 65–79 “khá phù hợp”, 50–64 “phù hợp có điều kiện”, <50 “ít căn cứ phù hợp”. Chỉ coverage là gate.

## 7. Pseudocode

```text
validate(request)
products = repository.findPaddleCandidatesWithSpecsSourcesVariants()
for product in products:
  quality = calculateQuality(product, spec, sources)
  reject with reason unless all hard filters pass
  facts = normalizeFacts(spec)
  preferences, weights, conflicts = mapAnswers(request.answers)
  components = evaluateAtomicCriteria(facts, preferences)
  coverage, raw, score, confidence = aggregate(components, weights)
  reject if coverage < 0.65
  explanation = renderTemplates(facts, components, conflicts, sources)
rank deterministically
return first topK products and exclusion summary
```

## 8. Explainability contract

Mỗi result gồm facts thực tế, rule IDs, component score/weight, coverage, limitations, missing facts và source references. Template ví dụ:

- “Chiều dài {length} mm và cán {handle} mm phù hợp với ưu tiên tầm với/cán dài theo rule {id}.”
- “Mặt rộng {width} mm là tín hiệu hình học hỗ trợ ưu tiên dễ căn mặt vợt; đây không phải phép đo forgiveness.”
- “Trọng lượng đại diện {weight} g thuộc band {band}; không có swingweight nên chưa đánh giá được tốc độ vung.”

Không nói “phòng chấn thương”, “spin tốt”, “power cao” nếu không có evidence tương ứng.

Structured AI context phase sau chỉ gồm request summary, immutable ranking, score breakdown, verified facts, limitations và public source title/URL. AI không nhận quyền thay đổi số hoặc thứ tự.

## 9. Các đại lượng tách biệt

- Suitability: mức khớp rule 0–100, không phải xác suất.
- Technical completeness: độ đầy đủ facts/review metadata từ service.
- Evidence coverage: phần trăm populated technical fields có nguồn VERIFIED.
- Scoring coverage: tỷ trọng preference criteria thực sự đánh giá được.
- Recommendation confidence: nhãn căn cứ của lần tư vấn, không phải confidence của Radar.

## 10. Giới hạn và quyết định cần duyệt

- Chỉ bốn Finder-ready; ba JOOLA cùng giá, products 20/21 không phân biệt được bằng facts.
- Không có Radar, swingweight, twistweight, balance point, ground truth chuyên gia hoặc phản hồi người dùng.
- Các band geometry/weight và mapping background là heuristic cần validation.
- Cần phê duyệt: sáu câu hỏi; band thresholds; weight profiles; coverage gate 65%; tie-break; không score material/core/Radar; không minimum suitability ở MVP.
- Nên bổ sung ít nhất 8–12 verified paddles ở phân khúc <3 triệu, 3–5 triệu, 5–7 triệu và >7 triệu; có standard/widebody/hybrid, 14/16 mm, weight bands khác nhau, cùng comparable swingweight khi có nguồn.

Phase này không sửa code/schema/dữ liệu production.
