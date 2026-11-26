# LuzzShop Paddle Finder — Phase 4A Backend API

Status: implemented and tested. Frontend was not changed.

## Endpoint base and authorization

Base path: `/api/admin/paddle-specs`.

Every endpoint requires `Authorization: Bearer <token>` and an existing user with `role_id = 1`. Authentication and authorization reuse the existing middleware.

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | List paddle products with spec/source/quality status |
| GET | `/:productId` | Product, spec, sources, completeness and missing fields |
| POST | `/:productId` | Create one blank DRAFT spec for a paddle product |
| PUT | `/:productId/technical` | Update whitelisted technical facts |
| PUT | `/:productId/scores` | Update six scores, rubric version and rationale |
| POST | `/:productId/submit` | Move DRAFT/REJECTED to IN_REVIEW |
| POST | `/:productId/review` | VERIFIED or REJECTED decision |
| POST | `/:productId/sources` | Add an evidence source |
| GET | `/:productId/sources/:sourceId` | Get a source |
| PUT | `/:productId/sources/:sourceId` | Update a source |
| DELETE | `/:productId/sources/:sourceId` | Delete a source |
| POST | `/:productId/sources/:sourceId/review` | Verify or reject a source |

## Representative requests

Create a draft:

```http
POST /api/admin/paddle-specs/7
Authorization: Bearer <admin-token>
Content-Type: application/json

{}
```

Update technical facts; omitted fields remain unchanged and explicit `null` clears a field:

```json
{
  "static_weight_min_g": 220,
  "static_weight_max_g": 230,
  "core_thickness_mm": 16,
  "face_material": "Value copied from a verified source",
  "paddle_shape": "HYBRID"
}
```

Add a source. The server generates the SHA-256 fingerprint; clients cannot supply it:

```json
{
  "source_type": "MANUFACTURER",
  "source_title": "Manufacturer technical page",
  "source_locator": "https://manufacturer.example/model",
  "accessed_at": "2026-11-18T10:00:00Z",
  "supported_fields": ["static_weight_min_g", "static_weight_max_g", "power_score"],
  "evidence_note": "Short paraphrased evidence and measurement context",
  "is_primary": true
}
```

Verify a source:

```json
{ "decision": "VERIFIED" }
```

Update rubric scores:

```json
{
  "power_score": 70,
  "control_score": 72,
  "spin_score": 68,
  "forgiveness_score": 75,
  "maneuverability_score": 71,
  "comfort_score": 73,
  "rubric_version": "v1.0",
  "score_rationale": {
    "power": {
      "band": "HIGH",
      "reason": "Short reviewer rationale based only on verified evidence",
      "sourceIds": [1]
    }
  }
}
```

All six rationale entries are required before VERIFIED. Each must have a non-empty reason and reference at least one VERIFIED source belonging to the same spec.

Review a spec:

```json
{
  "decision": "VERIFIED",
  "review_note": "Optional approval note"
}
```

Rejecting a spec or source requires `review_note`.

## Response shape

Detail and mutation responses contain:

```json
{
  "product": {},
  "spec": {},
  "sources": [],
  "quality": {
    "completeness": 75,
    "finder_ready": false,
    "missing": [],
    "breakdown": {
      "identity": 5,
      "weight": 10,
      "core": 10,
      "face_construction": 10,
      "dimensions_shape": 10,
      "advanced_metrics": 5,
      "rubric_scores": 30,
      "provenance": 15,
      "review_metadata": 5
    }
  }
}
```

`finder_ready` additionally evaluates product status and live positive stock. Budget remains a future recommendation-request filter and is not part of Admin verification.

## Business and safety behavior

- Category is identified by the actual slug `vot-pickleball`.
- UNIQUE and service checks enforce one spec per product.
- All writes use parameter placeholders; dynamic column names come only from server-side whitelists.
- Multi-step operations use transactions.
- Only rubric `v1.0` is accepted.
- Source fingerprints are server-generated SHA-256 values.
- `INTERNAL_REVIEW` requires an evidence/method note before creation and verification.
- VERIFIED requires six scores, six valid rationale entries, a verified source, rubric v1.0 and completeness at least 75.
- Missing optional technical fields do not independently block approval if weighted completeness still reaches 75.
- Any spec/source mutation reads back the database state after trigger execution.
- Database errors are mapped to public messages; SQL text/internal errors are not returned.
- No technical value is inferred from product names or descriptions.

## Test result

Isolated Paddle API integration tests: 8/8 PASS.

Full Backend suite: 14/14 PASS, including the six existing order/inventory tests.

Covered cases:

- Guest/user/admin authorization.
- Paddle-category guard and one-to-one uniqueness.
- Technical/score/source validation and safe errors.
- CRUD and verification of sources.
- DRAFT → IN_REVIEW → VERIFIED/REJECTED.
- Incomplete specs cannot be verified.
- Completeness and Finder-ready evaluation.
- Spec/source trigger invalidation and read-back.
- Out-of-stock products are not Finder-ready.
- Duplicate source fingerprint.
- Existing order and stock regression.

All fixtures were created in generated `luzzshop_paddle_it_*` databases. Test databases were removed. Production `luzzshop.paddle_specs` and `paddle_spec_sources` remain empty.

## Running locally

From `Backend`:

```powershell
npm run test:paddle
npm test
npm start
```

Use the existing login endpoint to obtain an Admin token, then call the endpoints above. Do not enter factual data until its source has been collected and reviewed.

## Deferred decisions and work

- No API pagination is necessary for the current 17-paddle catalog; add it if the catalog grows.
- There is no audit-history table per the approved MVP scope.
- Reviewer and editor may be the same Admin per the approved MVP decision.
- Public Finder/recommendation endpoints are not part of Phase 4A.
- Admin UI is not part of Phase 4A.
- Real paddle facts and scores remain unpopulated pending source collection.
