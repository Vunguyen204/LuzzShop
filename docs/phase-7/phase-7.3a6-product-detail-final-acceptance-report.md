# Phase 7.3A.6 — Nghiệm thu tổng thể Product Detail

**Kết luận đề xuất: PASS & CLOSED cho phạm vi Phase 7.3A đã thống nhất. A.1 giữ DEFERRED.**

## Trạng thái và bằng chứng tái sử dụng

| Subphase | Trạng thái | Bằng chứng |
| --- | --- | --- |
| A.1 — Product Gallery | DEFERRED | Gallery và migration cũ đã được gỡ khỏi phạm vi. Ảnh đại diện, ảnh biến thể, ảnh dự phòng và lightbox giữ theo bằng chứng trước. [Báo cáo A.1](phase-7.3a1a-product-gallery-backend-report.md) |
| A.2 — Product Information | PASS | Thông tin, thương hiệu, mô tả, giá, thông số đã xác minh, CTA Paddle Finder và lỗi tải chi tiết. [Báo cáo A.2–A.3](phase-7.3a2-a3-product-detail-verification-report.md) |
| A.3 — Purchase Actions | PASS | Chọn biến thể và số lượng, ghi giỏ, Mua ngay, từ chối biến thể ngừng bán và giữ hotfix A1 tại Checkout. [Báo cáo A.2–A.3](phase-7.3a2-a3-product-detail-verification-report.md) |
| A.4 — Related Products | PASS | Cùng danh mục, ưu tiên thương hiệu, giới hạn tối đa bốn sản phẩm có tồn khả dụng và ẩn khu vực khi API lỗi. [Báo cáo A.4](phase-7.3a4-related-products-report.md) |
| A.5A–A.5C — Product Reviews | PASS | Phân quyền, quyền đã mua, ghi và kiểm duyệt trên MariaDB cách ly, migration UP/DOWN, phục hồi bản sao lưu và smoke chỉ đọc trên database chính. [Báo cáo A.5](phase-7.3a5-product-reviews-report.md) |
| A.6 — Integration & UAT | PASS | Kiểm thử Chrome bổ sung và đối chiếu database chỉ đọc bên dưới. |

## Kiểm thử bổ sung

- **Phân trang đánh giá trên Chrome 1440px và 390px mô phỏng.** API Reviews thật chạy với migration 009 trên MariaDB cách ly. Fixture có 23 đánh giá hiển thị và 2 đánh giá ẩn, mỗi người viết có đơn Completed chứa sản phẩm. Trang 1 có 20 đánh giá, trang 2 có 3. Đối chiếu đủ 23 mục theo đúng thứ tự, không trùng, không bỏ sót và không lộ mục đã ẩn. Cả hai trang hiển thị 23 lượt và điểm trung bình toàn bộ 4,5/5 sau làm tròn. Nút Trang sau tắt ở trang cuối và không tràn ngang.
- **Điều hướng và trạng thái.** Từ trang 2 của sản phẩm Alpha, mở Beta qua Related Products. Beta chỉ hiển thị đánh giá của chính nó. Quay lại Alpha mở đúng trang 1. Kiểm tra thêm giá hiện tại, giá gốc, ảnh dự phòng, thông số độ dày lõi 16 mm từ hồ sơ đã xác minh và liên kết Paddle Finder.
- **Điểm giao nhau với thao tác mua.** Alpha chỉ cho chọn biến thể đang bán. Chuyển sang Green, đặt số lượng 2 và xác minh đúng biến thể cùng số lượng đã vào giỏ cục bộ. Trên Gamma, mô phỏng cả API Reviews và Related Products trả 503. Trang hiện lỗi Reviews, ẩn Related Products và không hiện đánh giá cũ. Mua ngay vẫn đưa đúng biến thể đến Checkout. Kiểm thử dừng trước khi đặt đơn.

## Bảo toàn hệ thống và giới hạn

- Database chính được kiểm tra bằng giao dịch chỉ đọc. Kết quả có 23 bảng, 4 trigger, 0 đánh giá và không có bảng Gallery. SHA-256 của migration 009 UP khớp bằng chứng A.5C và 009 hiện hành dành cho `product_reviews`.
- Đối chiếu source có trọng tâm xác nhận A1 vẫn kiểm tra trạng thái sản phẩm và biến thể trong Checkout, A5 vẫn trả thông báo an toàn từ route Category. `git diff --check` PASS. Không sửa source, không ghi database chính và không chạy lại full suite, lint hoặc build.
- Chrome mobile dùng viewport mô phỏng. Bằng chứng mới cho ảnh bao phủ fallback. Ảnh đại diện, ảnh biến thể và lightbox tái sử dụng bằng chứng trước. Dữ liệu đánh giá kiểm thử chỉ tồn tại trên MariaDB cách ly.

Dừng chờ phê duyệt trước Phase 7.3B.
