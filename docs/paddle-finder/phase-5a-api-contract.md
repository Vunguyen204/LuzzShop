# Phase 5A — Paddle Finder API Contract

Endpoint đề xuất: `POST /api/paddle-finder/recommendations`
Auth: public; nếu có JWT hợp lệ vẫn không lưu lịch sử. Rate limit và body limit áp dụng như public endpoint.

## Request

```json
{
  "answers": {
    "skill_level": "INTERMEDIATE",
    "play_style": "BALANCED",
    "sport_background": "TENNIS",
    "primary_priority": "REACH",
    "weight_preference": "MEDIUM",
    "budget_vnd": 8000000
  },
  "top_k": 3
}
```

Validation:

- Body chỉ nhận `answers`, `top_k`; reject unknown để phát hiện client drift.
- Required: `skill_level`, `play_style`, `primary_priority`, `budget_vnd`.
- Enum đúng tài liệu algorithm; `sport_background` mặc định `NONE`, `weight_preference` mặc định `NO_PREFERENCE`.
- `budget_vnd`: integer 1–100.000.000; không parse text/currency.
- `top_k`: integer 1–5, mặc định 3.
- Không nhận product IDs, score/weights tùy ý hoặc field kỹ thuật từ client.

## Success 200

```json
{
  "algorithm": {
    "version": "finder-spec-v1.0",
    "rule_version": "geometry-v1.0",
    "radar_used": false
  },
  "input": {
    "skill_level": "INTERMEDIATE",
    "play_style": "BALANCED",
    "sport_background": "TENNIS",
    "primary_priority": "REACH",
    "weight_preference": "MEDIUM",
    "budget_vnd": 8000000,
    "top_k": 3
  },
  "candidate_summary": {
    "paddle_products": 17,
    "finder_ready_before_budget": 4,
    "after_hard_filters": 4,
    "ranked": 3,
    "excluded_by_reason": {"NOT_VERIFIED": 13}
  },
  "results": [
    {
      "rank": 1,
      "product_id": 7,
      "sku": "SPY027279",
      "product_name": "Vợt Pickleball Sypik Triton 5 Pro Ultimate 16mm",
      "brand_name": "Sypik",
      "price": 3590000,
      "total_stock": 28,
      "purchasable_variants": [
        {"variant_id": 1, "color": "Sparkline", "size": null, "stock": 10}
      ],
      "suitability": {
        "score": 91,
        "label": "PHU_HOP_CAO",
        "scoring_coverage": 1,
        "confidence": "HIGH",
        "not_a_probability": true
      },
      "quality": {
        "technical_completeness": 82.5,
        "technical_evidence_coverage": 100,
        "radar_status": "UNSCORED"
      },
      "breakdown": [
        {
          "criterion": "handle_fit",
          "score": 100,
          "weight": 30,
          "rule_ids": ["S-HND-TENNIS-01"],
          "facts": [{"field": "handle_length_mm", "value": 144.78, "unit": "mm"}]
        }
      ],
      "reasons": ["Cán 144,78 mm khớp ưu tiên cán dài/tầm với."],
      "tradeoffs": ["Chưa có swingweight và balance point nên không đánh giá tốc độ vung."],
      "missing_specs": ["balance_point_mm", "swing_weight", "twist_weight"],
      "sources": [
        {"source_id": 1, "title": "SYPIK TRITON 5 PRO ULTIMATE", "url": "https://sypik.com/...", "supported_fields": ["handle_length_mm"]}
      ]
    }
  ],
  "limitations": ["Rule thresholds đang ở trạng thái draft", "Radar không tham gia xếp hạng"]
}
```

Response không trả source fingerprint, evidence note nội bộ, reviewer/user IDs hoặc SQL metadata.

## Empty result 200

Không coi “không có sản phẩm” là lỗi hệ thống:

```json
{
  "algorithm": {"version":"finder-spec-v1.0","rule_version":"geometry-v1.0","radar_used":false},
  "results": [],
  "empty_result": {
    "code": "NO_CANDIDATE",
    "message": "Chưa có vợt đã xác minh, còn hàng và nằm trong ngân sách đã chọn.",
    "reasons": {"OVER_BUDGET":4},
    "suggestions": [
      {"action":"INCREASE_BUDGET","user_must_confirm":true},
      {"action":"CHANGE_PREFERENCES","user_must_confirm":true}
    ]
  }
}
```

Engine không tự thực hiện suggestion.

Nếu hard-filter còn candidates nhưng input không kích hoạt đủ criteria/coverage:

```json
{"results":[],"empty_result":{"code":"INSUFFICIENT_PREFERENCES","message":"Cần thêm ít nhất một ưu tiên để xếp hạng có căn cứ."}}
```

## Errors

- `400 VALIDATION_ERROR`: enum/budget/top_k/unknown field sai; trả `details` bằng nhãn public, không stack/SQL.
- `401`: chỉ khi endpoint sau này được cấu hình private; MVP public không yêu cầu login.
- `429 RATE_LIMITED`.
- `500 INTERNAL_ERROR`: request ID, message chung; log server sanitize.
- `503 DATA_UNAVAILABLE`: không đọc được candidate snapshot; không trả kết quả cũ không rõ thời điểm.

Ví dụ 400:

```json
{"error":{"code":"VALIDATION_ERROR","message":"Dữ liệu tư vấn không hợp lệ","details":[{"field":"budget_vnd","reason":"Phải là số nguyên dương"}]}}
```

## Repository query contract

Một read snapshot cần lấy product/category/brand/spec, VERIFIED sources, variants active/inactive và stock. Không N+1 theo product ở production: ưu tiên 2–3 parameterized queries rồi group trong service. Price hiện ở product; query không giả định variant price.

## Determinism và observability

Cùng DB snapshot + request + algorithm/rule version phải cho cùng output. Log chỉ: request ID, versions, enum answers, budget band, candidate/exclusion counts, latency; không log JWT hoặc dữ liệu cá nhân. Không lưu lịch sử recommendation trong DB Phase 5B.
