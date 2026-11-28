# Phase 5D.1C.1 — So sánh model

| Tiêu chí | Qwen3 4B Instruct | Qwen3 1.7B tag |
|---|---|---|
| Runtime metadata | 4.0B, Q4_K_M | 2.0B, Q4_K_M |
| Tốc độ | Chậm hơn, p50 3,35 s | Nhanh hơn, p50 2,25 s |
| Intent | 85% | 65% |
| Grounding/không claim thừa | 45% | 10% |
| Full-case | 0/20 | 0/20 |
| Độ ổn định cold start | Có run HTTP 500 lúc khởi tạo | Không ghi nhận HTTP 500 ở run đo |

## Đề xuất

- Chưa chọn model nào làm provider mặc định production.
- Nếu tiếp tục R&D, 4B là ứng viên chất lượng chính; 1.7B chỉ là fallback nhẹ, không được tự quyết định claim/filter.
- Cần cải thiện deterministic pre-routing, chỉ đưa claim subset theo entity đã resolve và hậu kiểm filter trước khi cân nhắc lại.
- Benchmark 8B: **chưa tải**. Có lý do nghiên cứu do 4B không đạt, nhưng GTX 1650 4 GiB không đủ chứa toàn bộ model ~5,2 GB trong VRAM; chỉ benchmark sau phê duyệt riêng và kế hoạch RAM/offload an toàn.
- Backend timeout đề xuất ở giai đoạn thử nghiệm: warm 15 giây; cold warm-up riêng tối thiểu 120 giây. Không dùng cold request đầu tiên phục vụ người dùng.
