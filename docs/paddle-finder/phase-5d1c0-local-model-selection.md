# LuzzShop — Phase 5D.1C.0 Local Model Selection

Ngày kiểm tra nguồn: 27/11/2026. Chưa tải/chạy model; latency, Vietnamese quality, RAM/VRAM peak đều **NOT TESTED**.

## 1. Danh sách đề xuất

| Vai trò | Tag Ollama chính xác | File model | Context công bố | License | Khả thi hiện tại |
|---|---|---:|---:|---|---|
| Chính | `qwen3:4b-instruct-2507-q4_K_M` | 2,5 GB | 256K | Apache-2.0 | Có điều kiện; bắt đầu 4K context, concurrency 1 |
| Nhẹ dự phòng | `qwen3:1.7b-q4_K_M` | 1,4 GB | 40K | Apache-2.0 | Cao hơn, nhưng chất lượng/JSON cần benchmark |
| Chất lượng cao hơn | `qwen3:8b-q4_K_M` | 5,2 GB | 40K | Apache-2.0 | Không vừa 4 GB VRAM; chỉ benchmark CPU/GPU split nếu 4B không đạt |
| Đối chứng | `gemma3:4b-it-q4_K_M` | 3,4 GB | 128K | Gemma Terms | Sát giới hạn VRAM; license phải được chấp nhận riêng |
| Đối chứng nhỏ | `llama3.2:3b-instruct-q4_K_M` | 2,0 GB | 128K | Llama 3.2 Community License | Tiếng Việt không nằm trong 8 ngôn ngữ được Meta nêu chính thức |

Ứng viên chính là bản **instruct**, không phải thinking, nhằm giảm latency/output và phù hợp intent/claim selection. Không dùng tag `latest` để tránh drift.

## 2. Lý do chọn Qwen3 4B

- Qwen công bố multilingual/instruction-following; license Apache-2.0 thuận lợi hơn cho đồ án và khả năng thương mại.
- Q4_K_M 2,5 GB tạo headroom tốt hơn Gemma 3 4B trên GTX 1650 4 GB.
- Ollama hỗ trợ JSON Schema qua trường `format`; Backend vẫn phải parse và validate allow-list.
- 4B có cơ hội tốt hơn 1.7B cho tiếng Việt/typo/multi-turn, nhưng đây là giả thuyết cần benchmark.

## 3. Ước tính tài nguyên

Model file không bằng tổng runtime memory. Với context 4K–8K, runtime còn cần KV cache, compute buffers và Ollama overhead. Vì vậy:

- Qwen3 1.7B: **ESTIMATED** 2–4 GB tổng RAM/VRAM phối hợp.
- Qwen3 4B: **ESTIMATED** 4–7 GB tổng RAM/VRAM phối hợp.
- Qwen3 8B: **ESTIMATED** 8–12+ GB, chủ yếu RAM/CPU split trên máy này.

Không dùng các khoảng này làm capacity plan. Cold start và tokens/second chỉ được ghi sau khi đo.

## 4. Structured output và cấu hình benchmark

- `POST http://127.0.0.1:11434/api/chat`, `stream:false`, `format:<JSON Schema>`, `options.temperature:0`, `options.num_ctx:4096`.
- `think:false` nếu `/api/show` xác nhận model hỗ trợ; không giả định trước.
- `keep_alive` ngắn trong development, đo riêng cold/warm. Không expose `OLLAMA_HOST=0.0.0.0`.
- Backend sử dụng native fetch, AbortSignal và validator hiện có; không cần package Ollama ở MVP.

## 5. Nguồn

- [Qwen3 tags/Ollama](https://ollama.com/library/qwen3/tags), [Qwen3 4B tag](https://ollama.com/library/qwen3:4b-instruct-2507-q4_K_M), [Qwen3 license](https://huggingface.co/Qwen/Qwen3-4B/blob/main/LICENSE).
- [Ollama Structured Outputs](https://docs.ollama.com/capabilities/structured-outputs), [Chat API](https://docs.ollama.com/api/chat), [Local FAQ](https://docs.ollama.com/faq).
- [Gemma 3](https://ollama.com/library/gemma3), [Llama 3.2](https://ollama.com/library/llama3.2).

## 6. Quyết định cần phê duyệt

Phê duyệt bộ ba benchmark Qwen3 1.7B/4B/8B, hay thêm Gemma/Llama làm đối chứng. Việc phê duyệt chỉ cho phép Phase 5D.1C.1 cài Ollama/tải đúng tag sau một xác nhận thao tác riêng.
