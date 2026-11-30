# Phase 6D.2R — Rà soát độ phủ thông số vợt sau Bulk Import

Ngày 01/12/2026. **PASS cho rà soát và smoke chỉ đọc. Đề xuất trình duyệt 20 hồ sơ ưu tiên.**

## Baseline và cách đọc kết quả

- `luzzshop`, MariaDB 11.5.2, có **134 sản phẩm, 342 biến thể**, một batch COMMITTED. Cả **112 sản phẩm mới** ở trạng thái chưa kích hoạt. Danh mục `vot-pickleball` có **64 vợt**, gồm 17 đang bán và 47 chưa kích hoạt.
- Vợt có **50 hồ sơ** gồm 5 VERIFIED và 45 DRAFT mới, còn 14 chưa có hồ sơ. Có 6 nguồn VERIFIED và 45 nguồn PENDING mới. Kết quả tính bằng `findCandidateSnapshot` và `calculateQuality` là **5 technical_verified, 5 recommendation_eligible, 5 finder_ready, 0 radar_ready**. Năm mẫu giữ kết quả là ID 7, 18, 20, 21, 24. ID 24 có Radar PARTIAL, 63 mẫu còn lại UNSCORED.
- Eligibility cần trạng thái kỹ thuật VERIFIED, nguồn hợp lệ phủ 100% trường đã nhập, trọng lượng average hoặc đủ min/max, độ dày lõi, ít nhất hai trường kích thước/dáng và ít nhất một trường vật liệu/cấu tạo. Finder-ready thêm trạng thái đang bán, giá dương và tồn kho khả dụng từ biến thể đang hoạt động. Radar và mốc completeness 75% không chặn xác minh. Kết quả trả cho từng người vẫn qua lọc ngân sách và scoring coverage.
- **29/45** hồ sơ DRAFT có cấu trúc dữ liệu đạt ngưỡng eligibility và giá/tồn kho dương. Trong hiện trạng, cả 29 vẫn thiếu xác minh và sản phẩm chưa kích hoạt. Cả 45 có evidence coverage kỹ thuật **0%** vì nguồn đang PENDING. Giả lập bằng policy hiện tại chỉ dùng bản sao dữ liệu trong bộ nhớ để phân loại, không thay đổi trạng thái thật. Dữ liệu nhập được đối chiếu với hồ sơ nguồn pilot/mass và ledger theo SKU. Đơn vị trong bảng là gram cho TB và mm cho các số kích thước. Balance, swingweight, twistweight và điểm Radar không nằm trong đề xuất mới.

## Ưu tiên trình xác minh — 20 vợt JOOLA

Có mã hãng khớp giữa ledger và SKU hãng đã lưu, trang chính thức riêng theo mẫu và nhãn **Average Weight**. Đề xuất Admin đối chiếu từng nguồn với tem/mã, xác minh nguồn rồi xác nhận thông số. Các mẫu sau có thể đạt Finder-ready sau khi xác minh **và** kích hoạt, nếu giá và tồn kho vẫn như hiện tại. Các trường tùy chọn còn thiếu không chặn.

| ID | SKU · Mẫu | Thông số có bằng chứng theo gói | Bằng chứng | Còn thiếu / bước tiếp theo |
| ---: | --- | --- | --- | --- |
| 52 | `JOO-300823` · Scorpeus Pro IV 14mm | TB 223.96; Lõi 14; Dài 406.4; Rộng 203.2; Cán 133.35; Chu vi cán 104.78; Mặt Textured CF; Vật liệu lõi PP core + EVA foam wall | [Hãng](https://joola.com/products/joola-scorpeus-iv-14mm-pickleball-paddle) | Thiếu tùy chọn dáng. |
| 53 | `JOO-300820` · Scorpeus Pro IV 16mm | TB 229.63; Lõi 16; Dài 406.4; Rộng 203.2; Cán 133.35; Chu vi cán 107.95; Mặt Textured CF; Vật liệu lõi PP core + EVA foam wall | [Hãng](https://joola.com/products/joola-scorpeus-iv-16mm-pickleball-paddle) | Thiếu tùy chọn dáng. |
| 54 | `JOO-300835` · Agassi Pro 14mm | TB 223.96; Lõi 14; Dài 419.1; Rộng 190.5; Cán 139.7; Chu vi cán 104.78; Mặt Textured CF; Vật liệu lõi PP core + EVA foam wall | [Hãng](https://joola.com/products/joola-agassi-pro-14mm-pickleball-paddle) | Thiếu tùy chọn dáng. |
| 55 | `JOO-300838` · Agassi Pro 16mm | TB 229.63; Lõi 16; Dài 419.1; Rộng 190.5; Cán 139.7; Chu vi cán 107.95; Mặt Textured CF; Vật liệu lõi PP core + EVA foam wall | [Hãng](https://joola.com/products/joola-agassi-pro-16mm-pickleball-paddle) | Thiếu tùy chọn dáng. |
| 61 | `JOO-300841` · Graf Pro 16mm | TB 229.63; Lõi 16; Dài 419.1; Rộng 190.5; Cán 139.7; Chu vi cán 104.78; Mặt Textured Carbon Fiber | [Hãng](https://joola.com/products/joola-graf-pro-16mm-pickleball-paddle) | Thiếu tùy chọn vật liệu lõi, dáng. |
| 62 | `JOO-17068` · Scorpeus 3S 14mm | TB 221.13; Lõi 14; Dài 406.4; Rộng 203.2; Cán 133.35; Chu vi cán 104.78; Mặt Charged Carbon | [Hãng](https://joola.com/products/anna-bright-scorpeus-3s-14mm-pickleball-paddle) | Thiếu tùy chọn vật liệu lõi, dáng. |
| 63 | `JOO-17066` · Magnus 3S 14mm | TB 223.96; Lõi 14; Dài 419.1; Rộng 190.5; Cán 127; Chu vi cán 106.36; Mặt Charged Carbon | [Hãng](https://joola.com/products/tyson-mcguffin-magnus-3s-14mm-pickleball-paddle) | Thiếu tùy chọn vật liệu lõi, dáng. |
| 64 | `JOO-600122` · Perseus 3S Dual 16mm | TB 226.8; Lõi 16; Dài 419.1; Rộng 190.5; Cán 139.7; Chu vi cán 107.95; Mặt Textured Carbon Fiber | [Hãng](https://joola.com/products/joola-perseus-3s-dual-16mm-pickleball-paddle) | Thiếu tùy chọn vật liệu lõi, dáng. |
| 65 | `JOO-600120` · Perseus 3S Dual 14mm | TB 221.13; Lõi 14; Dài 419.1; Rộng 190.5; Cán 139.7; Chu vi cán 104.78; Mặt Carbon Friction Surface | [Hãng](https://joola.com/products/joola-perseus-3s-dual-14mm-pickleball-paddle) | Thiếu tùy chọn vật liệu lõi, dáng. |
| 66 | `JOO-600136` · Hyperion 3S Dual 16mm | TB 226.8; Lõi 16; Dài 419.1; Rộng 190.5; Cán 139.7; Chu vi cán 107.95; Mặt Carbon Friction Surface | [Hãng](https://joola.com/products/joola-hyperion-3s-dual-16mm-pickleball-paddle) | Thiếu tùy chọn vật liệu lõi, dáng. |
| 67 | `JOO-600124` · Magnus 3S Dual 14mm | TB 223.96; Lõi 14; Dài 419.1; Rộng 190.5; Cán 127; Chu vi cán 106.17; Mặt Carbon Friction Surface | [Hãng](https://joola.com/products/joola-magnus-3s-dual-14mm-pickleball-paddle) | Thiếu tùy chọn vật liệu lõi, dáng. |
| 68 | `JOO-600097` · Hyperion Vision | TB 221.13; Lõi 16; Dài 416.56; Rộng 185.42; Cán 139.7; Chu vi cán 107.95; Mặt Carbon Fiber | [Hãng](https://joola.com/products/hyperion-vision-16mm) | Thiếu tùy chọn vật liệu lõi, dáng. |
| 69 | `JOO-300667` · Agassi Edge 16mm | TB 221.13; Lõi 16; Dài 419.1; Rộng 190.5; Cán 139.7; Chu vi cán 107.95; Mặt Carbon Friction (CFS) | [Hãng](https://joola.com/products/agassi-edge-16mm-pickleball-paddle) | Thiếu tùy chọn vật liệu lõi, dáng. |
| 70 | `JOO-300668` · Graf Edge 16mm | TB 221.13; Lõi 16; Dài 419.1; Rộng 190.5; Cán 139.7; Chu vi cán 104.78; Mặt Carbon Friction (CFS) | [Hãng](https://joola.com/products/graf-edge-16mm-pickleball-paddle) | Thiếu tùy chọn vật liệu lõi, dáng. |
| 71 | `JOO-300665` · Agassi Champion 12mm | TB 221.13; Lõi 12; Dài 419.1; Rộng 190.5; Cán 139.7; Chu vi cán 104.78; Mặt Sandblasted Fiberglass | [Hãng](https://joola.com/products/agassi-champion-12mm-pickleball-paddle) | Thiếu tùy chọn vật liệu lõi, dáng. |
| 72 | `JOO-300666` · Graf Champion 12mm | TB 221.13; Lõi 12; Dài 419.1; Rộng 190.5; Cán 139.7; Chu vi cán 104.78; Mặt Sandblasted Fiberglass | [Hãng](https://joola.com/products/graf-champion-12mm-pickleball-paddle) | Thiếu tùy chọn vật liệu lõi, dáng. |
| 73 | `JOO-601819` · Agassi Pro V Pickleball Paddle - Brooke Buckner and Kate Fahey Dual-Signature | TB 223.96; Lõi 14; Dài 419.1; Rộng 190.5; Cán 139.7; Chu vi cán 104.78; Mặt Textured Carbon Fiber | [Hãng](https://joola.com/products/joola-agassi-pro-v-brooke-buckner-kate-fahey-pickleball-paddle) | Thiếu tùy chọn vật liệu lõi, dáng. |
| 74 | `JOO-601882` · Perseus CFS | TB 226.8; Lõi 16; Dài 419.1; Rộng 190.5; Cán 139.7; Chu vi cán 107.95; Mặt Carbon Friction (CFS) | [Hãng](https://joola.com/products/joola-perseus-cfs-pickleball-paddle) | Thiếu tùy chọn vật liệu lõi, dáng. |
| 75 | `JOO-601854` · Radius Pro V | TB 226.8; Lõi 16; Dài 401.32; Rộng 208.28; Cán 127; Chu vi cán 104.78; Mặt Textured Carbon Fiber | [Hãng](https://joola.com/products/joola-radius-pro-v-pickleball-paddle) | Thiếu tùy chọn vật liệu lõi, dáng. |
| 76 | `JOO-600128` · Scorpeus 3S Dual 14mm | TB 221.13; Lõi 14; Dài 406.4; Rộng 203.2; Cán 139.7; Mặt Carbon Friction Surface | [Hãng](https://joola.com/products/joola-scorpeus-3s-dual-14mm-pickleball-paddle) | Thiếu tùy chọn chu vi cán, vật liệu lõi, dáng. |

## Đủ cấu trúc, cần chốt phiên bản hoặc phạm vi áp dụng — 9 vợt

Giữ DRAFT cho đến khi đối chiếu. Có tiềm năng Finder-ready nếu xác nhận được phạm vi bằng chứng, rồi xác minh và kích hoạt.

| ID | SKU · Mẫu | Thông số có bằng chứng theo gói | Bằng chứng | Còn thiếu / bước tiếp theo |
| ---: | --- | --- | --- | --- |
| 41 | `JOO-HYP-C2-CFS-14` · JOOLA Ben Johns Hyperion C2 CFS 14 mm | TB 221.13; Lõi 14; Dài 419.1; Rộng 190.5; Cán 139.7; Chu vi cán 104.78; Vật liệu lõi PP core; Dáng ELONGATED | [Hãng](https://joola.com/products/ben-johns-hyperion-c2-cfs-14-pickleball-paddle) | Tem/mã hãng 17003 và phiên bản cần đối chiếu với trang nguồn; dữ liệu pilot chưa có mã biến thể hãng riêng. Thiếu tùy chọn vật liệu mặt. |
| 42 | `JOO-VISION-CGS-16` · JOOLA Vision CGS 16 mm | TB 221.13; Lõi 16; Dài 416.56; Rộng 185.42; Cán 139.7; Chu vi cán 107.95; Mặt Carbon Grip; Vật liệu lõi Response Honeycomb Polymer Core | [Hãng](https://joola.com/products/vision-cgs-16mm-pickleball-paddle) | Tem/mã hãng 18522 và phiên bản cần đối chiếu với trang nguồn; dữ liệu pilot chưa có mã biến thể hãng riêng. Thiếu tùy chọn dáng. |
| 43 | `JOO-HYP-CAS-16` · JOOLA Ben Johns Hyperion CAS 16 mm | TB 235.3; Lõi 16; Dài 419.1; Rộng 190.5; Cán 139.7; Chu vi cán 107.95; Mặt Carbon Abrasion (CAS); Vật liệu lõi Response Honeycomb Polymer Core; Dáng ELONGATED | [Hãng](https://joola.com/products/ben-johns-hyperion-cas-16mm-pickleball-paddle) | Tem/mã hãng 18500 và phiên bản cần đối chiếu với trang nguồn; dữ liệu pilot chưa có mã biến thể hãng riêng. |
| 56 | `JOO-600464` · Hyperion CFS 16mm Pickleball Paddle - New Blue | TB 238.14; Lõi 16; Dài 419.1; Rộng 190.5; Cán 139.7; Chu vi cán 107.95; Mặt carbon friction surface; Vật liệu lõi Thermoformed | [Hãng](https://joola.com/products/joola-hyperion-cfs) | Đối chiếu mã hãng 600464 / 600467 để xác nhận thông số áp dụng cho cả hai màu. Thiếu tùy chọn dáng. |
| 57 | `JOO-600273` · Perseus Heat Vision | TB 221.13; Lõi 16; Dài 419.1; Rộng 190.5; Cán 139.7; Chu vi cán 107.95; Mặt textured CF; Vật liệu lõi PP core | [Hãng](https://joola.com/products/joola-perseus-heat-vision-pickleball-paddle) | Đối chiếu mã hãng 600273 / 600377 để xác nhận thông số áp dụng cho cả hai màu. Thiếu tùy chọn dáng. |
| 58 | `JOO-600275` · Scorpeus Heat Vision | TB 221.13; Lõi 16; Dài 406.4; Rộng 203.2; Cán 133.35; Chu vi cán 107.95; Mặt textured CF; Vật liệu lõi PP core | [Hãng](https://joola.com/products/joola-scorpeus-heat-vision-pickleball-paddle) | Đối chiếu mã hãng 600275 / 600381 để xác nhận thông số áp dụng cho cả hai màu. Thiếu tùy chọn dáng. |
| 59 | `JOO-600277` · Agassi Edge Heat Vision | TB 221.13; Lõi 16; Dài 419.1; Rộng 190.5; Cán 139.7; Chu vi cán 107.95; Mặt textured CF; Vật liệu lõi PP core | [Hãng](https://joola.com/products/joola-agassi-edge-heat-vision-pickleball-paddle) | Đối chiếu mã hãng 600277 / 600385 để xác nhận thông số áp dụng cho cả hai màu. Thiếu tùy chọn dáng. |
| 60 | `JOO-604669` · Perseus POWER FX | TB 226.8; Lõi 16; Dài 419.1; Rộng 190.5; Cán 139.7; Chu vi cán 104.78; Vật liệu lõi EPP foam | [Hãng](https://joola.com/products/perseus-power-fx-pickleball-paddle) | Đối chiếu mã hãng 604669 / 604670 để xác nhận thông số áp dụng cho cả hai màu. Thiếu tùy chọn vật liệu mặt, dáng. |
| 77 | `JOO-600279` · Perseus Double Vision | TB 221.13; Lõi 16; Dài 419.1; Rộng 196.85; Mặt textured CF; Vật liệu lõi PP core | [Hãng](https://joola.com/products/perseus-double-vision) | Đối chiếu mã hãng 600279 / 600389 để xác nhận thông số áp dụng cho cả hai màu. Thiếu tùy chọn chiều dài cán, chu vi cán, dáng. |

## Thiếu dữ liệu kỹ thuật tối thiểu — 16 vợt

Chỉ xem xét xác minh những trường đã có bằng chứng sau khi đối chiếu đúng mẫu. Các SKU này chưa đạt Finder-ready dù được kích hoạt. Trọng lượng dung sai, khoảng phân loại hoặc giá trị không ghi là average tiếp tục giữ thiếu.

| ID | SKU · Mẫu | Thông số có bằng chứng theo gói | Bằng chứng | Còn thiếu / bước tiếp theo |
| ---: | --- | --- | --- | --- |
| 32 | `KAM-RX1-16` · Kamito RX1 16 mm | Lõi 16; Dài 419; Rộng 191; Cán 145; Chu vi cán 103; Mặt Carbon Toray; Vật liệu lõi Polypropylene Honeycomb Core | [Hãng](https://kamito.vn/products/vot-pickleball-rx1) | Average có nhãn hoặc đủ hai đầu khoảng đo. |
| 33 | `KAM-GENESIS-16` · Kamito Genesis 16 mm | Lõi 16; Dài 418; Rộng 190; Cán 145; Chu vi cán 103; Mặt Carbon Toray; Vật liệu lõi Stability Core | [Hãng](https://kamito.vn/products/vot-pickleball-kamito-genesis-16mm) | Average có nhãn hoặc đủ hai đầu khoảng đo. |
| 34 | `KAM-GENESIS-WB-16` · Kamito Genesis Wide Body 16 mm | Lõi 16; Dài 407; Rộng 202; Cán 142; Chu vi cán 103; Mặt Carbon Toray; Vật liệu lõi Stability Core; Dáng WIDEBODY | [Hãng](https://kamito.vn/products/vot-pickleball-kamito-genesis-wide-body-16mm) | Average có nhãn hoặc đủ hai đầu khoảng đo. |
| 35 | `KAM-DOMINUS-14` · Kamito Dominus 14 mm | Lõi 14; Dài 418; Rộng 190; Cán 145; Chu vi cán 103; Mặt Carbon Toray; Vật liệu lõi Foam EVA | [Hãng](https://kamito.vn/products/vot-pickleball-kamito-dominus-14mm) | Average có nhãn hoặc đủ hai đầu khoảng đo. |
| 36 | `KAM-DOMINUS-16` · Kamito Dominus 16 mm | Lõi 16; Dài 418; Rộng 190; Cán 145; Chu vi cán 103; Mặt Carbon Toray; Vật liệu lõi Foam EVA | [Hãng](https://kamito.vn/products/vot-pickleball-kamito-dominus-16mm) | Average có nhãn hoặc đủ hai đầu khoảng đo. |
| 37 | `KAM-TIAMO-16` · Kamito Tiamo 16 mm | Lõi 16; Dài 418; Rộng 190; Cán 136; Chu vi cán 103; Mặt Carbon Fiber; Vật liệu lõi PP Honeycomb + Foam | [Hãng](https://kamito.vn/products/vot-pickleball-kamito-tiamo) | Average có nhãn hoặc đủ hai đầu khoảng đo. |
| 38 | `KAM-ALPHA-16` · Kamito Alpha 16 mm | Lõi 16 | [Hãng](https://kamito.vn/products/vot-pickleball-kamito-alpha) | Trọng lượng hợp lệ, ≥2 kích thước/dáng và vật liệu/cấu tạo. |
| 39 | `KAM-ALPHAX-3S-16` · Kamito Alpha-X 3 sao 16 mm | Lõi 16; Dài 418; Rộng 190; Cán 145; Chu vi cán 103; Mặt GRIT.X SURFACE; Vật liệu lõi Cushion Core | [Hãng](https://kamito.vn/products/vot-pickleball-kamito-alpha-x-3-sao-16mm) | Average có nhãn hoặc đủ hai đầu khoảng đo. Mã ledger có dấu chấm cuối; đối chiếu tem. |
| 40 | `KAM-GAMMA2-16` · Kamito Gamma II 16 mm | Lõi 16; Dài 419; Rộng 189; Cán 141; Mặt Carbon Fiber T700; Vật liệu lõi Polypropylene Honeycomb Core | [Hãng](https://kamito.vn/products/vot-pickleball-kamito-gamma-16mm?view=amp) | Average có nhãn hoặc đủ hai đầu khoảng đo. |
| 78 | `ZOC-VOT-PICKLEBALL-ZOCKER-HP07-PRO-SERIES-BALANCE-DEN` · Zocker HP07 Pro Series Balance - Đen | Lõi 14.3; Dài 403.8; Cán 130; Chu vi cán 110; Mặt Raw Carbon Fiber T700 + Glass Fiber | [Hãng](https://zocker.vn/vot-pickleball-zocker-happy-hp07-pro-series-balance-black.html) | Average có nhãn hoặc đủ hai đầu khoảng đo. |
| 79 | `ZOC-VOT-PICKLEBALL-ZOCKER-HAPPY-HP03-GEN-2-DEN` · Zocker Happy HP03 Gen 2 - Đen | Lõi 16; Dài 417; Rộng 190; Mặt Raw Strikelayer T700 | [Hãng](https://zocker.vn/vot-pickleball-zocker-happy-hp03-gen-2-black.html) | Average có nhãn hoặc đủ hai đầu khoảng đo. |
| 80 | `JOO-600281` · Scorpeus Double Vision | TB 221.13; Lõi 16; Mặt textured CF; Vật liệu lõi PP core | [Hãng](https://joola.com/products/joola-scorpeus-double-vision-pickleball-paddle) | ≥2 kích thước/dáng đúng phiên bản. |
| 81 | `JOO-600283` · Hyperion Double Vision | TB 221.13; Lõi 16; Mặt Aramid | [Hãng](https://joola.com/products/joola-hyperion-double-vision-pickleball-paddle) | ≥2 kích thước/dáng đúng phiên bản. |
| 82 | `JOO-17099` · Beacon | Lõi 10 | [Hãng](https://joola.com/products/beacon-pickleball-paddle) | Trọng lượng hợp lệ, ≥2 kích thước/dáng và vật liệu/cấu tạo. |
| 83 | `JOO-601843` · x STEVE AOKI Perseus Pro V 16mm Limited Edition | Lõi 16 | [Hãng](https://joola.com/products/joola-perseus-pro-v-16mm-pickleball-paddle-steve-aoki-limited-edition) | Trọng lượng hợp lệ, ≥2 kích thước/dáng và vật liệu/cấu tạo. |
| 84 | `JOO-601861` · Hyperion Pro V Lea Jansen Gradient - Lime Green/Light Purple | Lõi 16 | [Hãng](https://joola.com/products/joola-hyperion-pro-v-lea-jansen-gradient-lime-green-light-purple-pickleball-paddle) | Trọng lượng hợp lệ, ≥2 kích thước/dáng và vật liệu/cấu tạo. |

Tra bổ sung có mục tiêu cho ID 80/81 tại đúng hai trang JOOLA đang lưu. Trang xác nhận phiên bản 16 mm nhưng không tìm thấy nhãn Paddle Length trong nội dung truy cập, nên chưa bổ sung kích thước. [Scorpeus Double Vision](https://joola.com/products/joola-scorpeus-double-vision-pickleball-paddle) · [Hyperion Double Vision](https://joola.com/products/joola-hyperion-double-vision-pickleball-paddle)

## Chưa có hồ sơ kỹ thuật — 14 vợt

| ID · SKU | Phân loại và bước tiếp theo |
| --- | --- |
| 8 · `SPK-002` | Chốt Avatar Pro hay Pro Tour trước khi lấy datasheet. |
| 9 · `SPK-003` | Thiếu bằng chứng đúng Golden Horse Limited. |
| 10 · `SPK-004` | Giữ trạng thái xung đột về chiều dài/rộng, cán và khoảng trọng lượng. Chủ dự án cần tài liệu hãng cho revision đúng. |
| 11 · `SPK-005`, 13 · `SPK-007` | Nguồn bán lẻ chưa đủ cho weight và phiên bản tương ứng. |
| 12 · `SPK-006` | Đề xuất cũ gồm lõi 16 mm, Raw Carbon Fiber 3K và Polypropylene Honeycomb. Chờ duyệt và đối chiếu tem VH Sign. Thiếu trọng lượng và ≥2 kích thước/dáng. [Sypik VH Sign](https://sypik.com/blog/sypik-triton-pro-16mm-truong-vinh-hien?lang=vi) |
| 15 · `JOO-001`, 16 · `JOO-002`, 22 · `JOO-008`, 23 · `JOO-009` | Chờ mã sản phẩm hoặc tem phiên bản và độ dày. Với ID 23, kiểm từng màu và athlete. |
| 17 · `JOO-003`, 19 · `JOO-005` | Giữ HOLD. Cần xác nhận model/độ dày theo tem và ngữ nghĩa trọng lượng ở nguồn hãng. [JOOLA Kosmos](https://joola.com/collections/pro-v/products/kosmos-pro-v-pickleball-paddle) |
| 85 · `JOO-600481`, 86 · `JOO-600476` | Astral và Dash mới nhập, chưa có spec. Lấy datasheet đúng mã hãng rồi tạo hồ sơ ở phase được phép. |

Giữ các quyết định về xung đột và xác minh phiên bản của [Phase 6D.1–6D.2](phase-6d1-6d2-data-expansion-report.md) và phương pháp [Radar 6D.3](phase-6d3-radar-methodology-report.md).

## Dự kiến và smoke Admin

- **Hiện tại 5 Finder-ready.** Chỉ xác minh 20 hồ sơ ưu tiên, chưa kích hoạt, dự kiến vẫn **5 Finder-ready** nhưng có thể lên **25 recommendation_eligible**. Xác minh và kích hoạt cả 20, với giá/tồn kho hiện tại, dự kiến **25 Finder-ready**. Trần có điều kiện của nhóm đã có bộ tối thiểu là **34**, nếu cả 9 hồ sơ cần chốt phiên bản/phạm vi cũng qua đối chiếu, xác minh và kích hoạt. Không tính 16 hồ sơ còn thiếu hoặc các đề xuất cũ chưa đủ điều kiện.
- **Smoke Chrome desktop PASS, mẫu ID 52, `JOO-300823`.** Admin list hiển thị ảnh chính từ kho runtime sau khi cuộn tới dòng. Đã mở form sửa và đóng mà không lưu. Trang quản lý biến thể tải sản phẩm qua `/api/products/admin/52` và danh sách biến thể, cả hai HTTP 200. Storefront dùng phiên khách, danh sách không hiển thị mẫu và slug trực tiếp trả API 404. Đã chặn các phương thức ghi ở trình duyệt; không có request ghi phát sinh. Kiểm tra là smoke mẫu, không chạy lại UAT.
- **Chờ duyệt** danh sách 20 SKU ưu tiên và quy trình đối chiếu cho 9 SKU còn lại. Phase này không xác minh nguồn, kích hoạt sản phẩm hoặc chấm Radar.

## Phase 6D.2R.1 — Kết quả xác minh qua Admin API

Ngày 01/12/2026. **PASS, 20/20 hồ sơ ưu tiên và 20/20 nguồn đã VERIFIED.** Không còn hồ sơ DRAFT trong nhóm đã duyệt. Các nhóm khác giữ nguyên.

- **Bằng chứng.** Đối chiếu từng ID và SKU ở bảng ưu tiên với mã mẫu trong ledger, SKU hãng trong hồ sơ catalog, phiên bản, độ dày và từng giá trị gốc trích từ trang hãng đã lưu. Cả 20 trọng lượng có nhãn `Average Weight`. Backend xác nhận nguồn phủ 100% trường kỹ thuật đã nhập trước khi xác nhận hồ sơ. Không phát hiện mâu thuẫn trong nhóm đã duyệt. Ghi chú duyệt từng hồ sơ nêu rõ dựa trên tài liệu hãng và không kiểm tra tem vật lý.
- **Backup trước khi ghi.** `luzzshop_2026-12-01_01-35-15.sql`, 182.914 byte. SHA-256 `CA367F7A5A96C98E967F4E254861717E0FC893009C0CB2E8FC57C32EE798D45C`. Restore PASS trên clone `luzzshop_4d6b_restore_22772_1796063747264`; DDL, số dòng, checksum, constraints, FK, indexes và 4 trigger khớp baseline. Clone và tài khoản restore tạm đã dọn.
- **Thực thi.** Xác minh nguồn qua endpoint review rồi xác nhận từng spec qua `POST /api/admin/paddle-specs/:productId/confirm`. Lần preflight đầu dừng trước khi ghi vì Backend và Vite mở lại. Lượt sau tạm dừng đúng hai tiến trình, kiểm tra lại baseline, phiên MariaDB và backup, bật `read_only` tạm thời cho tài khoản thường và giới hạn Backend xác minh ở loopback. Thiết lập `read_only` đã được khôi phục. Không thay đổi thông số kỹ thuật, giá, tồn kho hoặc điểm Radar.
- **Postflight.** Có **25 technical_verified**, **25 recommendation_eligible**, **5 Finder-ready** và **0 Radar-ready**. Toàn catalog có 25 spec VERIFIED, 25 DRAFT, 26 nguồn VERIFIED và 25 PENDING. 5 hồ sơ VERIFIED cũ và nguồn cũ giữ nguyên từng trường. Dữ liệu ngoài 20 hồ sơ và 20 nguồn được xác minh khớp baseline. Vẫn có 134 sản phẩm, 342 biến thể, 112 sản phẩm chưa kích hoạt, 22 bảng và 4 trigger. Finder vẫn chỉ nhận ID 7, 18, 20, 21, 24 trước lọc theo câu trả lời người dùng.

| ID | SKU | Nguồn ID | Technical completeness |
| ---: | --- | ---: | ---: |
| 52 | JOO-300823 | 19 | 75.5% |
| 53 | JOO-300820 | 20 | 75.5% |
| 54 | JOO-300835 | 21 | 75.5% |
| 55 | JOO-300838 | 22 | 75.5% |
| 61 | JOO-300841 | 28 | 68% |
| 62 | JOO-17068 | 29 | 68% |
| 63 | JOO-17066 | 30 | 68% |
| 64 | JOO-600122 | 31 | 68% |
| 65 | JOO-600120 | 32 | 68% |
| 66 | JOO-600136 | 33 | 68% |
| 67 | JOO-600124 | 34 | 68% |
| 68 | JOO-600097 | 35 | 68% |
| 69 | JOO-300667 | 36 | 68% |
| 70 | JOO-300668 | 37 | 68% |
| 71 | JOO-300665 | 38 | 68% |
| 72 | JOO-300666 | 39 | 68% |
| 73 | JOO-601819 | 40 | 68% |
| 74 | JOO-601882 | 41 | 68% |
| 75 | JOO-601854 | 42 | 68% |
| 76 | JOO-600128 | 43 | 61% |

Backend xác minh tạm đã đóng. Backend và Vite thông thường vẫn dừng tại cuối lượt. Chờ nghiệm thu.
