# Phase 5D.1C.1 — Kiểm tra bảo mật Local AI

## PASS

- Listener chỉ `127.0.0.1:11434`; không bind `0.0.0.0`, không mở firewall.
- `OLLAMA_NO_CLOUD=1`; inference chỉ gọi endpoint hardcode localhost.
- Script allow-list đúng hai model; client không thể truyền endpoint tùy ý.
- Fixture hoàn toàn synthetic; không customer PII, credential, token hay production data.
- Không gọi Gemini/OpenAI; phí API cloud 0 VND.
- Model blobs nằm ngoài repository; không thêm SDK/dependency.
- Structured schema và validator loại unknown claim; raw model không được coi là nguồn technical facts.

## Rủi ro

- Local API không có authentication; loopback-only là kiểm soát bắt buộc.
- Raw model chọn claim thừa nhiều, nên không được nối thẳng vào response production.
- Cold start 4B từng có HTTP 500; cần readiness/warm-up và circuit breaker.
- Không log prompt thật ở production nếu chưa có redaction/retention policy.

Không thay feature flag, database, Backend/Frontend production, firewall hay GPU driver.
