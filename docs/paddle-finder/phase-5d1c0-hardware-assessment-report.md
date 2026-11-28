# LuzzShop — Phase 5D.1C.0 Hardware Assessment

Ngày đo: 27/11/2026. Các lệnh chỉ đọc; CIM/systeminfo bị Access Denied nên CPU/RAM được đối chiếu qua Node `os`, Registry và tài liệu Intel.

## 1. Cấu hình thực tế

| Hạng mục | Kết quả | Trạng thái |
|---|---|---|
| OS | Windows x64, kernel `10.0.26200`; PowerShell báo Windows 10 Home Single Language | MEASURED; tên marketing có thể không phản ánh build hiện hành |
| CPU | Intel Core i5-10300H 2,50 GHz, 4 core/8 thread | MEASURED + [Intel](https://www.intel.com/content/www/us/en/products/sku/201839/intel-core-i510300h-processor-8m-cache-up-to-4-50-ghz/specifications.html) |
| RAM | 15,84 GB tổng; 5,43 GB khả dụng tại thời điểm đo | MEASURED |
| GPU | NVIDIA GeForce GTX 1650 Laptop, 4.096 MiB VRAM | MEASURED bằng `nvidia-smi` |
| Driver/CUDA | driver 610.91; CUDA UMD 13.3 | MEASURED |
| Ổ C | 256,33 GB; trống 45,26 GB | MEASURED |
| Ổ D | 196,87 GB; trống 115,44 GB | MEASURED |
| Node/npm | v22.12.0 / 10.9.0 | MEASURED |
| Ollama | Không có executable trong PATH; không có process; port 11434 không listen | MEASURED |
| Model local | Không có danh sách vì Ollama chưa cài | MEASURED |

Không thu thập serial, UUID hoặc định danh thiết bị.

## 2. Khả năng chạy model

- VRAM 4 GB đủ thử model Q4 khoảng 1,4–2,5 GB với context nhỏ, nhưng KV cache và runtime overhead khiến không thể giả định toàn bộ model/context nằm GPU.
- RAM 16 GB đủ CPU/GPU split cho model 4B; chỉ còn 5,43 GB trống lúc đo nên phải đóng ứng dụng nặng trước benchmark.
- Model 8B Q4 5,2 GB vượt VRAM, có thể CPU/GPU split nhưng không phù hợp mặc định cho chatbot tương tác trên máy này.
- Context công bố 40K/256K không đồng nghĩa khả thi. Khởi đầu `num_ctx=4096`, thử 8192 nếu RAM/VRAM và latency đạt.
- Dung lượng D đủ lưu ba model đề xuất và log benchmark. Không đặt model trên C nếu muốn giữ headroom hệ điều hành.

## 3. Rủi ro vận hành

- Laptop thermal throttling, sleep, restart hoặc tắt máy làm Local AI mất availability.
- GTX 1650 4 GB là giới hạn chính; request song song dễ OOM/queue dài.
- Không có kết quả tokens/second, cold start hay peak memory trước khi cài/benchmark.
- Driver hiện nhận GPU, nhưng Ollama compatibility chỉ được xác nhận sau phase setup.

## 4. Điều kiện nghiệm thu 5D.1C.1

Đo thực tế từng model với `ollama ps`, `nvidia-smi`, RAM peak, cold/warm latency, JSON adherence và 60 ca tiếng Việt. Bắt đầu concurrency 1, context 4K; không tăng nếu có OOM/thrashing. Không công bố production capacity từ thông số lý thuyết.
