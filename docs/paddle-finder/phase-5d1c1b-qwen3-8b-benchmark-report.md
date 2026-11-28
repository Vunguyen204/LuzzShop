# Phase 5D.1C.1B — Qwen3 8B Comparative Benchmark

Ngày thực hiện: 27/11/2026 (Asia/Saigon).

## 1. Kết luận

**FAIL cho Qwen3 8B trên phần cứng hiện tại; không đủ điều kiện benchmark chất lượng.** Model tải và xác minh thành công, nhưng `llama-server` OOM ngay khi startup. Cả 20 request đều trả HTTP 500 trước inference. Theo stop condition, không retry warm-run, không ép CPU/GPU offload và không thay đổi driver hay cấu hình hệ thống.

Trong ba model, **Qwen3 4B có tỷ lệ chất lượng/hiệu năng phù hợp nhất để tiếp tục R&D cho LuzzShop**, nhưng vẫn chưa đạt chuẩn tích hợp production. Qwen3 1.7B tag nhanh hơn nhưng claim precision và intent thấp hơn rõ rệt. Qwen3 8B không vận hành được với cấu hình hiện tại.

## 2. Xác minh model và preflight

- Tag chính thức: `qwen3:8b-q4_K_M` tại `https://ollama.com/library/qwen3:8b-q4_K_M`.
- Metadata registry: 5,2 GB, 8.19B; metadata local: 8.2B, Q4_K_M, context 40.960, Apache-2.0.
- Digest local/registry: `500a1f067a9f782620b40bee6f7b0c89e17ae61f686b92c24933e4ca4b2b8b41`.
- Kích thước local: 5.225.388.164 byte.
- RAM: 15,84 GiB tổng, 5,85 GiB khả dụng trước load.
- GPU: GTX 1650 4 GiB; VRAM khả dụng 3.935 MiB; 50–51°C trước load.
- Ổ D còn 110,08 GiB trước tải.
- Ollama chỉ bind `127.0.0.1:11434`; model lưu tại `D:/AI/Ollama/models`.
- Hai model 1.7B và 4B được giữ nguyên.

## 3. Tính đúng đắn của evaluator

Fixture vẫn gồm đúng 20 case và 20 ID duy nhất. Không sửa expected output. Cấu hình dùng chung với 4B:

- context 4.096; concurrency 1; temperature 0; seed 42;
- output cap 500; stream false; thinking false;
- cùng system prompt, taxonomy intent, claim glossary, JSON Schema và timeout 120 giây;
- cùng validator: schema, valid claim allow-list, intent, required claim, irrelevant claim, filter và clarification.

Claim precision/recall được tính micro-average độc lập:

- `precision = TP / (TP + FP)`;
- `recall = TP / (TP + FN)`;
- claim không thuộc expected của case là FP; claim expected bị thiếu là FN.

Việc thêm tag 8B vào allow-list không thay đổi prompt, schema, fixture, expected hay evaluator.

## 4. Kết quả runtime 8B

| Chỉ số | Kết quả |
|---|---:|
| Case được gọi | 20 |
| Response inference thành công | 0 |
| HTTP 500 | 20 |
| Full-case PASS | 0/20 (runtime failure) |
| Schema/intent/claim/filter | N/A — không có model output |
| Cold-start latency | N/A — startup thất bại trước inference |
| Warm p50/p95 | N/A — warm-run không được phép sau OOM |
| Tokens/second | N/A |
| Resource samples | 72 |
| RAM free thấp nhất | 6.260.633.600 byte (~5,83 GiB) |
| Tổng RAM system used peak | 10.748.325.888 byte (~10,01 GiB) |
| VRAM used peak quan sát | 1.691 MiB |
| GPU utilization peak | 6% |
| GPU temperature peak | 58°C |

Lỗi gốc từ Ollama:

```text
ggml_backend_cpu_buffer_type_alloc_buffer: failed to allocate buffer of size 3229999104
ggml_backend_buft_alloc_buffer_n_default: failed to allocate CUDA_Host buffer of size 3229999104
llama-server reported out-of-memory during startup
```

Máy vẫn phản hồi, không driver reset và không có nhiệt độ bất thường. Việc RAM free nhìn còn đủ không phủ nhận lỗi: runtime yêu cầu một CUDA Host allocation liên tục/pinned khoảng 3,23 GB và allocation đó thất bại. Không suy diễn CPU/GPU offloading vì model chưa load thành công.

## 5. So sánh ba model

| Chỉ số | Qwen3 1.7B tag (2.0B local) | Qwen3 4B Instruct | Qwen3 8B |
|---|---:|---:|---:|
| Schema adherence | 100% | 100% | N/A |
| Intent accuracy | 65% | 85% | N/A |
| Claim precision (micro) | 5,31% | 12,50% | N/A |
| Claim recall (micro) | 100% | 100% | N/A |
| Filter accuracy | 50% | 45% | N/A |
| Full-case PASS | 0/20 | 0/20 | 0/20 runtime |
| Warm p50 | 2,249 s | 3,349 s | N/A |
| Warm p95 | 3,061 s | 6,206 s | N/A |
| Generation | 56,25 token/s | 16,26 token/s | N/A |
| Model VRAM khi chạy | ~1.707 MiB | ~2.345 MiB | Không load được |
| Trạng thái | Nhanh, grounding yếu | Tốt nhất trong ba nhưng chưa đạt | Không tương thích tài nguyên hiện tại |

Recall 100% đi kèm precision rất thấp vì hai model nhỏ thường chọn nhiều claim thừa; không được diễn giải recall riêng lẻ như chất lượng tốt.

## 6. Ảnh hưởng tới môi trường LuzzShop

- Không khởi động thêm Backend/Frontend và không kết nối database.
- Các tiến trình VS Code, browser và Node hiện có không bị tự ý đóng.
- Model startup thất bại nhưng Ollama service và hệ thống vẫn phản hồi.
- Sau benchmark, `/api/ps` rỗng, VRAM trở về 0 MiB, GPU 52°C.
- Không gọi Gemini/OpenAI; Cloud API cost: **0 VND**.

## 7. File và kiểm soát phạm vi

File mới:

- `Backend/test/local-ai-resource-benchmark.js`
- `Backend/test/results/local-ai-qwen3-8b-q4-K-M.json`
- `Backend/test/results/local-ai-resource-qwen3-8b-q4-K-M.json`
- báo cáo này.

File chỉnh sửa:

- `Backend/test/local-ai-benchmark.js`: chỉ bổ sung tag 8B vào model allow-list.

Không sửa business logic, Backend runtime, Frontend, database, expected output hay dependency. Không commit/push.

## 8. Khuyến nghị

1. Không dùng 8B trên máy hiện tại và không retry bằng cách thay đổi hệ thống trong phase này.
2. Nếu tiếp tục local-first trên máy hiện tại, ưu tiên 4B cùng deterministic entity/claim pre-routing và validator chặn claim thừa.
3. Không tích hợp 4B cho production trước khi intent/claim/filter đạt ngưỡng đã duyệt.
4. Chỉ thử lại 8B trên máy có RAM/VRAM lớn hơn hoặc sau một phase tối ưu tài nguyên được phê duyệt riêng.

**Trạng thái Phase 5D.1C.1B: hoàn thành có kiểm soát; benchmark 8B dừng an toàn do OOM.**
