export const priceBands = [
  ["under500", "Dưới 500.000đ"],
  ["500to1m", "500.000đ – 1 triệu"],
  ["1to2m", "1 – 2 triệu"],
  ["2to3m", "2 – 3 triệu"],
  ["above3m", "Trên 3 triệu"],
];

export const discountBands = [
  ["under20", "Dưới 20%"],
  ["20to40", "20% – 40%"],
  ["40to60", "40% – 60%"],
  ["above60", "Trên 60%"],
];

const vndNumber = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });
export const formatVnd = (value) => Number.isFinite(Number(value)) ? `${vndNumber.format(Number(value))}đ` : value;
