import { createElement } from "react";
import ProductImage from "../../components/productImage";

const allowedTags = new Set([
  "p", "div", "span", "strong", "b", "em", "i", "br", "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li", "blockquote", "figure", "figcaption",
  "table", "caption", "thead", "tbody", "tfoot", "tr", "th", "td",
]);
const localProductImage = /^\/uploads\/products\/[a-z0-9_-]+\/[a-z0-9_ .-]+\.(?:jpe?g|png|webp)$/i;

function renderDescriptionNode(node, key) {
  if (node.nodeType === 3) return node.textContent;
  if (node.nodeType !== 1 || node.namespaceURI !== "http://www.w3.org/1999/xhtml") return null;
  const tag = node.localName;
  if (tag === "img") {
    const src = node.getAttribute("src") ?? "";
    return localProductImage.test(src)
      ? <ProductImage key={key} src={src} alt={node.getAttribute("alt") ?? ""} loading="lazy" />
      : null;
  }
  const element = tag === "a" ? "span" : tag === "h1" ? "h2" : tag;
  if (!allowedTags.has(element)) return null;
  const children = [...node.childNodes].filter((child) =>
    !["table", "thead", "tbody", "tfoot", "tr"].includes(tag) || child.nodeType !== 3).map(renderDescriptionNode);
  if (tag === "table") {
    return <div className="detail-table-scroll" role="region" aria-label="Bảng trong mô tả sản phẩm" tabIndex={0}
      key={key}><table>{children}</table></div>;
  }
  const attributes = { key };
  if (tag === "th" || tag === "td") {
    for (const [prop, attribute] of [["colSpan", "colspan"], ["rowSpan", "rowspan"]]) {
      const count = Number(node.getAttribute(attribute));
      if (Number.isInteger(count) && count > 0 && count <= 100) attributes[prop] = count;
    }
  }
  return createElement(element, attributes, children);
}

export default function ProductDescription({ description, image, fallbackImage, name }) {
  if (!description?.trim()) return <p className="detail-empty">Chưa có mô tả cho sản phẩm này.</p>;
  let content;
  if (/<[a-z][a-z\d]*(?:\s|\/?>)/i.test(description)) {
    // Parse in an inert template and render only explicitly supported React nodes.
    const template = document.createElement("template");
    template.innerHTML = description;
    content = [...template.content.childNodes].map(renderDescriptionNode);
  } else {
    content = description.split(/\r?\n[ \t]*\r?\n+/).map((paragraph, index) => <p key={index}>{paragraph}</p>);
  }
  if (!content.some((node) => typeof node === "string" ? node.trim() : node)) {
    return <p className="detail-empty">Chưa có mô tả cho sản phẩm này.</p>;
  }
  return (
    <div className="detail-description">
      {content}
      {(image || fallbackImage) && (
        <ProductImage src={image} secondarySrc={fallbackImage} alt={name} loading="lazy" />
      )}
    </div>
  );
}
