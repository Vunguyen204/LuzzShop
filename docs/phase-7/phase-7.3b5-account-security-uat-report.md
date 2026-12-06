# Phase 7.3B.5 — Nghiệm thu bảo mật tài khoản

## Môi trường và dữ liệu

- Nhánh `develop`, HEAD `0756f0a1bab6dc17438792cb9ff271c8072ce043`. MariaDB chính `luzzshop` đã có migration 013, 25 bảng và 4 trigger. Frontend và Backend chạy local. Mailpit v1.34.1 lắng nghe trên loopback, SMTP 1025 và Web UI 8025.
- Sao lưu trước UAT (lưu trong hồ sơ local), 208.883 byte, SHA-256 `5e2f8a596a995bdbcbdcf5fe342fa7e35af932e96efa6253ff4bb9136780c9b0`. Phục hồi trên tiến trình MariaDB cách ly đạt. Cấu trúc, số dòng, checksum 25 bảng và chữ ký 4 trigger khớp với nguồn trước UAT.
- Ba email chưa tồn tại trước UAT. Giữ lại Customer A, Customer B và Admin. Customer dùng API đăng ký thật. Admin được tạo bằng truy vấn tham số hóa với mật khẩu băm, vai trò Admin có sẵn. Bốn địa chỉ UAT được giữ lại cho Customer A.

## Kết quả

| Nhóm | Môi trường chính | Bằng chứng cách ly và giới hạn |
| --- | --- | --- |
| TC-001 | **PASS theo tiêu chí đăng ký email mới và trùng đã ghi nhận.** Thiếu họ tên bị từ chối. Email mới tạo đúng một Customer, kể cả khi payload gửi vai trò Admin. Đăng ký trùng bị từ chối, đăng nhập mới thành công. | Kiểm tra dữ liệu sai trên môi trường chính dùng trường bắt buộc bị thiếu. Backend đăng ký hiện chỉ kiểm tra đủ trường, xác thực định dạng email nằm ngoài bằng chứng TC-001 lần này. |
| B.1 | **PASS.** Sai mật khẩu hiện tại bị từ chối. Đổi hợp lệ thu hồi JWT, mật khẩu cũ đăng nhập thất bại và mật khẩu mới hoạt động. Customer bị từ chối API Admin, Admin truy cập được. Chrome 1440px đổi qua form, quay lại Login và giữ giỏ. | Tái sử dụng kiểm thử đồng thời và rollback B.1R/B.4B. Form có xác thực ở Chrome 390px lần này **NOT RUN**, có bằng chứng cách ly B.1R. |
| B.2 | **PASS cho Backend và Mailpit.** Nhận thư thật trong sandbox, dùng liên kết lấy token và đặt lại qua API. Token đã dùng, JWT cũ và mật khẩu cũ đều bị từ chối. Mật khẩu mới đăng nhập được, email tồn tại và không tồn tại nhận cùng phản hồi. Chrome 390px tải trang Quên mật khẩu và Đặt lại mật khẩu khi thiếu token. | Luồng mở liên kết thật và gửi form trong Chrome trên môi trường chính **NOT RUN**. Luồng này đã PASS cách ly ở 390px và 1440px. Tái sử dụng bằng chứng token hết hạn/sai, đồng thời, lỗi SMTP, rate limiting, rollback và vô hiệu hóa sau đổi mật khẩu. |
| B.3 / TC-002 | **PASS cho quyền sở hữu sổ địa chỉ.** A thêm, đọc lại, sửa, đặt mặc định và xóa. Địa chỉ đầu tiên tự làm mặc định, địa chỉ thứ sáu bị từ chối, xóa mặc định chọn đúng bản ghi còn lại. Danh sách B không chứa địa chỉ A. Sửa, xóa và đặt mặc định chéo đều trả 404, Guest trả 401. Chrome 1440px hiển thị sổ địa chỉ và Checkout chọn địa chỉ mặc định, địa chỉ khác, rồi chuyển sang nhập tay. | Tạo đơn hoàn chỉnh và xác minh snapshot trên môi trường chính **NOT RUN** theo giới hạn UAT. Đã PASS cách ly. Chrome 390px kiểm tra Account Center/Sổ địa chỉ có xác thực lần này **NOT RUN**, tái sử dụng B.3C. |
| B.4 | **PASS cho luồng khóa/mở khóa.** Admin khóa Customer, bị từ chối khi tự khóa tài khoản Admin. Customer và Guest bị từ chối API quản trị. Customer bị khóa không đăng nhập được, JWT cũ bị từ chối ở Address Book và Checkout. Không thể nâng quyền Customer đang khóa. Forgot Password giữ phản hồi trung tính, không tạo token khi khóa. Token phát hành trước khóa và JWT cũ vẫn vô hiệu sau mở khóa. Đăng nhập mới thành công. Chrome 390px khóa/mở khóa Customer B, không tràn ngang. | Tái sử dụng chứng cứ B.4B về cạnh tranh giao dịch, bảo vệ Admin và Checkout. Với một Admin UAT, ca tự khóa cũng là ca khóa đích Admin. Từ chối khóa một Admin khác đã có bằng chứng cách ly. |

## Đối chiếu sau UAT

- Vẫn có 25 bảng và 4 trigger. Có 8 tài khoản, 0 tài khoản bị khóa. Tất cả cột của 5 tài khoản cũ khớp bản phục hồi. DDL, số dòng và checksum của 22 bảng ngoài phạm vi ghi khớp, gồm đơn hàng, chi tiết đơn, tồn kho và đánh giá. Bản ghi sổ địa chỉ và reset mới chỉ thuộc Customer A. Không có reset token còn hiệu lực. Trình duyệt UAT đã đăng xuất.
- Khi Backend khởi động lại, cấu hình sandbox chưa có trong tiến trình và sender thử ban đầu bị chính sách từ chối. Đã khởi động Backend với cấu hình loopback và sender `@example.test` theo quy tắc hiện có. Để tiếp tục sau khi tiến trình kiểm thử thoát, thông tin xác thực đã được cấp lại có giới hạn theo ID, email và vai trò của ba tài khoản UAT, đồng thời tăng phiên bản phiên. Không sửa source hoặc cấu hình lưu trên đĩa.
- Không tạo đơn hàng, không gửi thư ra Internet. `git diff --check` đạt.

**B.5 PARTIAL. Phase 7.3B CONDITIONAL PASS & CLOSED.** Các luồng nghiệp vụ chính có bằng chứng trên database chính. Phần Chrome còn thiếu và việc tạo đơn hoàn chỉnh trên database chính giữ **NOT RUN** và chuyển sang Phase 7.6. TC-001 đạt theo tiêu chí đăng ký mới/trùng trong hồ sơ rà soát. TC-002 đạt phạm vi cập nhật địa chỉ chính chủ; phần Checkout tạo đơn có snapshot chỉ được xác minh trên MariaDB cách ly. Dừng chờ phê duyệt Git Checkpoint.

## 7.3BC.R.2 — Đóng các điều kiện nghiệm thu

- Backup trước ghi và phục hồi MariaDB cách ly **PASS**. Bản sao lưu local có SHA-256 `1d56a97c268702a7145874958370edda1b7c315276115046c4dd644049317ca5`. DDL, số dòng, checksum 26 bảng và chữ ký 4 trigger khớp.
- Customer A và Admin được khôi phục qua Mailpit bằng form Chrome. Cả hai liên kết đã dùng đều bị từ chối khi gửi lại. Customer A hoàn tất Forgot/Reset, đổi mật khẩu qua form ở 390px, được chuyển về Login, mật khẩu trước bị từ chối và đăng nhập lại thành công. Dùng bằng chứng trực tiếp JWT cũ bị Backend từ chối của B.5 cho kiểm tra token sau đổi mật khẩu. Customer B không cần khôi phục. Trong thao tác tự động, công cụ Chrome ghi URL chuyển trang reset đầu tiên vào nhật ký công cụ. Token tương ứng đã được tiêu thụ ngay và phép thử tái sử dụng trả 400. Không sao chép URL vào báo cáo.
- Account Center/Sổ địa chỉ Chrome 390px đọc đúng địa chỉ mặc định. Customer A sửa địa chỉ qua API chính thức và đọc lại snapshot của đơn UAT #18 để xác nhận tên, điện thoại và địa chỉ cũ được giữ. Sau đó khôi phục nội dung địa chỉ. Kết hợp bằng chứng B.5 về đọc lại địa chỉ chính chủ và từ chối truy cập chéo. Tiêu chí TC-002 gốc là lưu và đọc lại địa chỉ của A với phiên phù hợp. Bằng chứng Checkout và snapshot bổ sung đã đạt.
- Ca một Admin khác bị từ chối khóa **PASS trên bản phục hồi cách ly**. Hai tài khoản Admin khác nhau, API trả 409, trạng thái khóa không đổi. Không tạo thêm Admin.
- Sau UAT, 5 tài khoản cũ và Customer B khớp toàn bộ dữ liệu trước. Customer A và Admin chỉ có thay đổi xác thực theo phạm vi duyệt, có hai bản ghi reset mới đã dùng. Không có tài khoản bị khóa hoặc reset token còn hiệu lực. Đã đăng xuất trình duyệt UAT.

**Phase 7.3B PASS & CLOSED. TC-001 PASS. TC-002 PASS.** Bằng chứng B.5 cũ được giữ theo thời điểm kiểm thử.
