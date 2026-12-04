# Phase 7.2I.1 — Admin Layout, Sidebar & Header

**Kết luận PASS** trong phạm vi khung Admin.

## Thay đổi

- Sidebar Forest Green dùng logo hiện có và icon outline 20px. Chín mục được chia thành năm nhóm. Sidebar rộng 240px khi mở, 72px khi thu gọn, có tooltip khi hover hoặc focus và vùng điều hướng cuộn riêng. “Xem cửa hàng” ở chân sidebar.
- Từ 768px trở xuống, điều hướng dùng Drawer với overlay. Drawer đóng khi chọn mục, nhấn Escape hoặc click bên ngoài. Focus được đưa vào Drawer khi mở và trả về nút mở khi đóng.
- Header sticky cao 64px ở các ca đo, hiển thị breadcrumb và tên theo route. Avatar và tên dùng dữ liệu tài khoản đang đăng nhập, vai trò Quản trị viên dựa trên role hiện hành. Dropdown tái sử dụng thao tác đăng xuất của cửa hàng.
- Vùng nội dung dùng chiều rộng còn lại, padding 24px desktop và 16px tablet/mobile. Khung dùng token Premium Forest, radius card 12px và nút 8px.

## Nghiệm thu

| Phạm vi | Kết quả |
| --- | --- |
| Chrome 1440px và 1920px | Đo sidebar 240/72px, tooltip khi focus, điều hướng đủ chín mục. Route nhập hàng, biến thể và chi tiết thông số giữ đúng menu cha. Back/Forward và mở lại route trực tiếp hiển thị đúng tiêu đề và active state. |
| Chrome 390px và 768px | Drawer mở đúng, Tab đi vào điều hướng, Escape trả focus, overlay và chọn mục đóng Drawer. Vùng nav cuộn riêng khi chiều cao giảm. Header giữ vị trí trên cùng khi cuộn. Không thấy tràn ngang ở cấp trang trong các ca kiểm tra. |
| Tài khoản và Storefront | Mở dropdown bằng Enter, Tab tới Đăng xuất và kích hoạt bằng Enter. Phiên được xóa và trở về Storefront. Guest và Customer truy cập Admin được chuyển về Login. |
| Request | Fixture ghi nhận 0 request bổ sung khi thu gọn sidebar. Khung đọc tài khoản từ trạng thái xác thực hiện có và không thêm endpoint. |
| Kỹ thuật | Targeted tests 6/6, ESLint, frontend build và `git diff --check` đạt. |

Kiểm thử dùng fixture HTTP loopback với tài khoản giả lập. Các form, thao tác ghi, phân quyền Backend và nội dung nghiệp vụ chưa được nghiệm thu lại trong bước này. Không ghi database.

## Tệp và ảnh

- `Frontend/src/layouts/adminLayout/index.jsx`
- `Frontend/src/layouts/adminLayout/style.scss`
- `Frontend/src/components/header/OutlineIcon.jsx`
- `outputs/phase-7.2i1/`: `admin-desktop-expanded.webp`, `admin-desktop-collapsed.webp`, `admin-tablet.webp`, `admin-mobile-drawer.webp`.
