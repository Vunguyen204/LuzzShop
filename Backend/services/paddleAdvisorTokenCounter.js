// Conservative approximation until the selected production provider exposes a
// verified tokenizer. UTF-8 bytes / 2 intentionally overestimates most prose.
const estimateTokens = (value) => Math.ceil(Buffer.byteLength(
  typeof value === "string" ? value : JSON.stringify(value), "utf8",
) / 2);

module.exports = { estimateTokens };
