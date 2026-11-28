# Phase 5D.1C.1 — Hiệu năng model local

## Môi trường

- Intel Core i5-10300H, 4C/8T; RAM 15,84 GiB (4,50 GiB free ở lần đo cuối).
- NVIDIA GTX 1650 4 GiB; driver 610.91.
- `num_ctx=4096`, `num_predict=500`, temperature 0, seed 42, thinking off, concurrency 1.
- 20 mẫu/model; số liệu warm dưới đây lấy từ output Ollama nanosecond metadata.

| Chỉ số | Qwen3 4B | Qwen3 1.7B tag (2.0B thực tế) |
|---|---:|---:|
| Warm p50 | 3.349 ms | 2.249 ms |
| Warm p95 | 6.206 ms | 3.061 ms |
| Min / max | 2.623 / 14.863 ms | 1.221 / 3.346 ms |
| Generation trung bình | 16,26 token/s | 56,25 token/s |
| VRAM model qua `/api/ps` | 2.344.636.907 B | 1.706.788.125 B |
| VRAM GPU quan sát | ~2.321 MiB | ~1.707 MiB |
| CPU/GPU allocation | 100% layers trên GPU theo size_vram=size | 100% layers trên GPU theo size_vram=size |

Cold-load 4B ở run hợp lệ: load 6,015 giây, tổng ca đầu 14,863 giây. Một lần khởi tạo trước đó bất ổn: 17 HTTP 500 rồi mới có response, một response ghi load 53,670 giây và tổng 114,988 giây; warm rerun 20/20 response. Đây là rủi ro vận hành cần health/warm-up gate.

Sau unload, `/api/ps` rỗng và VRAM trở về 0 MiB. Không có OOM hay driver reset. RAM peak và CPU peak chưa có sampler liên tục nên không tự tạo số liệu.

Môi trường B (tự khởi động Backend/Frontend) **NOT RUN**: chưa xác minh được cấu hình database phi production; không được phép kết nối production để benchmark.
