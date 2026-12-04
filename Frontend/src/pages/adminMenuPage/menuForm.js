const normalizePath = (value) => (String(value ?? "").trim().replace(/\/+$/, "") || "/").toLowerCase();

export function validateMenu(values, menus, editingId) {
  const menu_name = values.menu_name.trim();
  const path = values.slug.trim();
  const slug = normalizePath(path);
  const ordering = Number(values.ordering);
  const status = Number(values.status);
  const errors = {};

  if (!menu_name) errors.menu_name = "Tên menu không được để trống.";
  if (!path.startsWith("/")) errors.slug = "Đường dẫn phải bắt đầu bằng /.";
  else if (menus.some((menu) => String(menu.menu_id) !== String(editingId) && normalizePath(menu.slug) === slug)) {
    errors.slug = "Đường dẫn này đã được sử dụng.";
  }
  if (String(values.ordering).trim() === "" || !Number.isInteger(ordering) || ordering < 0) {
    errors.ordering = "Thứ tự phải là số nguyên không âm.";
  }
  if (status !== 0 && status !== 1) errors.status = "Trạng thái không hợp lệ.";

  return { errors, payload: { menu_name, slug, ordering, status } };
}

export function filterMenus(menus, search, status) {
  const query = search.trim().toLocaleLowerCase("vi");
  return menus.filter((menu) => (!status || Number(menu.status) === Number(status)) &&
    [menu.menu_name, menu.slug].some((value) => value.toLocaleLowerCase("vi").includes(query)));
}
