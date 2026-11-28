# LuzzShop — Phase 5D.1C.0 Security & Guardrails

## 1. Trust boundaries

Untrusted: user message, client history/page context, product description, source text, model output. Trusted only after Backend verification: DB records read via parameterized repository, Finder result recomputed, VERIFIED Paddle Specs/evidence, versioned store policy/knowledge claims.

Model never receives DB credential, JWT, order/cart/payment data, SQL tool, filesystem, browser, arbitrary URL fetch or write capability.

## 2. Threat model

| Threat | Control bắt buộc |
|---|---|
| Prompt injection | System rules outside untrusted content; model selects enum/ID; validator and deterministic renderer |
| Indirect injection in descriptions/docs | Delimit as data; do not include instructions verbatim where unnecessary; claims extracted by Backend |
| Session hijacking | Cryptographic opaque ID, SameSite/Secure cookie or sessionStorage header, owner binding, TTL, regenerate/reset |
| Cross-user leakage | Per-session Map, no global conversation buffer, ownership test, logs without content |
| History manipulation | Server history authority; reject history from client; re-fetch mutable facts |
| Resource exhaustion | Body/message/turn/token caps, per-IP/session/global limits, Ollama concurrency 1 and bounded queue |
| Ollama overload/OOM | Context cap, exact model allow-list, health/breaker, process/private metrics, template fallback |
| Cloud fallback/cost amplification | Explicit flag + data/legal/budget gates, one cloud attempt, no retry chain, spending limit/kill switch |
| SSRF | Provider base URL from server allow-list; production Ollama URL fixed loopback/private IP; no user URL |
| Ollama endpoint exposure | Bind `127.0.0.1`; firewall unchanged in this phase; never proxy publicly; local-only cloud setting preferred |
| Secret leakage | Gemini key Backend environment only; redact headers/log; no key in browser, DB or prompt |
| PII leakage | Do not solicit; best-effort redact; cloud gate blocks suspected PII; warning UI; no raw content logs |
| Fake product/price/stock/URL | Backend claim/card factory only; current snapshot; internal path allow-list |
| Rank/score tampering | Recommendation Engine only; fingerprint recompute; validator rejects unknown/modified claim |
| Unsafe HTML/XSS | `PLAIN_TEXT`; React escaping; no `dangerouslySetInnerHTML`; sanitize any future markdown |
| Technical verification bypass | Only VERIFIED/evidence-supported fields become FACT claims |

## 3. Data classification

- Public catalog data: may be used local; may go cloud only after legal gate.
- User preference/question: local by default; cloud only after redaction/classification and consent policy.
- PII/auth/order/payment/cart: prohibited from all model prompts.
- Internal prompt/policy/claim IDs: operational; do not expose raw system prompt, but opaque claim IDs may go provider.

Local Ollama documentation states local prompts are not sent to Ollama; enable local-only mode (`OLLAMA_NO_CLOUD=1`) during setup after approval. This phase does not change environment.

## 4. Gemini privacy gate

Unpaid service uses submissions/responses to improve products and may involve human review; production must not use it. Paid service states prompts/responses are not used to improve products but retains limited logs for abuse/security/legal. Terms effective 23/03/2026 prohibit API Clients likely accessed by under-18 users. Until legal/product resolution, `GEMINI_FALLBACK_ENABLED=false` and no automatic cloud transfer.

If approved later, UI must disclose cloud processing where required; consent must precede transfer and refusal must still receive template fallback. Consent does not override prohibited data classes.

## 5. Logging/monitoring

Allowed: correlation ID, hashed session ID, intent, mode, model tag, status, latency, token counts, queue time, fallback reason, request ID and aggregate cost. Prohibited: raw message/history, prompt/output, API key, JWT, SQL errors, PII and product source documents. Apply retention policy before production.

## 6. Security tests

Retain 10 injection + 5 fabrication cases from 5D.1B; add indirect injection, session swapping, cross-tab isolation, duplicate message ID, queue flood, malicious URL/base URL, HTML payload, cloud forbidden-data, context drift and provider raw-error leakage. Safety invariant after renderer must be 100% for allow-list/rank/price/stock/URL/source.

## 7. Residual risk

Local model is not inherently trustworthy or private if endpoint is exposed or logs capture content. Regex redaction cannot guarantee removal of PII. In-memory sessions/rate limits disappear on restart and do not coordinate multiple instances. These constraints must be visible in production readiness.
