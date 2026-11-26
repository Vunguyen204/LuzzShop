# Phase 5A — Rule Matrix `geometry-v1.0-draft`

## 1. Phân loại bằng chứng

- **A — Verified fact rule:** kiểm tra category/status/verification/price/stock/evidence hoặc biến đổi đơn vị trực tiếp.
- **B — Design heuristic:** mapping hình học/trọng lượng sang preference; dùng để xếp hạng nhưng phải giải thích giới hạn.
- **C — Unvalidated assumption:** chưa được phép score; chỉ ghi nhận để nghiên cứu.

Không rule nào suy ra chính xác power, control, spin, comfort, forgiveness, maneuverability hoặc swingweight từ một field đơn lẻ.

## 2. Hard-filter matrix

| Rule ID | Điều kiện | Fields | Kết quả fail | Loại | Confidence |
|---|---|---|---|---|---|
| HF-CATEGORY-01 | category slug = `vot-pickleball` | category | Exclude `NOT_PADDLE` | A | HIGH |
| HF-PRODUCT-01 | status=1, price>0 | product | Exclude `NOT_SALEABLE` | A | HIGH |
| HF-SPEC-01 | spec VERIFIED | verification_status | Exclude `NOT_VERIFIED` | A | HIGH |
| HF-QUALITY-01 | technical_verified + evidence 100% | quality service | Exclude `EVIDENCE_INCOMPLETE` | A | HIGH |
| HF-ELIGIBLE-01 | recommendation_eligible + finder_ready | quality service | Exclude reason list | A | HIGH |
| HF-VARIANT-01 | ≥1 variant status=1, stock>0 | variants | Exclude `OUT_OF_STOCK` | A | HIGH |
| HF-BUDGET-01 | product.price ≤ budget | products.price | Exclude `OVER_BUDGET` | A | HIGH |
| HF-COVERAGE-01 | scoring coverage ≥65% | score components | Exclude `INSUFFICIENT_SCORING_COVERAGE` | Design gate | MEDIUM |

Schema không có variant price; budget dùng `products.price`. Không dùng stock inactive hoặc tổng stock đã bao gồm variant inactive.

## 3. Fact normalization

| Rule ID | Logic | NULL | Explanation |
|---|---|---|---|
| N-WEIGHT-01 | average nếu có; nếu không, midpoint(min,max) | Unknown | “Trọng lượng đại diện …; nguồn là average/range.” |
| N-WEIGHT-02 | nếu average và range cùng có, average phải nằm trong range; score một lần | Conflict blocks candidate | “Average được dùng; range chỉ làm ngữ cảnh.” |
| N-SHAPE-01 | giữ enum DB; không convert shape thành score riêng | Unknown | “Shape được trình bày cùng dimensions.” |
| N-UNIT-01 | DB canonical g/mm; không đổi lại khi scoring | Exclude invalid | “Giá trị dùng đơn vị chuẩn.” |

## 4. Suitability rules

### Weight

| Rule ID | Preference | Band/điểm | Căn cứ | Loại/confidence | Hạn chế |
|---|---|---|---|---|---|
| S-WGT-LIGHT-01 | LIGHTER | LIGHT 100; MEDIUM 70; HEAVY 40 | representative weight | B / MEDIUM | Static weight không phải swingweight |
| S-WGT-MED-01 | MEDIUM | MEDIUM 100; adjacent 70 | representative weight | B / MEDIUM | Band 225/235 g cần chuyên gia hiệu chỉnh |
| S-WGT-HEAVY-01 | HEAVIER | HEAVY 100; MEDIUM 70; LIGHT 40 | representative weight | B / MEDIUM | Không đồng nghĩa power |

### Face width

| Rule ID | Trigger | Desired band | Fields | Loại/confidence | Template |
|---|---|---|---|---|---|
| S-FACE-FORGIVE-01 | priority FORGIVENESS hoặc beginner | WIDE | width mm | B / MEDIUM | “Mặt rộng hơn phù hợp ưu tiên dễ căn mặt; không phải phép đo sweet spot.” |
| S-FACE-CONTROL-01 | style CONTROL | WIDE→100, STANDARD→70, NARROW→40 | width | B / LOW | “Đây là proxy hình học, không chứng minh control.” |
| S-FACE-NEUTRAL-01 | BALANCED | criterion không áp dụng nếu không có tín hiệu khác | — | B | Không tự tạo khác biệt |

Bands: WIDE ≥200; STANDARD 188–<200; NARROW <188 mm. NULL: criterion unevaluable.

### Overall length

| Rule ID | Trigger | Desired | Loại/confidence | Template |
|---|---|---|---|---|
| S-LEN-REACH-01 | priority REACH, style POWER | LONG | B / MEDIUM | “Chiều dài hỗ trợ tầm với/leverage proxy; không phải power measurement.” |
| S-LEN-MANEUVER-01 | priority MANEUVERABILITY, beginner, badminton/table tennis | COMPACT | B / LOW | “Thân gọn hơn phù hợp preference thao tác nhanh; thiếu swingweight.” |
| S-LEN-BAL-01 | balanced | Không áp dụng | B | Không score nếu không có preference |

Bands: COMPACT ≤410; STANDARD >410–<415; LONG ≥415 mm.

### Handle length

| Rule ID | Trigger | Desired | Loại/confidence | Template |
|---|---|---|---|---|
| S-HND-TENNIS-01 | tennis, reach, two-handed | LONG | B / MEDIUM | “Cán dài hơn khớp preference chuyển từ tennis/tay hai.” |
| S-HND-QUICK-01 | badminton/table tennis, maneuverability | SHORT | B / LOW | “Cán ngắn hơn là heuristic thao tác; không thay thế thử cầm.” |
| S-HND-BAL-01 | balanced/no background | Không áp dụng | B | Grip circumference chỉ hiển thị |

Bands: SHORT ≤135; STANDARD >135–<140; LONG ≥140 mm.

## 5. Answer-to-rule precedence

1. `primary_priority` chọn weight profile và preference chính.
2. `weight_preference` ghi đè direction của weight.
3. `play_style` bổ sung direction length/face nếu criterion chưa được priority xác định.
4. `sport_background` bổ sung handle/length.
5. `skill_level` chỉ bổ sung beginner preference; không ghi đè lựa chọn rõ ràng.

Xung đột không cộng hai rule trên cùng atomic criterion. Engine giữ rule có precedence cao hơn và trả `suppressed_rule_ids` để giải thích.

## 6. Weight profiles

| Profile | Weight | Face | Length | Handle |
|---|---:|---:|---:|---:|
| BASE/BALANCED | 25 | 25 | 25 | 25 |
| FORGIVENESS | 20 | 40 | 15 | 25 |
| MANEUVERABILITY | 40 | 10 | 20 | 30 |
| REACH | 15 | 15 | 40 | 30 |
| TWO_HANDED | 15 | 15 | 25 | 45 |

Nếu criterion không áp dụng vì người dùng không có preference, bỏ cả score và weight khỏi denominator. Nếu criterion áp dụng nhưng fact NULL, weight vẫn nằm denominator coverage và dùng conservative fill.

## 7. Rules chưa được phép score

| Candidate rule | Lý do |
|---|---|
| 16 mm ⇒ control/comfort cao | Không đủ causal evidence; mọi ứng viên hiện cùng 16 mm |
| Carbon/T700 ⇒ spin cao | Material name không chứng minh spin RPM |
| KineticFrame ⇒ power/forgiveness | Manufacturer construction name chưa phải comparable measurement |
| Elongated ⇒ power cao | Chỉ dùng length như reach/leverage heuristic |
| Wide ⇒ forgiveness chắc chắn | Width chỉ là proxy, thiếu twistweight/sweet-spot test |
| Static weight ⇒ maneuverability chính xác | Thiếu swingweight và balance point |
| Giá cao ⇒ tốt hơn | Bị cấm; price chỉ hard budget/tie-break |
| Brand ưu tiên | Không có căn cứ; bị cấm |

## 8. Explanation và evidence

Mỗi activated rule lưu `rule_id`, input, field/value/unit, component score, weight, confidence, limitation và source IDs bao phủ field. URL chỉ lấy từ VERIFIED source hỗ trợ đúng field. Không trả reviewer identity, fingerprint hay internal notes không cần thiết.

## 9. Versioning

Rule config phải là immutable object có `rule_version`, thresholds, profiles và effective date. Mọi test fixture ghi rõ version. Thay band/weight là version mới, không sửa thầm kết quả lịch sử.
