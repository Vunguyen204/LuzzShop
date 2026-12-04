export function roleKind(user, roles = []) {
  const role = roles.find(({ role_id }) => String(role_id) === String(user.role_id));
  const name = String(role?.role_name ?? user.role_name ?? "").trim().toLowerCase();
  return name === "admin" || name === "customer" ? name : "unknown";
}

export function roleLabel(user, roles) {
  const kind = roleKind(user, roles);
  return kind === "admin" ? "Quản trị viên" : kind === "customer" ? "Khách hàng" : user.role_name || "Chưa xác định";
}

export function userListing(users, search, role, requestedPage) {
  const query = search.trim().toLocaleLowerCase("vi");
  const rows = users.filter((user) =>
    (!role || String(user.role_id) === role) &&
    (!query || [user.full_name, user.email, user.phone].some((value) => String(value ?? "").toLocaleLowerCase("vi").includes(query)))
  );
  const pages = Math.ceil(rows.length / 20);
  const page = Math.max(1, Math.min(requestedPage, pages));
  const offset = (page - 1) * 20;
  return { rows: rows.slice(offset, offset + 20), total: rows.length, pages, page, from: rows.length ? offset + 1 : 0, to: Math.min(offset + 20, rows.length) };
}
