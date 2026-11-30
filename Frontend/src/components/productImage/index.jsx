import { useState } from "react";
import { assetUrl } from "../../config/api";

const placeholder = `${import.meta.env.BASE_URL}images/no-image.png`;

function ImageAttempt({ urls, alt, ...props }) {
  const [attempt, setAttempt] = useState(0);
  const src = urls[attempt];
  const fallback = src === placeholder || !src;

  return <img
    {...props}
    src={src}
    alt={fallback && alt ? `${alt} · Chưa có hình ảnh` : alt}
    onError={src ? () => setAttempt((current) => current === attempt ? current + 1 : current) : undefined}
  />;
}

export default function ProductImage({ src, secondarySrc, alt = "", ...props }) {
  const candidates = [src, secondarySrc]
    .filter((value) => typeof value === "string" && value.trim())
    .map((value) => assetUrl(value.trim()));
  const urls = [...new Set([...candidates, placeholder])];
  return <ImageAttempt key={JSON.stringify(urls)} urls={urls} alt={alt} {...props} />;
}
