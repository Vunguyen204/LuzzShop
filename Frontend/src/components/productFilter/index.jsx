function ProductFilter({
  categories,
  brands,
  selectedCategories,
  toggleCategories,
  selectedBrands,
  toggleBrands,
  selectedPrices,
  togglePrices,
  selectedDiscounts,
  toggleDiscounts,
  resetFilters,
  fixedCategory = false,
  showDiscountFilter = false,
}) {
  const discountRanges = [
    { value: "under20", label: "Dưới 20%" },
    { value: "20to40", label: "20% - 40%" },
    { value: "40to60", label: "40% - 60%" },
    { value: "above60", label: "Trên 60%" },
  ];

  const getPriceLabel = (price) => {
    switch (price) {
      case "under500":
        return "Giá dưới 500.000đ";
      case "500to1m":
        return "500.000đ - 1 triệu";
      case "1to2m":
        return "1 - 2 triệu";
      case "2to3m":
        return "2 - 3 triệu";
      case "above3m":
        return "Giá trên 3 triệu";
      default:
        return "";
    }
  };

  const getDiscountLabel = (discountValue) => {
    const discount = discountRanges.find(
      (item) => item.value === discountValue,
    );

    return discount ? discount.label : "";
  };

  return (
    <aside className="filter-sidebar">
      <div className="filter-box">
        {(selectedPrices.length > 0 ||
          selectedBrands.length > 0 ||
          (!fixedCategory && selectedCategories.length > 0) ||
          selectedDiscounts.length > 0) && (
          <div className="selected-filters">
            <div className="selected-filters__header">
              <h3>Bạn chọn</h3>

              <button
                className="reset-filter"
                onClick={resetFilters}
              >
                Xóa bộ lọc
              </button>
            </div>

            <div className="selected-tags">
              {selectedDiscounts.map((discount) => (
                <span
                  key={discount}
                  className="filter-tag"
                  onClick={() =>
                    toggleDiscounts(discount)
                  }
                >
                  × {getDiscountLabel(discount)}
                </span>
              ))}

              {selectedPrices.map((price) => (
                <span
                  key={price}
                  className="filter-tag"
                  onClick={() =>
                    togglePrices(price)
                  }
                >
                  × {getPriceLabel(price)}
                </span>
              ))}

              {selectedBrands.map((brandId) => {
                const brand = brands.find(
                  (b) => b.slug === brandId,
                );

                return (
                  <span
                    key={brandId}
                    className="filter-tag"
                    onClick={() =>
                      toggleBrands(brandId)
                    }
                  >
                    × {brand?.brand_name ?? brandId}
                  </span>
                );
              })}

              {!fixedCategory && selectedCategories.map((categoryId) => {
                const category = categories.find(
                  (c) => c.slug === categoryId,
                );

                return (
                  <span
                    key={categoryId}
                    className="filter-tag"
                    onClick={() =>
                      toggleCategories(categoryId)
                    }
                  >
                    × {category?.category_name ?? categoryId}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        <h3>DANH MỤC</h3>

        {categories.map((category) => (
          <label key={category.category_id}>
            <input
              type="checkbox"
              disabled={fixedCategory || (!selectedCategories.includes(category.slug) && selectedCategories.length >= 20)}
              checked={selectedCategories.includes(
                category.slug,
              )}
              onChange={() =>
                toggleCategories(category.slug)
              }
            />
            {category.category_name}
          </label>
        ))}
      </div>

      {showDiscountFilter && (
        <div className="filter-box">
          <h3>MỨC GIẢM GIÁ</h3>

          {discountRanges.map((discount) => (
            <label key={discount.value}>
              <input
                type="checkbox"
                checked={selectedDiscounts.includes(discount.value)}
                onChange={() =>
                  toggleDiscounts(discount.value)
                }
              />
              {discount.label}
            </label>
          ))}
        </div>
      )}

      <div className="filter-box">
        <h3>CHỌN MỨC GIÁ</h3>

        {[
          ["under500", "Giá dưới 500.000đ"],
          ["500to1m", "500.000đ - 1 triệu"],
          ["1to2m", "1 - 2 triệu"],
          ["2to3m", "2 - 3 triệu"],
          ["above3m", "Giá trên 3 triệu"],
        ].map(([value, label]) => (
          <label key={value}>
            <input
              type="checkbox"
              checked={selectedPrices.includes(value)}
              onChange={() =>
                togglePrices(value)
              }
            />
            {label}
          </label>
        ))}
      </div>

      <div className="filter-box">
        <h3>THƯƠNG HIỆU</h3>

        {brands.map((brand) => (
          <label key={brand.brand_id}>
            <input
              type="checkbox"
              disabled={!selectedBrands.includes(brand.slug) && selectedBrands.length >= 20}
              checked={selectedBrands.includes(brand.slug)}
              onChange={() =>
                toggleBrands(brand.slug)
              }
            />
            {brand.brand_name}
          </label>
        ))}
      </div>
    </aside>
  );
}

export default ProductFilter;
