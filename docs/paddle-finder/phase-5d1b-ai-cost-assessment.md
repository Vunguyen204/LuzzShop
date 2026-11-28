# LuzzShop — Phase 5D.1B: Đánh giá chi phí AI Advisor

Ngày kiểm tra giá: **27/11/2026**. Tất cả con số dưới đây là **ESTIMATED**, chưa phát sinh API call.

## 1. Giả định

- Standard paid API, short context, không cache/batch/fast/regional processing.
- OpenAI GPT-6 Luna và Claude Haiku 5.5: $0,10 input / $0,50 output trên 1 triệu token.
- Gemini 2.5 Flash-Lite paid: $0,10 input / $0,40 output trên 1 triệu token.
- Planning FX: **26.000 VND/USD**; không phải tỷ giá kế toán được phê duyệt.
- Chưa gồm VAT, phí thẻ/ngoại tệ, cache write, long-context surcharge hoặc thay đổi bảng giá.
- Output/thinking/reasoning token được tính theo usage mà provider trả về; cấu hình phải dùng reasoning thấp nhất phù hợp.

Công thức: `(input × giá input + output × giá output) / 1.000.000`.

## 2. Chi phí mỗi request

### OpenAI GPT-6 Luna / Claude Haiku 5.5

| Input | Output | USD/request | VND/request |
|---:|---:|---:|---:|
| 1.000 | 100 | 0,0001500 | 3,90 |
| 1.000 | 250 | 0,0002250 | 5,85 |
| 1.000 | 500 | 0,0003500 | 9,10 |
| 2.000 | 100 | 0,0002500 | 6,50 |
| 2.000 | 250 | 0,0003250 | 8,45 |
| 2.000 | 500 | 0,0004500 | 11,70 |
| 4.096 | 100 | 0,0004596 | 11,95 |
| 4.096 | 250 | 0,0005346 | 13,90 |
| 4.096 | 500 | 0,0006596 | 17,15 |

### Gemini 2.5 Flash-Lite

| Input | Output | USD/request | VND/request |
|---:|---:|---:|---:|
| 1.000 | 100 | 0,0001400 | 3,64 |
| 1.000 | 250 | 0,0002000 | 5,20 |
| 1.000 | 500 | 0,0003000 | 7,80 |
| 2.000 | 100 | 0,0002400 | 6,24 |
| 2.000 | 250 | 0,0003000 | 7,80 |
| 2.000 | 500 | 0,0004000 | 10,40 |
| 4.096 | 100 | 0,0004496 | 11,69 |
| 4.096 | 250 | 0,0005096 | 13,25 |
| 4.096 | 500 | 0,0006096 | 15,85 |

## 3. Mô phỏng lưu lượng

Baseline đại diện: 2.000 input + 250 output token/request.

| Lượt/tháng | Luna/Haiku (VND) | Gemini (VND) | Luna/Haiku + 20% overhead | Gemini + 20% overhead |
|---:|---:|---:|---:|---:|
| 100 | 845 | 780 | 1.014 | 936 |
| 1.000 | 8.450 | 7.800 | 10.140 | 9.360 |
| 3.000 | 25.350 | 23.400 | 30.420 | 28.080 |
| 10.000 | 84.500 | 78.000 | 101.400 | 93.600 |

Overhead 20% là stress allowance cho request lỗi vẫn tính phí, reasoning/format overhead và chênh lệch token estimator; không phải cam kết của provider. Timeout/hủy ở client không bảo đảm provider ngừng xử lý hay không tính phí.

## 4. Đánh giá các mức ngân sách

| Mức | Ý nghĩa đề xuất | Sức chứa ước tính ở baseline Luna/Haiku, có 20% overhead |
|---:|---|---:|
| 0đ | Chỉ Mock/template fallback; không thể coi free tier là production budget bằng 0 | 0 paid request |
| 50.000đ | Pilot giới hạn, alert 50%/75%/90% | khoảng 4.930 request/tháng |
| 100.000đ | Pilot rộng hoặc production nhỏ | khoảng 9.860 request/tháng |
| 200.000đ | Có headroom vận hành | khoảng 19.720 request/tháng |

Các mức này chỉ là kịch bản, **chưa được chủ dự án phê duyệt**. Phải dành thêm biên cho thuế/phí và đặt provider project/workspace spending limit nếu provider hỗ trợ.

## 5. Kiểm soát chi phí tối thiểu

Budget guard hiện tại giữ state trong RAM nên restart làm mất số liệu, nhiều instance nhân quota, và usage đến sau reservation. Không thể gọi đây là hard cap tuyệt đối.

Phương án tối thiểu không Redis/migration:

1. Production chỉ chạy **một Backend instance có Advisor enabled**; instance khác tắt feature.
2. Đặt provider project/workspace monthly spending limit nếu là hard limit; billing alert chỉ là cảnh báo.
3. Cấu hình đủ `dailyRequests`, `dailyTokens`, `dailyCost`, `monthlyCost` và giá đã xác minh; thiếu một điều kiện thì fallback.
4. Reservation dùng worst-case 4.096/500 token; settle bằng usage thực tế, lỗi có usage vẫn settle, lỗi chắc chắn chưa gửi mới release.
5. Max output 500, request timeout 8 giây, endpoint deadline 10 giây, không retry MVP.
6. Log chỉ aggregate request/token/cost/status/request-id; không log prompt, response hay API key.
7. Reconcile hằng ngày với provider usage dashboard; tắt flag khi chênh lệch hoặc đạt 75% ngân sách.

## 6. Rủi ro

- Giá/model/tỷ giá/thuế có thể đổi; phải kiểm tra lại trước 5D.1C và production.
- Provider billing có thể tính reasoning token, request lỗi hoặc request hoàn tất sau client timeout.
- Free quota có thể đổi hoặc có data policy không phù hợp; không dùng làm production guarantee.
- In-memory limit không chống được restart, scale-out hoặc thao tác ngoài LuzzShop dùng cùng project API.

Nguồn giá chính thức: [OpenAI pricing](https://developers.openai.com/api/docs/pricing), [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing), [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing), kiểm tra ngày 27/11/2026.
