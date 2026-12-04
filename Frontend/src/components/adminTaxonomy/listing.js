export function categoryRows(rows) {
  const ids = new Set(rows.map(({ category_id }) => String(category_id)));
  const children = new Map();
  for (const row of rows) {
    const parent = ids.has(String(row.parent_id)) ? String(row.parent_id) : null;
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(row);
  }
  const result = [];
  const visited = new Set();
  function visit(row, depth) {
    const id = String(row.category_id);
    if (visited.has(id)) return;
    visited.add(id);
    result.push({ row, depth });
    for (const child of children.get(id) ?? []) visit(child, depth + 1);
  }
  for (const row of children.get(null) ?? []) visit(row, 0);
  for (const row of rows) visit(row, 0);
  return result;
}

export function matchesTaxonomy(row, nameKey, search, status) {
  const query = search.trim().toLocaleLowerCase("vi");
  return (!query || [row[nameKey], row.slug].some((value) => value?.toLocaleLowerCase("vi").includes(query))) &&
    (status === "" || Number(row.status) === Number(status));
}
