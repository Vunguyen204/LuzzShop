# Phase 6D.0D.1 — Quy hoạch danh mục và đánh giá nguồn

Ngày khảo sát 30/11/2026. Đã xác minh kết nối `luzzshop` trên MariaDB 11.5.2 bằng SELECT. Mục tiêu đề xuất là **150 hồ sơ sản phẩm**, gồm 22 hồ sơ hiện có và 128 hồ sơ bổ sung dự kiến. Màu và kích cỡ được tính ở cấp biến thể. Số sản phẩm có thể mở bán phụ thuộc phê duyệt nguồn hàng, giá, tồn kho và nội dung.

## 1. Danh mục hiện tại và cơ cấu đề xuất

Toàn bộ 22 sản phẩm và 84 biến thể hiện có đều ở trạng thái hoạt động. Có 22 SKU khác nhau theo đối chiếu database, không có SKU NULL hoặc trống. Có 21 biến thể vợt và 63 biến thể giày.

| Nhóm hiện tại | ID | Hiện có | Đang bán / ngừng bán | Mục tiêu | Bổ sung |
|---|---:|---:|---:|---:|---:|
| Vợt Picklebal | 1 | 17 | 17 / 0 | 80 | 63 |
| Giày Pickleball | 2 | 5 | 5 / 0 | 25 | 20 |
| Trang phục Pickleball › Áo | 6 | 0 | 0 / 0 | 15 | 15 |
| Trang phục Pickleball › Quần | 5 | 0 | 0 / 0 | 10 | 10 |
| Phụ kiện | 7 | 0 | 0 / 0 | 20 | 20 |
| **Tổng** | | **22** | **22 / 0** | **150** | **128** |

Trang phục Pickleball (ID 3) là danh mục cha, không có sản phẩm gán trực tiếp. Sáu danh mục đang hoạt động. Dùng đúng tên hiện trong dropdown, kể cả cách viết **Vợt Picklebal**. Đề xuất phụ kiện gồm bóng theo quy cách đóng gói, quấn cán, bao và túi vợt. Dùng danh mục hiện có trong đợt đầu. Chỉ cân nhắc tách nhóm khi đủ hàng và có nhu cầu điều hướng.

| Thương hiệu hiện có | Đang bán / ngừng bán | Nhóm đang có |
|---|---:|---|
| Sypik | 7 / 0 | Vợt |
| Joola | 10 / 0 | Vợt |
| Kamito | 0 / 0 | |
| Kaiwin | 0 / 0 | |
| Zocker | 2 / 0 | Giày |
| Wika | 0 / 0 | |
| Asics | 3 / 0 | Giày |

Ưu tiên mở nhóm vợt, giày và trang phục Kamito cùng vợt Zocker nếu được duyệt nguồn hàng. Tiếp tục chọn JOOLA và Sypik theo khoảng trống thực tế. Selkirk/SLK là ứng viên bổ sung thương hiệu, còn chờ nhà cung cấp, quyền sử dụng tài sản và quy ước thương hiệu trong catalog. Kaiwin và Wika giữ trong danh sách xem xét khi có catalog chính hãng và đầu mối cung ứng rõ.

Với 80 vợt, dùng mục tiêu sơ bộ **25 phổ thông, 35 trung cấp, 20 cao cấp** để định hướng tìm nguồn. Người quản lý chốt ranh giới phân khúc sau khi có giá bán đã duyệt. Trong từng phân khúc, tìm mẫu được hãng mô tả cho người mới, người chơi thường xuyên và người chơi nâng cao, đồng thời phủ lối chơi kiểm soát, cân bằng và sức mạnh. Các định hướng này phục vụ chọn hàng. Chúng chưa phải kết luận hiệu suất hay dữ liệu scoring.

## 2. Mốc chống trùng và ưu tiên Finder

| Nhóm đã có | Model và SKU đối chiếu |
|---|---|
| Sypik | ID 7 Triton 5 Pro Ultimate 16 mm (`SPY027279`); 8 Avatar Ultimate Pro 16 mm (`SPK-002`); 9 Triton 5 Limited Golden Horse 16 mm (`SPK-003`); 10 Triton Pro 3 Ultimate (`SPK-004`); 11 Triton Pro 16 mm TLG Sign (`SPK-005`); 12 VH Sign (`SPK-006`); 13 bản thường (`SPK-007`). |
| JOOLA Pro V | ID 15 Agassi Andre Agassi Royal Blue (`JOO-001`); 16 Perseus Ben Johns Blaze Red (`JOO-002`); 17 Kosmos Tyson McGuffin Surge Green (`JOO-003`); 18 Scorpeus Collin Johns Club Green 16 mm (`JOO-004`); 19 Kosmos Federico Staksrud Surge Green (`JOO-005`); 20 Graf Steffi Graf Seaside Green 16 mm (`JOO-006`); 21 Perseus Simone Jardim Breeze Blue 16 mm (`JOO-007`). |
| JOOLA Pro IV | ID 22 Magnus Tyson McGuffin (`JOO-008`); 23 Hyperion (`JOO-009`); 24 Perseus (`JOO-010`). ID 23/24 đã có biến thể Asia Colorway và Vietnam Colorway. |
| Giày | ID 27 Zocker Aspire Speed (`ZOC-001`), 28 Swift Core (`ZOC002`); 29 ASICS GEL-RESOLUTION X (`ASC-001`), 30 COURT FF 3 (`ASC-002`), 31 SOLUTION SPEED FF 4 (`ASC-003`). Các biến thể hiện tại là màu và size 36–44 theo từng mẫu. |

Đối chiếu theo thương hiệu, mã hãng, thế hệ, lõi, hình dáng, chữ ký, phiên bản khu vực và colorway. Màu có thể dùng chung hồ sơ khi nhà cung cấp xác nhận cùng cấu hình. Nếu độ dày, cấu tạo hoặc phiên bản khác làm thay đổi thông số kỹ thuật, đề xuất hồ sơ riêng sau khi xác minh model. SKU và đường dẫn cần đối chiếu cả catalog đang bán và ngừng bán. Nếu một model đã tồn tại, đưa vào danh sách rà soát sản phẩm hiện có. Luồng Bulk Import chỉ tạo mới.

Kế thừa baseline 6D.1–6D.3 là 5 Finder-ready (7, 18, 20, 21, 24) và 0 Radar-ready. SELECT hiện tại xác nhận đúng 5 hồ sơ VERIFIED, 6 nguồn VERIFIED liên quan và cả 5 sản phẩm đều đang bán, có giá dương và tồn biến thể hoạt động dương. Giữ 10 ở trạng thái xung đột và 12/17/19 ở quy trình phê duyệt dữ liệu cũ. [Coverage 6D.1–6D.2](phase-6d1-6d2-data-expansion-report.md) · [Radar 6D.3](phase-6d3-radar-methodology-report.md)

Ứng viên ưu tiên Finder có định danh khớp hàng local, nguồn đủ cho mọi trường đã nhập, trọng lượng trung bình ghi rõ hoặc đủ hai đầu khoảng, độ dày lõi, tối thiểu hai trường kích thước/dáng và một trường vật liệu/cấu tạo. Sau xác minh kỹ thuật, Finder-ready còn cần đang bán, giá dương và tồn kho dương. Radar độc lập. RX1 16 mm và Genesis Wide Body 16 mm của Kamito là đầu mối cho lô thử vì có trang hãng riêng. Cần đối chiếu phạm vi màu và ý nghĩa dung sai trọng lượng trước khi lập payload. [Kamito RX1](https://kamito.vn/products/vot-pickleball-rx1) · [Kamito Genesis Wide Body](https://kamito.vn/products/vot-pickleball-kamito-genesis-wide-body-16mm)

## 3. Đánh giá nguồn

| Nguồn khảo sát | Khả năng thu thập và giới hạn |
|---|---|
| JOOLA hãng và kênh Việt Nam | Hãng có model, dòng, biến thể và thông số theo trang. Kênh Việt Nam hỗ trợ so thị trường, chứng từ và đại lý. Đối chiếu phiên bản và tem hàng local trước khi dùng thông số trang quốc tế. [JOOLA hãng](https://joola.com/pages/pickleball-paddles) · [Danh mục Việt Nam](https://joola.com.vn/san-pham/vot-pickleball) · [Đại lý tại Việt Nam](https://joola.com.vn/authorized-retailers) |
| Sypik hãng | Có trang riêng theo mẫu, ảnh và thông tin kỹ thuật. Rà bản màu và edition khi tên gần nhau. Trang sản phẩm có thể hiển thị hết hàng theo kênh của hãng. Trạng thái này chỉ là tín hiệu nguồn. [Danh mục vợt](https://sypik.com/paddles) · [Trang Triton 5 Pro Ultimate Bạc](https://sypik.com/product/vot-sypik-triton-5-pro-ultimate-bac) |
| Kamito và Zocker hãng | Kamito có catalog vợt, giày và trang phục, trang mẫu cho thông số, mã hãng, màu hoặc size. Zocker là đầu mối để đối chiếu vợt và giày, cần kiểm tra trang chi tiết và bảng biến thể theo mẫu được chọn. [Vợt Kamito](https://kamito.vn/collections/vot-pickleball) · [Giày Kamito](https://kamito.vn/collections/giay-pickleball) · [Kamito](https://kamito.vn/) · [Zocker](https://zocker.vn/) |
| ASICS Việt Nam và Selkirk hãng | ASICS hỗ trợ tra dòng, màu và giá tham khảo Việt Nam. Selkirk có trang sản phẩm với cấu hình, độ dày và khoảng trọng lượng. Cả hai cần xác nhận mã hàng thực nhận, nhà cung cấp và quyền sử dụng nội dung. [ASICS Việt Nam](https://www.asics.com/vn/en-vn/pickleball-shoes/?srule=Newest) · [Selkirk HALO Control](https://www.selkirk.com/products/slk-halo-control-pickleball-paddle?variant=41556946288742) |
| Nhà phân phối, bán lẻ và chứng nhận | Đối chiếu Pickleball Việt Nam và ShopVNB với danh sách đại lý của JOOLA tại Việt Nam. Yêu cầu báo giá, chứng từ, list mã, màu, size, quy cách, khả năng cung ứng và ảnh được phép dùng. Trạng thái chứng nhận chỉ tra khi cần công bố theo đúng model/edition và ngày tra cứu. [Pickleball Việt Nam](https://pickleball.vn/thong-tin/gioi-thieu.html) · [Danh sách đại lý JOOLA](https://joola.com.vn/authorized-retailers) · [USA Pickleball](https://equipment.usapickleball.org/paddle-list/) |

Ghi riêng giá hãng/nhà bán lẻ, tiền tệ, thị trường và ngày quan sát. Giá bán, giá cũ và tồn theo biến thể trong workbook chỉ lấy từ quyết định giá và số liệu kho của LuzzShop. Số 0 dùng khi kho xác nhận chưa có hàng khả dụng. Nếu chưa xác nhận giá hoặc tồn, giữ ứng viên ngoài file import. Ảnh ưu tiên tự chụp hoặc nhận từ bộ tài sản được hãng/nhà phân phối cấp quyền bằng văn bản. Lưu phạm vi quyền và người duyệt, viết mô tả tiếng Việt từ dữ kiện đã kiểm tra và dùng nội dung bên thứ ba khi được phép.

## 4. Chuẩn bị theo workbook tiếng Việt v2

| Dữ liệu | Có thể chuẩn bị bán tự động từ nguồn được phép | Cần người quản lý xác nhận |
|---|---|---|
| Sản phẩm và biến thể | Tên ứng viên, mã hãng, màu, size, thị trường, URL, phát hiện tên gần trùng. Ưu tiên catalog CSV/XLSX được cấp hoặc dữ liệu có cấu trúc theo điều khoản nguồn. | Model và phiên bản hàng nhận, thương hiệu/danh mục đúng dropdown, SKU, phân nhóm biến thể, tên bán, mô tả, giá và tồn thật. |
| Ảnh | Gợi ý ánh xạ màu và tạo tên tệp sau khi tài sản được cấp quyền. | Quyền sử dụng, ảnh đúng model/màu, chọn ảnh chính, tải tệp local cùng workbook. |
| Thông số và nguồn | Trích giá trị gốc, đơn vị, nhãn trường, URL và ngày truy cập. Quy đổi inch → mm, ounce → g theo quy định hiện hành; giữ giá trị gốc song song. | Phạm vi bằng chứng theo phiên bản, ngữ nghĩa trọng lượng, xung đột và từng trường được nguồn hỗ trợ. Hồ sơ nhập ở DRAFT, nguồn PENDING. |

- **SKU sản phẩm** đề xuất dạng `BRAND-MODEL-EDITION` bằng ASCII và lưu dạng text, tối đa 100 ký tự. Dùng mã phiên bản khi cần phân biệt. Giữ nguyên SKU hiện có, mã nhà cung cấp lưu ở cột **Mã model của hãng** hoặc hồ sơ đối chiếu. Kiểm tra SKU và đường dẫn theo collation thực tế ở preview.
- **Mã liên kết** dùng khóa ổn định trong workbook như `P-001`, **Mã biến thể** như `V-001` duy nhất trong từng sản phẩm. Chúng liên kết các sheet và dùng tối đa 64 ký tự ASCII gồm chữ, số, gạch nối hoặc gạch dưới.
- **Tên ảnh** dùng chữ ASCII, số, gạch nối, ví dụ `p-001-main.webp` hoặc `p-001-v-001.webp`. Tên trong workbook khớp tệp local, tránh dùng lại tên cho ảnh khác. Chuẩn bị JPG/PNG/WebP, tối đa 5 MiB mỗi tệp. Tách lô dựa trên 150 MiB tổng upload, 600 biến thể và 450 ảnh, đặc biệt với giày/trang phục nhiều màu/size. [Thiết kế workbook và giới hạn](phase-6d0a-bulk-import-design.md)

## 5. Quyết định cần phê duyệt

1. Chốt cơ cấu **80 vợt / 25 giày / 25 trang phục / 20 phụ kiện**, ranh giới ba phân khúc giá và các khoảng trống cần ưu tiên.
2. Chốt nhà cung ứng và thương hiệu được thu thập. Đề xuất dùng danh mục hiện tại, ưu tiên Kamito và Zocker, chỉ bổ sung Selkirk/SLK khi có đầu mối và quyền nội dung.
3. Chốt cấu trúc SKU, điều kiện gộp màu/size và tiêu chí tách phiên bản thành hồ sơ mới. Chỉ người có thẩm quyền duyệt giá, kho và quyền ảnh trước khi chuyển ứng viên thành dòng import.
4. Duyệt lô khảo sát thử **15–20 ứng viên**, ưu tiên vợt có datasheet, sau đó mở rộng theo các nhóm đủ bằng chứng và nguồn cung. Báo cáo tỷ lệ ứng viên có định danh, ảnh hợp lệ, giá/tồn đã duyệt và bộ thông số đủ điều kiện trước khi tăng quy mô.

Giai đoạn này kết thúc ở quy hoạch và lấy mẫu nguồn. Không tạo workbook lô, nhập dữ liệu, sửa runtime hoặc schema.
