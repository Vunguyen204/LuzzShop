# LuzzShop — Phase 5D.1C.2A: Ollama Runtime Recovery

Ngày kiểm tra: 27/11/2026 (Asia/Saigon)

## 1. Kết luận

**CONDITIONAL PASS.** GPU inference và guarded Backend smoke đã chạy thành công, nhưng chưa thể kết luận runtime hoàn toàn ổn định vì lệnh CLI `ollama ps` phát sinh lỗi cấp phát bộ nhớ host sau smoke. Feature flags phải tiếp tục mặc định OFF. Kết quả này không phải bằng chứng production readiness.

Các điều kiện chất lượng live đã đạt trên mẫu nhỏ:

- Direct GPU inference: PASS.
- Backend smoke: 8/8 PASS.
- Intent accuracy trên các ca thực sự gọi Ollama: 5/5 = 100%.
- Structured output hợp lệ: 5/5.
- Không output không hợp lệ nào được Backend chấp nhận.
- Không claim, status, rank hoặc score do LLM ghi đè.
- Safe clarification fallback hoạt động.

Blocker CUDA PTX JIT `0xc0000409` không tái hiện trong lượt recovery. Nguyên nhân chính xác chưa đủ bằng chứng để khẳng định; kết quả cho thấy đây không phải lỗi cố định của model hay adapter, mà nhiều khả năng liên quan trạng thái runner/CUDA hoặc process environment tại lần startup thất bại trước đó.

## 2. Baseline và môi trường

| Thành phần | Giá trị kiểm tra |
|---|---|
| Ollama binary | `D:/AI/Ollama/bin/ollama.exe` |
| Ollama version | 0.40.18 |
| Model | `qwen3:4b-instruct-2507-q4_K_M` |
| Model storage baseline | `D:/AI/Ollama/models` |
| Endpoint | `http://127.0.0.1:11434` |
| Context | 4096 |
| Concurrency | 1 |
| Thinking | OFF |
| GPU | NVIDIA GeForce GTX 1650, 4096 MiB |
| Driver | 610.91 |
| CUDA UMD do `nvidia-smi` báo cáo | 13.3 |
| Nhiệt độ trước kiểm thử | 49°C |
| VRAM trống trước kiểm thử | 3935 MiB |

Baseline benchmark 4B trước đây dùng cùng model, Ollama 0.40.18, context 4096, concurrency 1 và thinking OFF. Báo cáo cài đặt trước đó ghi nhận các biến Ollama cấp user, nhưng shell kiểm tra hiện tại không đọc được `OLLAMA_MODELS` từ user environment. Một attempt khởi động server mới với biến cấp process không thực hiện được vì port 11434 đã có Ollama daemon lắng nghe; không kill hoặc thay thế daemon đang hoạt động.

## 3. Điều tra lỗi CUDA/PTX

Sự cố Phase 5D.1C.2 trước đó:

- API inference trả HTTP 500.
- `llama-server` thoát với Windows `0xc0000409`.
- Log chỉ ra CUDA PTX JIT compilation failure.

Trong Phase recovery:

- Ollama health endpoint phản hồi version 0.40.18.
- GPU được nhận diện, không có process GPU khác trước load.
- Cùng model và cùng inference options đã load thành công.
- Không thay driver, Ollama, CUDA, firewall, Registry hoặc cấu hình hệ thống lâu dài.
- Không tải model mới và không dùng cloud.

Do cùng binary/model/driver hiện chạy được mà không có thay đổi hệ thống, không có bằng chứng rằng Backend adapter gây lỗi `0xc0000409`. Không thể xác định duy nhất một nguyên nhân từ log hiện có. Khả năng còn lại là runner bị lỗi transient khi cold startup hoặc process environment/runtime state không nhất quán.

## 4. Direct Ollama request

Đã chạy đúng một synthetic request trực tiếp tới `/api/chat`, không qua Backend:

- HTTP/result: PASS.
- Structured JSON: hợp lệ.
- Prompt tokens: 69.
- Output tokens: 28.
- Cold-path latency quan sát: 8.820,27 ms.
- Không crash, OOM hoặc HTTP 500 trong inference này.

Output chỉ chứa `intent` và `clarification_required`; không chứa dữ liệu nghiệp vụ.

## 5. Lỗi adapter contract phát hiện và sửa tối thiểu

Lượt smoke đầu sau khi runtime phục hồi có 5/5 output hợp lệ nhưng intent chỉ đúng 1/5. Adapter prompt chỉ liệt kê tên enum, không định nghĩa semantics của sáu Advisor intents. Đây khớp với root cause đã được ghi nhận ở Phase 5D.1C.1A.1.

Chỉ một thay đổi runtime được thực hiện:

- Bổ sung định nghĩa ngắn, phân biệt rõ sáu intent trong system prompt của `Backend/providers/ollamaIntentProvider.js`.
- Không thay router, claim selector, Recommendation Engine, validator, API schema hay business rules.
- Không hardcode câu hỏi smoke hoặc expected label vào adapter.

Sau thay đổi, targeted Advisor tests vẫn đạt 17/17.

## 6. Live Backend smoke

Tập smoke cố định gồm 8 ca:

- 3 ca deterministic, không gọi Ollama.
- 5 ca thực sự gọi Ollama.

Kết quả cuối:

| Metric | Kết quả |
|---|---:|
| Full smoke | 8/8 PASS |
| Deterministic provider calls | 0 |
| Ollama successful outputs | 5/5 |
| Ollama intent accuracy | 5/5 = 100% |
| Invalid structured output | 0/5 |
| Overall latency p50 | 1.101,33 ms |
| Overall latency p95 | 2.850,63 ms |
| LLM path latency p50 | 1.355,84 ms |
| LLM path latency p95 | 2.850,63 ms |
| Deterministic path latency p50 | 3,84 ms |
| Deterministic path latency p95 | 20,85 ms |

Bốn LLM cases được Backend render bằng authoritative claims. Một ca `EXPLAIN_RANK` trả safe clarification/template fallback vì model đặt `clarification_required=true`; Backend không dùng LLM để chọn claim/status và không tạo dữ liệu. Đây là hành vi fail-closed đúng thiết kế.

File kết quả: `Backend/test/results/local-ai-ollama-integration-smoke.json`.

## 7. Tài nguyên và sự cố còn lại

Khi model đã load:

- VRAM quan sát: khoảng 2.301 MiB.
- GPU temperature: 53–54°C.
- Ollama báo phân bổ khoảng 34% CPU / 66% GPU cho model ở lượt này.
- Không có nhiệt độ bất thường.

Sau smoke, binary CLI mới dùng để chạy `ollama ps` đã crash với `fatal error: runtime: cannot allocate memory`. Đây là lỗi client/host-memory allocation, không phải request inference đang chạy, nhưng vẫn là dấu hiệu runtime chưa hoàn toàn ổn định. Không retry hàng loạt và không thử CPU-only vì GPU inference đã thành công; CPU-only không giúp cô lập thêm lỗi PTX đã không còn tái hiện.

Model được unload qua local API với `keep_alive=0`:

- Unload request: PASS.
- `/api/ps`: 0 loaded models.
- VRAM sau unload: 45 MiB.
- GPU temperature sau unload: 52°C.

## 8. Fallback và safety

- Mocked unavailable/timeout/invalid JSON/unknown intent/concurrency guard: đã PASS trong targeted suite 17/17.
- Live safe clarification fallback: PASS.
- Không retry tự động.
- Không gọi Gemini/OpenAI hoặc provider cloud.
- Context fingerprint, Claim Catalog và fail-closed validator giữ nguyên.
- Score/rank và Recommendation Engine không thay đổi.
- Feature flags vẫn mặc định OFF.
- Không thay Frontend, database hoặc migration.

Cảnh báo MySQL `ER_ACCESS_DENIED_ERROR` xuất hiện khi test process nạp module database mà không có credential test. Không có database mutation, không ảnh hưởng kết quả smoke và không có credential bị ghi log.

## 9. File thay đổi trong phase

- `Backend/providers/ollamaIntentProvider.js`: bổ sung semantic definitions cho intent prompt.
- `Backend/test/results/local-ai-ollama-integration-smoke.json`: kết quả live smoke cuối.
- `docs/paddle-finder/phase-5d1c2a-runtime-recovery-report.md`: báo cáo này.

Không sửa smoke expected output, business logic, Frontend, database hoặc Finder Engine.

## 10. Đánh giá nghiệm thu và đề xuất

Mẫu smoke đạt ngưỡng intent >= 90%, output hợp lệ và latency dưới các giới hạn thiết kế. Tuy nhiên, do CLI Ollama phát sinh lỗi cấp phát bộ nhớ sau smoke, kết luận thận trọng là:

**CONDITIONAL PASS — local GPU integration hoạt động, nhưng runtime host-memory cần được theo dõi và xác minh thêm trước khi bật feature flag.**

Đề xuất bước tiếp theo, chỉ sau phê duyệt:

1. Khởi động lại máy/Ollama trong maintenance R&D session sạch và kiểm tra RAM/pagefile trước cold load.
2. Chạy lại một smoke ngắn duy nhất để xác nhận lỗi CLI memory không tái diễn.
3. Nếu lỗi host-memory tái diễn, thu thập Ollama server log và Windows resource state; chưa cập nhật driver/Ollama nếu chưa được phê duyệt.
4. Tiếp tục giữ Advisor/Ollama flags OFF; không coi 5 LLM cases là production readiness.
