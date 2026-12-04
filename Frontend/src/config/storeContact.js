const email = "support@luzzshop.vn";
const phone = "0123 456 789";

export const storeContact = {
  email: { label: email, href: `mailto:${email}` },
  phone: { label: phone, href: `tel:${phone.replaceAll(" ", "")}` },
  address: "Việt Nam",
};
