# Phase 6D.0D.3 — Chuẩn bị ảnh danh mục

Ngày rà soát 30/11/2026. **Validation workbook PASS. Image readiness BLOCKED.** Đã tái sử dụng workbook 112 sản phẩm, dữ liệu nguồn và checkpoint 6D.0D.2C. Không thu thập thêm sản phẩm hoặc chạy lại UAT 6D.0C.3.

| Hạng mục | Kết quả |
|---|---:|
| Sản phẩm / biến thể | 112 / 258 |
| Sản phẩm có URL ứng viên ảnh chính | 112/112, tăng 6 |
| Sản phẩm có URL ứng viên ảnh phụ | 33/112 |
| Sản phẩm có ảnh chính đã cấp quyền và đóng gói | 0/112 |
| Sản phẩm có ảnh biến thể đã cấp quyền và đóng gói | 0/112 |
| Tệp ảnh / dung lượng | 0 / 0 byte |

## Sáu URL bổ sung

| Mã | Bằng chứng định danh |
|---|---|
| P-010 | Metadata trang JOOLA Hyperion C2 CFS 14 mm, tên file ghi mã 17003. [Trang hãng](https://joola.com/products/ben-johns-hyperion-c2-cfs-14-pickleball-paddle) |
| P-011 | Metadata JOOLA Vision CGS 16 mm, tên file ghi mã 18522. [Trang hãng](https://joola.com/products/vision-cgs-16mm-pickleball-paddle) |
| P-012 | Metadata JOOLA Hyperion CAS 16 mm, tên file ghi mã 18500. [Trang hãng](https://joola.com/products/ben-johns-hyperion-cas-16mm-pickleball-paddle) |
| P-020 | Trang hãng trả 404 khi truy cập HTML. Trang VnShop có ảnh metadata đúng Pro Tour Bag màu xanh rêu, khớp biến thể V-002 của pilot. Giữ làm ứng viên theo màu, ưu tiên ảnh hãng nếu được cấp. [Trang VnShop](https://vnshop.vn/products/tui-pickleball-kamito-pro-tour-bag-xanh-reu-ID134244?sku=2605V007249) |
| M-080 | Metadata Kamito X-Force hộp 3 quả, không dùng ảnh của quy cách hộp 6. [Trang hãng](https://kamito.vn/products/bong-thi-dau-pickleball-kamito-x-force-hop-3-qua) |
| M-081 | Metadata Kamito Túi Thể Thao Pickleball XL, mã KMTUI240929. [Trang hãng](https://kamito.vn/products/tui-the-thao-pickleball-kamito-xl) |

Các URL mới lấy từ HTML/metadata, có đối chiếu model hoặc màu theo trang. Biến thể V-002 được kiểm tra với khóa workbook. Phiên bản ảnh cùng URL chỉ khác tham số kích thước không tính thành ảnh phụ. Chưa đối chiếu trực quan file hoặc kiểm tra hash nội dung vì chưa tải ảnh.

## Quyền sử dụng và blocker theo nhóm

| Nguồn ảnh dự kiến | Sản phẩm | Tình trạng |
|---|---:|---|
| JOOLA | 36 | Điều khoản có mục bản quyền, chưa tìm thấy quyền dùng lại bộ ảnh catalog trong app LuzzShop. Xin quyền theo danh sách SKU hoặc nhận bộ ảnh phù hợp từ đầu mối được ủy quyền. [Điều khoản JOOLA](https://joola.com/pages/terms-conditions) |
| Kamito | 62 | Chưa thấy quyền sử dụng công khai trong các nguồn rà soát. Xin một lần theo bộ SKU và phạm vi sử dụng hoặc xin bộ tài sản chính hãng. [Đầu mối hãng](https://kamito.vn/pages/dai-ly) |
| ASICS Việt Nam | 10 | Điều khoản phân biệt sử dụng cá nhân phi thương mại với các mục đích khác cần chấp thuận bằng văn bản. Chưa có xác nhận cho đóng gói, tối ưu và hiển thị trên app đồ án. [Điều khoản ASICS](https://www.asics.com/vn/vi-vn/customer-service/disclaimer/disclaimer.html) |
| Zocker | 3 | Trang có thông báo bản quyền. Chưa có căn cứ cho tái sử dụng ảnh, cần xin gộp ba SKU. [Zocker](https://zocker.vn/) |
| VnShop | 1 | Chưa xác định quyền cấp lại và chủ sở hữu đối với ảnh Pro Tour Bag. Ưu tiên ảnh từ bộ tài sản Kamito. [Trang ảnh ứng viên](https://vnshop.vn/products/tui-pickleball-kamito-pro-tour-bag-xanh-reu-ID134244?sku=2605V007249) |

Rà nguồn thay thế chưa tìm được ảnh có giấy phép phù hợp khớp model trong phạm vi kiểm tra. Mục đích đồ án được dùng để mô tả phạm vi xin quyền. Không dùng mục đích đó làm căn cứ tự động tải hoặc tái xuất bản. Có thể xin một xác nhận/đợt giao ảnh theo nhóm, gồm danh sách SKU, mục đích trình diễn, nơi lưu/hiển thị và quyền chuyển đổi định dạng. Sau đó cập nhật `permission_reference` cho đúng các SKU được cấp. Chỉ các ngoại lệ khác model, thiếu mã hoặc mơ hồ quyền mới cần duyệt riêng. Không gửi yêu cầu ra ngoài trong phase này.

## Workbook, gói ảnh và validation

- Workbook bàn giao giữ đúng bảy sheet và marker tiếng Việt v2. Dữ liệu parser đọc được trùng workbook nguồn, gồm 112 sản phẩm, 258 biến thể và 0 dòng Hình ảnh. Workbook nguồn giữ nguyên SHA-256. Sheet Hướng dẫn ghi rõ trạng thái chờ quyền, dù tên tệp theo tên bàn giao yêu cầu.
- Validator hiện hành chạy `parseWorkbook → resolveNames → validateSheets → validateCatalog` trong transaction READ ONLY trên MariaDB 11.5.2. **0 lỗi, 0 cảnh báo.** Kiểm tra khớp SKU, mã liên kết và biến thể giữa manifest với workbook. Workbook dưới 5 MiB, không khai báo ảnh thiếu hoặc ảnh dư. Không gọi confirm, không chạy migration hoặc dùng kho ảnh chính.
- Không có gói ảnh nhị phân để tải lên vì 0/112 sản phẩm có ảnh đủ quyền. Việc kiểm thử định dạng, checksum, khớp trực quan và giới hạn multipart của **gói có ảnh** chờ có file được cấp quyền. PASS ở trên chỉ áp dụng cho workbook với danh sách upload ảnh trống.
- Khi được cấp quyền, tải theo URL manifest ra thư mục staging riêng. Kiểm tra loại thực JPG/JPEG, PNG hoặc WebP tĩnh, ảnh tối đa 20 MP, mỗi file tối đa 5 MiB và toàn bộ multipart tối đa 150 MiB/450 ảnh. Tối ưu WebP theo tỷ lệ trong khung tối đa 800×800 và mục tiêu dưới 200 KB nếu phù hợp. Giữ watermark, băm SHA-256, loại file trùng và dùng contact sheet để rà model/màu. Điền ảnh theo SKU và mã biến thể vào sheet, gửi workbook cùng tệp riêng trong trường `images[]`. Gallery tiếp tục ở checkpoint ngoài workbook.

[Workbook](../../outputs/phase-6d0d3/catalog-112-products-with-images.xlsx) · [Manifest và checkpoint quyền ảnh](../../outputs/phase-6d0d3/catalog-image-manifest.json). Dừng chờ nghiệm thu và quyền ảnh theo nhóm.

## Phase 6D.0D.3A — Educational Demo Image Acquisition

**Workbook validation PASS. Image acquisition BLOCKED.** Ngày 30/11/2026, rà ngắn theo nhóm nguồn, tài liệu quyền sử dụng trong workspace và nguồn ảnh mở theo model đại diện. Chưa tìm thấy giấy phép hoặc cấp quyền phù hợp với việc tải, tối ưu và hiển thị ảnh trong LuzzShop trên localhost để học tập và bảo vệ đồ án. Tái sử dụng toàn bộ checkpoint URL, không thu thập lại danh mục.

| Nhóm | Sản phẩm chờ | Phương án theo lô |
|---|---:|---|
| JOOLA | 36 | Xin bộ ảnh đúng SKU từ hãng/nhà phân phối, kèm phạm vi sử dụng đồ án. [Điều khoản hãng](https://joola.com/pages/terms-conditions) |
| Kamito | 62 | Xin quyền cho một danh sách SKU hoặc nhận một bộ ảnh được cấp quyền từ đầu mối hãng. [Đầu mối Kamito](https://kamito.vn/pages/dai-ly) |
| ASICS Việt Nam | 10 | Xin chấp thuận bằng văn bản cho sao chép, tối ưu và hiển thị theo phạm vi demo. [Điều khoản ASICS](https://www.asics.com/vn/vi-vn/customer-service/disclaimer/disclaimer.html) |
| Zocker | 3 | Xin gộp quyền dùng cho ba SKU từ Zocker/KOJI. [Trang hãng](https://zocker.vn/) |
| VnShop | 1 | Ưu tiên ảnh Pro Tour Bag do Kamito cấp quyền. Nếu dùng ảnh VnShop, cần xác định chủ sở hữu và quyền cấp lại. [Trang ứng viên](https://vnshop.vn/products/tui-pickleball-kamito-pro-tour-bag-xanh-reu-ID134244?sku=2605V007249) |

Manifest đã bổ sung phạm vi dự kiến, đơn vị đăng ảnh, chủ sở hữu đã kiểm chứng, phạm vi quyền đã xác nhận và quyết định theo nhóm. Trường chủ sở hữu và phạm vi quyền vẫn trống khi chưa xác nhận. Giữ 112 URL ứng viên ảnh chính và 33 sản phẩm có ứng viên ảnh phụ. **0 ảnh đã tải, 0 sản phẩm có ảnh chính hoặc ảnh biến thể đã đóng gói, tổng 0 byte.** Không tạo ZIP rỗng, contact sheet hoặc dòng mapping ảnh khi chưa có tệp được phép sử dụng.

Workbook hiện hành được giữ nguyên. Validator chạy lại chỉ đọc và trả **0 lỗi, 0 cảnh báo** cho 112 sản phẩm, 258 biến thể và 0 dòng Hình ảnh. Validation ảnh nhị phân và hiển thị đúng model **NOT RUN** vì chưa có gói ảnh. Một lựa chọn trình diễn trong lúc chờ là dùng placeholder trung tính ghi **Chưa có ảnh sản phẩm** ở cấp giao diện hoặc dùng ảnh tự chụp đúng model đã được người chụp đồng ý. Phase này chưa tạo placeholder hay sửa runtime. Chờ nghiệm thu và xác nhận quyền theo nhóm.

### Tiếp tục sau Phase 6D.0D.4 PASS

Đã tái sử dụng checkpoint và xét phạm vi demo localhost, gồm sao chép, tối ưu và hiển thị khi bảo vệ đồ án. Một giấy phép hoặc căn cứ sử dụng phù hợp theo nhóm SKU có thể đủ cho phạm vi này. Không yêu cầu giấy phép thương mại. Ngoại lệ phục vụ giảng dạy có điều kiện, nên chưa có căn cứ áp dụng ngoại lệ đó cho việc sao chép hàng loạt 112 ảnh vào catalog demo. Điều khoản ASICS dành cho sử dụng cá nhân, phi thương mại chưa xác nhận phạm vi trình diễn trước hội đồng. Kết quả theo nhóm vẫn là Kamito 62, JOOLA 36, ASICS 10, Zocker 3 và VnShop 1 đang chờ căn cứ phù hợp. [Luật 07/2022/QH15](https://vanban.chinhphu.vn/?classid=1&docid=206240&orggroupid=1&pageid=27160) · [Điều khoản ASICS](https://www.asics.com/vn/vi-vn/customer-service/disclaimer/disclaimer.html)

Manifest ghi quyết định tiếp tục. Không có nhóm đủ căn cứ để tải, nên gói vẫn có 0 tệp và 0 byte. Parser cục bộ xác nhận workbook còn nguyên payload 112 sản phẩm, 258 biến thể và 0 dòng Hình ảnh. Không kết nối database, tải ảnh, dựng mapping giả hoặc thay đổi runtime trong lượt này. Placeholder đã nghiệm thu ở 6D.0D.4 tiếp tục là ảnh dự phòng của giao diện.

### Chuẩn bị công cụ xử lý ảnh offline — 6D.0D.3A

**PASS với fixture. Chờ danh sách nguồn được duyệt hoặc bộ ảnh local.** Dùng lại manifest 112 sản phẩm. Không mở lại rà soát quyền hoặc tìm URL. [Script chuẩn bị ảnh](../../Database/scripts/prepare-product-import-images.js) · [Targeted test](../../Database/tests/prepare-product-import-images.test.js)

Tạo JSON policy. Một nhóm nguồn chỉ cần một `reference` và danh sách hostname ảnh được phép. Ảnh local dùng mã SKU, model **đúng chuỗi trong manifest**, tên file và mã biến thể nếu có. Có thể dùng cùng một căn cứ cho toàn bộ file thuộc cùng lô. Cấu trúc minh họa sau dùng tên miền thử, thay bằng dữ liệu được cấp trước khi chạy thật.

```json
{
  "approved_sources": {
    "publisher.example": {
      "reference": "Mã hoặc đường dẫn tài liệu cho phép dùng ảnh",
      "image_hosts": ["cdn.publisher.example"]
    }
  },
  "local_images": [
    {
      "sku": "KAM-RX1-16",
      "model": "RX1",
      "variant_key": null,
      "file": "kam-rx1-16-main.png",
      "reference": "Mã căn cứ của lô ảnh local"
    }
  ]
}
```

Từ root repository, chạy lệnh sau. Bỏ đối số thư mục ảnh cuối nếu chỉ dùng nguồn HTTPS.

```powershell
node Database/scripts/prepare-product-import-images.js outputs/phase-6d0d3/catalog-image-manifest.json outputs/phase-6d0d3/catalog-112-products-with-images.xlsx path/to/approved-images.json outputs/phase-6d0d3-package path/to/local-images
```

- Ảnh local được đối chiếu model và khóa biến thể. URL từ xa được ràng buộc với sản phẩm và trang đã có trong manifest, nhóm được duyệt và hostname ảnh cho phép. Với URL từ xa, đây là kiểm tra nguồn gắn với model theo metadata, không tự nhận dạng model bằng pixel. Tên biến thể chỉ dùng khi có khóa rõ ràng. Ảnh phụ gallery không được tự chuyển thành ảnh biến thể.
- Script dùng HTTPS, timeout, giới hạn byte và dừng ở phản hồi từ chối hoặc redirect. Shared validator kiểm tra nội dung. Đầu ra WebP tối đa 800×800 theo tỷ lệ, không cắt ảnh, dùng mục tiêu 200 KB và kiểm tra lại giới hạn Backend. Tệp được gắn tên theo SKU và vai trò, ghi SHA-256 và bỏ bản trùng theo byte ảnh đã tối ưu. File ngoại lệ có lý do trong manifest.
- Chạy lại cùng lệnh và thư mục để tiếp tục theo `checkpoint.json`. Các file đã hoàn thành được kiểm checksum và tái sử dụng. Chạy một tiến trình cho mỗi thư mục. Dùng thư mục đầu ra mới nếu thay đổi workbook, policy hoặc bộ file local. Kết quả gồm `catalog-with-images.xlsx`, `images/` và `package-manifest.json`. Kiểm tra mục `skipped` trước khi sử dụng. Bulk Import nhận XLSX và từng file rời trong `images[]`.
- Kết quả kiểm thử **1/1 PASS** bằng PNG tổng hợp tạo trong thư mục tạm và HTTPS mock. Đã kiểm tra ảnh chính, ảnh biến thể, giữ tỷ lệ 960×480 → 800×400, nguồn ngoài danh sách, HTTP 403, nội dung ảnh hỏng, trùng byte, bỏ tải lại file đã hoàn thành, checksum sai và model local không khớp. Parser xác nhận 112 sản phẩm, 258 biến thể và chỉ thay sheet Hình ảnh trong bản test. Validator hiện hành kiểm tra dữ liệu và mapping offline bằng danh mục tham chiếu trong workbook. Đối chiếu catalog trực tiếp với DB để dành cho preview khi import được phê duyệt.

Ảnh test đã dọn. Workbook và manifest danh mục thật giữ nguyên, không tải ảnh thật, không chạy database, sửa runtime, import, commit hoặc push.

## Thực thi thu thập ảnh — Phase 6D.0D.3A

### Phạm vi học tập cá nhân trên máy local

| Nguồn | Tải và lưu cá nhân | Trình diễn qua ứng dụng | Phân phối hoặc xuất bản | Ảnh tải |
| --- | --- | --- | --- | ---: |
| ASICS (10) | Điều khoản có ngoại lệ cho sử dụng cá nhân phi thương mại, gồm tải và điều chỉnh trong phạm vi đó. Kết nối CDN báo `EACCES`. Yêu cầu cấp quyền mạng bị bộ duyệt tự động từ chối vì lệnh tạo gói workbook và manifest cũ chưa xác nhận quyền tối ưu hay hiển thị trong ứng dụng. | Chưa xác nhận | Chưa xác nhận | 0 |
| Kamito (62) | Hồ sơ nguồn chưa ghi căn cứ tải và lưu cá nhân | Chưa xác nhận | Chưa xác nhận | 0 |
| JOOLA (36) | Hồ sơ nguồn có mục bản quyền nhưng chưa ghi căn cứ tải và lưu cá nhân | Chưa xác nhận | Chưa xác nhận | 0 |
| Zocker (3) | Thông báo bản quyền hiện có chưa ghi căn cứ tải và lưu cá nhân | Chưa xác nhận | Chưa xác nhận | 0 |
| VnShop (1) | Chưa rõ chủ sở hữu và căn cứ tải, lưu ảnh từ trang bán lẻ | Chưa xác nhận | Chưa xác nhận | 0 |

[Điều khoản ASICS Việt Nam, mục Sở hữu trí tuệ](https://www.asics.com/vn/vi-vn/customer-service/disclaimer/disclaimer.html)

Lượt chạy dùng manifest gốc và script hiện có, chỉ đưa 10 SKU ASICS vào danh sách thử tải. Đầu ra nằm trong thư mục tạm Windows ngoài Git và kho ảnh runtime. Script kiểm tra offline thành công workbook đầu ra với 0 ảnh. Tổng ảnh thu được là 0 byte. Chuyển WebP, đối chiếu trực quan và mapping ảnh thật còn chờ tệp nguồn. Quy trình dừng sau khi quyền mạng bị từ chối.

Ngày 30/11/2026, người quản lý phê duyệt thực hiện tải và xử lý trong phạm vi sử dụng phù hợp. Đối chiếu manifest hiện có cho thấy cả 112 URL ứng viên vẫn thiếu căn cứ sử dụng được ghi nhận và chưa có ảnh local thay thế.

| Nguồn | Sản phẩm | Điều kiện còn thiếu và cách xử lý theo nhóm |
| --- | ---: | --- |
| Kamito | 62 | Căn cứ cho phép sử dụng bộ ảnh đúng SKU trong đồ án. Có thể cung cấp một bộ ảnh local kèm căn cứ chung cho cả nhóm. |
| JOOLA | 36 | Căn cứ áp dụng cho bộ ảnh đúng model và phiên bản. Có thể dùng bộ ảnh chính thức có điều khoản phù hợp cho cả nhóm. |
| ASICS | 10 | Điều khoản sử dụng cá nhân đã ghi nhận chưa đủ để xác định phạm vi sao chép, tối ưu và trình chiếu khi bảo vệ đồ án. Cần căn cứ bao phủ các thao tác này hoặc bộ ảnh thay thế đúng model. |
| Zocker | 3 | Căn cứ sử dụng bộ ảnh đúng model trong đồ án. Có thể cung cấp một bộ ảnh local kèm căn cứ chung. |
| VnShop | 1 | Chưa xác định bên có quyền cấp phép sử dụng ảnh. Có thể thay bằng ảnh đúng model từ Kamito khi nhóm ảnh thay thế có căn cứ phù hợp. |

**Kết quả ảnh: BLOCKED.** Đã tải 0 ảnh, có 0/112 sản phẩm được đóng gói ảnh, tổng dung lượng 0 byte. Parser hiện hành đọc được workbook gồm 112 sản phẩm, 258 biến thể và 0 dòng ảnh. Kiểm tra trực quan, chuyển WebP và validation gói ảnh chưa chạy vì chưa có tệp ảnh đủ điều kiện. Workbook nguồn được giữ nguyên. Manifest ghi nhận riêng phê duyệt thực hiện và trạng thái căn cứ của từng nhóm.

## Phase 6D.0D.3B — Tối ưu ảnh và chuẩn bị gói kiểm tra local

**Validator offline PASS. Mức phủ ảnh 97/112.** Đã sao chép 112 ảnh gốc (10.397.216 byte) và hai nhật ký tải vào thư mục nghiên cứu cục bộ ngoài repository. `provenance.json` ghi SKU, model, URL, mã HTTP, dung lượng và SHA-256 ảnh gốc. Tất cả 112 ảnh giải mã được.

Đã xem sáu bảng ảnh theo SKU, đối chiếu danh mục, model và màu nhìn thấy với manifest và workbook. Độ dày lõi và các phiên bản có ngoại hình giống nhau dựa vào metadata nguồn vì ảnh mặt vợt không đủ để phân biệt. Script hiện có xử lý 112 ảnh đầu vào, xuất 111 WebP ứng viên (1.616.554 byte) và phát hiện một cặp trùng byte. Gói cuối giữ 97 WebP, giảm từ 9.231.750 xuống 1.456.244 byte trên cùng tập ảnh (giảm 84,2%).

| Kết quả rà soát | SKU |
| --- | --- |
| Ảnh trùng giữa hai phiên bản Dominus | `KAM-DOMINUS-16` trùng với `KAM-DOMINUS-14`. Script giữ ảnh cho bản 14 theo thứ tự manifest và bỏ mapping bản 16. Cần ảnh riêng hoặc xác nhận hai phiên bản dùng chung ảnh. |
| Màu ảnh khác hoặc chưa đối chiếu được với các màu trong workbook | `KAM-SHORT-TRINH3-M`, `KAM-KMGP250311-36`, `KAM-KMGP260721-38`, `KAM-KMGP260821-37`, `KAM-KMAP262850-S`, `KAM-KMAT263926-S`, `KAM-KMAT261511-S`, `KAM-KMQS260170-S`, `KAM-KMAH260650F-S`, `KAM-KMAP262423-S`, `KAM-KMAT263850-S`, `KAM-KMQS260223-S`, `KAM-KMTUI260255`, `KAM-KMTAT260340-22-27`. |

Gói `pre-import-review` gồm `catalog-with-images.xlsx`, `images/` và `package-manifest.json`. Đối chiếu giá trị các sheet ngoài Hình ảnh xác nhận đủ 112 sản phẩm và 258 biến thể, nguyên dữ liệu kỹ thuật, nguồn, giá và tồn kho. Cả 97 dòng mapping là ảnh chính sản phẩm, có đúng tệp WebP, SHA-256 khớp, tỷ lệ được giữ trong giới hạn làm tròn pixel và kích thước không vượt 800 × 800. Toàn bộ ảnh trong gói dưới 200.000 byte.

Gói dành cho kiểm tra offline trước nhập liệu. Trạng thái quyền dùng ảnh qua ứng dụng và phân phối công khai vẫn chưa xác nhận. Bản workbook nguồn, manifest nguồn và các nhật ký tải được giữ nguyên.

## Phase 6D.0D.3C — Bổ sung 15 ảnh chính

**PASS offline.** Chỉ tra 15 trang Kamito cho các SKU còn thiếu và chọn ảnh từ tùy chọn màu khớp workbook. Cả 15 ảnh tải thành công (HTTP 200), được rà soát trực quan và tối ưu bằng script hiện có. Với `KAM-DOMINUS-16`, ảnh màu Xám khói lấy từ tùy chọn màu trên trang chính thức ghi phiên bản 16 mm, không suy ra độ dày từ ảnh. SHA-256 của ảnh WebP mới khác ảnh Dominus 14.

Gói rà soát cục bộ `pre-import-review` có **112/112 ảnh chính**, tổng **1.678.460 byte** ảnh WebP. Đã giữ nguyên byte và xác minh SHA-256 của 97 ảnh cũ. Gói vẫn có 112 sản phẩm, 258 biến thể và các giá trị ngoài sheet Hình ảnh khớp workbook nguồn. Cả 112 mapping đều ở cấp sản phẩm. Validator offline trả **0 lỗi, 0 cảnh báo**, không còn SKU thiếu ảnh hoặc ảnh trùng checksum.

Nhật ký URL nguồn, ảnh gốc và bảng ảnh đối chiếu nằm cùng thư mục local cấp trên gói. Phạm vi chỉ dùng để rà soát offline. Quyền trình diễn trong ứng dụng và phân phối công khai vẫn chưa xác nhận.
