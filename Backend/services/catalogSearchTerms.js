const fold = (value) => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");
const filler = new Set(["tim", "cho", "toi", "minh", "xem"]);
const common = new Set(["vot", "paddle", "pickleball", "pro", "giay", "ao", "quan", "phu", "kien"]);
const EXACT_SCORE = 1000;
const PHRASE_SCORE = 500;

function catalogSearchTerms(search) {
  const words = search.match(/[\p{L}\p{N}\p{M}]+/gu) ?? [];
  const content = words.filter((word) => !filler.has(fold(word)));
  const terms = content.length ? content : words;
  const tokens = [...new Map(terms.map((word) => [fold(word), word])).values()];
  const specific = tokens.filter((word) => !common.has(fold(word)));
  return { phrase: terms.join(" "), tokens, required: specific.length ? specific : tokens };
}

module.exports = { catalogSearchTerms, fold, EXACT_SCORE, PHRASE_SCORE };
