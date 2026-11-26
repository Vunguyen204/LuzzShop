# Phase 5A — Recommendation Simulation

Simulation dùng rule `geometry-v1.0`; không ghi DB. Production snapshot thực tế: 17 paddle products → hard-filter verification/eligibility còn P7, P18, P20, P21. Radar đều NULL/UNSCORED và không tham gia.

Ký hiệu component: `W/F/L/H` = weight/face/length/handle. Điểm component dùng 100/70/40; total là weighted score, coverage 100% trừ khi ghi khác. Products 20/21 có facts bằng nhau nên luôn đồng điểm; ID nhỏ hơn đứng trước ở tie-break.

## S1 — Người mới, ưu tiên dễ đánh

- Input: BEGINNER, CONTROL, NONE, FORGIVENESS, MEDIUM, budget 8 triệu.
- Initial: 4; excluded: 13 chưa Finder-ready; budget không loại bốn ứng viên.
- Criteria thực sự được kích hoạt là W/F/L = 20/40/15; `sport_background=NONE` không tạo preference cho cán. Trọng số H không tham gia denominator.

| Product | W/F/L/H | Total | Rank |
|---:|---|---:|---:|
| 18 | 100/100/100/— | 100 | 1 |
| 7 | 100/70/40/— | 72 | 2 |
| 20 | 100/70/40/— | 72 | 3 |
| 21 | 100/70/40/— | 72 | 4 |

Explanation P18: mặt 203,2 mm, thân 406,4 mm và cán 133,35 mm khớp profile hình học. Hạn chế: width không phải phép đo forgiveness/control.

## S2 — Trung cấp thiên kiểm soát

- Input: INTERMEDIATE, CONTROL, NONE, BALANCED, MEDIUM, 8 triệu.
- Criteria áp dụng: weight/face; balanced và intermediate không tự tạo direction cho length/handle. Effective weights 25/25.
- P18: 100; P7/P20/P21: 85. Tie P7 đứng trước P20/P21 do giá thấp hơn.
- Ranking: **18 → 7 → 20 → 21**.
- Hạn chế: không có control test hoặc Radar; kết quả chỉ là geometry proxy.

## S3 — Nâng cao thiên sức mạnh/tầm với

- Input: ADVANCED, POWER, TENNIS, REACH, MEDIUM, 8 triệu.
- Weights 15/15/40/30; face không có direction nên denominator áp dụng =85.

| Product | W/L/H | Total | Rank |
|---:|---|---:|---:|
| 7 | 100/100/100 | 100 | 1 |
| 20 | 100/100/70 | 89,4 | 2 |
| 21 | 100/100/70 | 89,4 | 3 |
| 18 | 100/40/40 | 50,6 | 4 |

Explanation chỉ nói reach/leverage proxy; không gọi P7 là “power mạnh nhất”.

## S4 — Nền tảng Tennis, ưu tiên cán dài

- Input: INTERMEDIATE, BALANCED, TENNIS, TWO_HANDED, NO_PREFERENCE, 8 triệu.
- Weights face/length/handle ban đầu 15/25/45; face không có direction, effective length/handle=25/45.
- P7: 100; P20/P21: `(25×100+45×70)/70=80,7`; P18: 40.
- Ranking: **7 → 20 → 21 → 18**.
- Trade-off: grip circumference chỉ hiển thị; người dùng vẫn cần thử cầm.

## S5 — Nền tảng cầu lông, ưu tiên linh hoạt

- Input: INTERMEDIATE, BALANCED, BADMINTON, MANEUVERABILITY, LIGHTER, 8 triệu.
- Effective W/L/H =40/20/30; desired LIGHT/COMPACT/SHORT.
- P18: 86,7; P20/P21: 63,3; P7: 53,3.
- Ranking: **18 → 20 → 21 → 7**.
- Hạn chế: cả bốn chỉ thuộc band MEDIUM và không có swingweight; kết luận maneuverability confidence LOW.

## S6 — Nền tảng bóng bàn, ưu tiên mặt rộng

- Input: BEGINNER, CONTROL, TABLE_TENNIS, FORGIVENESS, MEDIUM, 8 triệu.
- Weights/directions giống S1; P18 đứng đầu, 20/21 tiếp theo, P7 cuối.
- Activated: S-FACE-FORGIVE-01, S-LEN-MANEUVER-01, S-HND-QUICK-01.
- Hạn chế: background mapping chưa có user validation.

## S7 — Ngân sách 4 triệu

- Input: INTERMEDIATE, BALANCED, NONE, BALANCED, MEDIUM, budget 4 triệu.
- Hard filter loại P18/20/21 `OVER_BUDGET`; chỉ P7 còn lại.
- Weight criterion: P7 MEDIUM=100, coverage 100% của criteria áp dụng.
- Result: **P7 duy nhất**; không cố trả đủ top 3. Explanation nêu lựa chọn bị giới hạn bởi ngân sách.

## S8 — Ngân sách thấp hơn mọi ứng viên

- Input hợp lệ, budget 3 triệu.
- Hard filter: 4/4 `OVER_BUDGET`.
- Result `[]`, code `NO_CANDIDATE`; suggestion tăng budget cần người dùng chủ động xác nhận.

## S9 — Không xác định nhiều sở thích

- Input: UNSURE, UNSURE, NONE, UNSURE, NO_PREFERENCE, 8 triệu.
- Hard filter còn 4 nhưng không có atomic criterion áp dụng; scoring coverage không đủ để xếp hạng có căn cứ.
- Result `[]`, code `INSUFFICIENT_PREFERENCES`; không dùng giá/brand để tạo ranking giả.

## S10 — P18 hết hàng (fixture, không phải production)

- Input như S1; fixture đặt mọi variant P18 stock=0.
- P18 bị loại `OUT_OF_STOCK` trước scoring.
- Ranking còn lại: **P7 (72) → P20 (72) → P21 (72)**; giá rồi product ID xử lý tie.
- Không dùng stock cũ hoặc variant inactive.

## S11 — P20 chưa VERIFIED (fixture)

- Input như S3; fixture P20=DRAFT.
- P20 bị loại `NOT_VERIFIED`; không được “phạt điểm rồi vẫn trả”.
- Ranking: **P7 → P21 → P18**.

## S12 — Thiếu dữ liệu scoring (fixture)

- P18 vẫn eligible fixture nhưng width và handle NULL; input S1.
- Evaluable W+L weight=35/100 → coverage 35% <65%.
- P18 bị loại `INSUFFICIENT_SCORING_COVERAGE`; NULL không thành 0.

## S13 — Hai sản phẩm bằng điểm

- S3 cho P20=P21=89,4, coverage/evidence/price/stock bằng nhau.
- Tie-break cuối product_id: P20 trước P21. Response phải nói hai score bằng nhau; thứ tự không phải bằng chứng P20 tốt hơn.

## S14 — Có cả range và average (fixture)

- Fixture valid: average nằm trong range.
- `N-WEIGHT-02` chọn average một lần; range chỉ hiển thị trong facts. Không cộng hai weight components.
- Nếu average ngoài range: data conflict, candidate không được score cho tới khi sửa/xác minh lại.

## S15 — Radar NULL

- Production thực tế: cả bốn Radar UNSCORED.
- Ranking của S1–S9 không đổi; response `radar_used=false`, không render NULL thành 0.

## Tổng hợp kiểm thử

| Yêu cầu | Scenario |
|---|---|
| Beginner/intermediate/advanced | S1/S2/S3 |
| Power/control/balanced | S3/S2/S4 |
| Tennis/badminton/table tennis | S4/S5/S6 |
| Budget change/empty | S7/S8 |
| Uncertain preferences | S9 |
| Out of stock/unverified/missing | S10/S11/S12 |
| Tie | S13 |
| Range + average / average-only | S14 và production |
| Radar NULL | S15 |

## Đánh giá dataset

- Chỉ 4/17 Finder-ready; price có hai mức 3,59 và 7,89 triệu.
- Ba JOOLA cùng giá; 20/21 không có facts phân biệt.
- Bốn paddle đều 16 mm và weight MEDIUM; không kiểm thử được core/weight diversity.
- Chưa có widebody/hybrid, comparable advanced metrics, Radar hay ground truth.

Do đó simulation chứng minh determinism/safety, chưa chứng minh recommendation quality ngoài thực tế. Cần expert review và user study trước khi tối ưu weights.
