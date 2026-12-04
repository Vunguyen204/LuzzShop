const clearance = 6;

export function clearFloatingBottom({ left, right, bottom, height }, controls, minTop) {
  const nearby = controls.filter((rect) =>
    rect.right + clearance > left && rect.left - clearance < right && rect.width > 0 && rect.height > 0)
    .sort((a, b) => b.top - a.top);
  let availableBottom = bottom;

  for (const rect of nearby) {
    if (rect.top - clearance < availableBottom && rect.bottom + clearance > availableBottom - height) {
      availableBottom = rect.top - clearance;
    }
  }
  return availableBottom - height >= minTop ? availableBottom : null;
}
