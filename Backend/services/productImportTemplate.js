const VERSION = "LUZZSHOP-BULK-2";
const marker = VERSION + " · CREATE_ONLY";
const sheetNames = {
  Instructions: "Hướng dẫn", Products: "Sản phẩm", Variants: "Biến thể", Images: "Hình ảnh",
  "Paddle Specs": "Thông số vợt", Sources: "Nguồn minh chứng", "Reference Data": "Danh mục tham chiếu",
};

const definitions = {
  Products: [150, {
    product_key:"Mã liên kết", sku:"SKU", slug:"Đường dẫn sản phẩm", product_name:"Tên sản phẩm",
    category_id:"Danh mục", brand_id:"Thương hiệu", price_vnd:"Giá bán (₫)", old_price_vnd:"Giá cũ (₫)",
    description:"Mô tả", manufacturer_model_code:"Mã model của hãng",
  }, "product_key sku product_name category_id brand_id price_vnd"],
  Variants: [600, {
    product_key:"Mã liên kết", variant_key:"Mã biến thể", color:"Màu sắc", size:"Kích cỡ", stock:"Tồn kho",
  }, "product_key variant_key stock"],
  Images: [450, {
    product_key:"Mã liên kết", variant_key:"Mã biến thể", role:"Vai trò ảnh", filename:"Tên tệp ảnh",
  }, "product_key role filename"],
  "Paddle Specs": [150, {
    product_key:"Mã liên kết", static_weight_min_g:"Khối lượng tối thiểu (g)", static_weight_max_g:"Khối lượng tối đa (g)",
    average_weight_g:"Khối lượng trung bình (g)", core_thickness_mm:"Độ dày lõi (mm)", paddle_length_mm:"Chiều dài vợt (mm)",
    paddle_width_mm:"Chiều rộng vợt (mm)", handle_length_mm:"Chiều dài cán (mm)", grip_circumference_mm:"Chu vi cán (mm)",
    balance_point_mm:"Điểm cân bằng (mm)", swing_weight:"Quán tính vung (kg·cm²)", twist_weight:"Quán tính xoắn (kg·cm²)",
    face_material:"Vật liệu mặt", core_material:"Vật liệu lõi", construction:"Cấu tạo", paddle_shape:"Dáng vợt",
  }, "product_key"],
  Sources: [450, {
    product_key:"Mã liên kết", source_type:"Loại nguồn", source_title:"Tiêu đề nguồn", source_locator:"Địa chỉ nguồn",
    publisher:"Đơn vị công bố", published_at:"Ngày công bố", accessed_at:"Ngày truy cập",
    supported_fields:"Thông số được minh chứng", evidence_note:"Ghi chú minh chứng", is_primary:"Nguồn chính",
  }, "product_key source_type source_title source_locator accessed_at supported_fields"],
};

const enums = {
  role: { "Ảnh chính sản phẩm":"PRODUCT_MAIN", "Ảnh chính biến thể":"VARIANT_MAIN" },
  paddle_shape: { "Tiêu chuẩn":"STANDARD", "Kéo dài":"ELONGATED", "Mặt rộng":"WIDEBODY", "Kết hợp":"HYBRID", "Khác":"OTHER" },
  source_type: {
    "Nhà sản xuất":"MANUFACTURER", "Nhà phân phối được ủy quyền":"AUTHORIZED_DISTRIBUTOR",
    "Tài liệu chứng nhận":"CERTIFIED_DOCUMENT", "Đánh giá nội bộ":"INTERNAL_REVIEW", "Khác":"OTHER",
  },
  is_primary: { "Có":1, "Không":0 },
};
const specLabels = definitions["Paddle Specs"][1];
const specFieldsByLabel = new Map(Object.entries(specLabels).filter(([key]) => key !== "product_key").map(([key, label]) => [label, key]));
const toSlug = (value) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/đ/g, "d")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const localizeIssue = ({ sheet, field, ...rest }) => ({
  sheet: sheetNames[sheet] || sheet,
  field: definitions[sheet]?.[1][field] || (typeof field === "string" && /^[A-Z]+\d*$/.test(field) ? field : null),
  ...rest,
});

module.exports = { VERSION, marker, sheetNames, definitions, enums, specFieldsByLabel, toSlug, localizeIssue };
