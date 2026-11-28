# LuzzShop — Phase 5F.1: Release Preparation & Git Checkpoint

Ngày kiểm tra: 28/11/2026 (Asia/Saigon)

## 1. Kết luận

**READY FOR GIT CHECKPOINT sau khi chủ dự án phê duyệt commit plan; chưa READY để tự động production release.**

Phạm vi deterministic đã vượt Phase 5E và source runtime không thay đổi sau UAT. Ollama vẫn NO-GO, Gemini/OpenAI BLOCKED, Mock chỉ dành cho test. Không cần migration mới. Trước production cần chốt cơ chế host/process manager, API origin, release commit và bộ biến môi trường thực tế.

Trong Phase này không stage, commit, push, backup, restore, deploy hoặc thay đổi production flags.

## 2. Git state

| Thuộc tính | Giá trị |
|---|---|
| Branch | `develop` |
| HEAD | `c521afd80a3765fa4c199f80e8da4af0541a8766` |
| Upstream | `origin/develop` |
| Ahead / behind | `0 / 0` |
| Remote | `https://github.com/Vunguyen204/LuzzShop.git` |
| Modified tracked files | 9 |
| Untracked files trước báo cáo 5F.1 | 105 |
| Staged files | 0 |

HEAD/upstream vẫn là checkpoint Phase 5C.1. Toàn bộ Phase 5D–5E đang ở working tree và chưa commit. Không có thay đổi staged.

### Phân loại working tree

- Backend runtime: 30 file mới và 4 file runtime tracked được sửa.
- Backend tests/fixtures/results: 33 file mới và 1 integration test tracked được sửa.
- Frontend: 7 file mới và 4 file tracked được sửa.
- Database test tooling: 1 file Phase 5E mới.
- Documentation: 34 file Phase 5D–5E trước báo cáo này.

Các cảnh báo LF → CRLF là cảnh báo working-tree của Git trên Windows, không phải diff nội dung hay secret.

## 3. Security và artifact audit

### PASS

- `Backend/.env` được `.gitignore` loại trừ.
- `node_modules`, `Frontend/dist` và log được ignore.
- Không có `.sql` backup, option file credential, runtime log, model weight (`gguf`, `safetensors`, `bin`) hoặc database dump trong phạm vi thay đổi.
- Không có OpenAI/GitHub key, JWT thật, private key hoặc access token được phát hiện.
- Benchmark JSON nhỏ hơn 200 KiB/file và chỉ chứa synthetic result, model tag, latency/tài nguyên và evaluator output.
- Phase 5E JSON chỉ chứa clone name đã xóa, synthetic order ID và kết quả UAT; không chứa PII khách hàng thật.

### Cảnh báo đã phân loại

`Backend/test/paddleSpec.integration.test.js` có `JWT_SECRET` literal dành riêng cho integration test. Đây là giá trị tổng hợp, không dùng bởi production và không phải credential thật; có thể commit cùng test.

### File cần loại trừ khỏi checkpoint

- `Backend/.env` và mọi `.env` thực tế.
- `Frontend/dist/`.
- `node_modules/` ở mọi cấp.
- Thư mục backup ngoài repo và mọi file SQL production.
- Ollama model store trên ổ D.
- Log/temporary option file/credential file nếu phát sinh sau này.

Hiện không có file nào trong danh sách trên xuất hiện ở `git status`.

## 4. Commit plan đề xuất

Đề xuất 4 commit có dependency rõ ràng, không chia quá nhỏ. Chưa thực hiện staging.

### Commit 1 — Backend runtime và contract

`feat: add deterministic paddle advisor and guarded chatbot backend`

Runtime:

- `Backend/server.js`
- `Backend/routes/paddleFinderRoutes.js`
- `Backend/routes/chatbotRoutes.js`
- `Backend/controllers/paddleAdvisorController.js`
- `Backend/controllers/chatbotController.js`
- `Backend/config/paddleAdvisorConfig.js`
- `Backend/config/chatbotConfig.js`
- `Backend/middleware/paddleAdvisorLimits.js`
- `Backend/middleware/chatbotLimits.js`
- `Backend/providers/aiProviderAdapter.js`
- `Backend/providers/mockAIProvider.js`
- `Backend/providers/ollamaIntentProvider.js`
- `Backend/repositories/chatbotCatalogRepository.js`
- `Backend/validators/paddleAdvisorValidator.js`
- `Backend/validators/chatbotValidator.js`
- `Backend/services/paddleExplanationService.js`
- `Backend/services/paddleFinderService.js`
- `Backend/services/paddleContextFingerprintService.js`
- `Backend/services/paddleAdvisorBudgetGuard.js`
- `Backend/services/paddleAdvisorCircuitBreaker.js`
- `Backend/services/paddleAdvisorClaimCatalog.js`
- `Backend/services/paddleAdvisorClaimSelector.js`
- `Backend/services/paddleAdvisorFallbackService.js`
- `Backend/services/paddleAdvisorIntentRouter.js`
- `Backend/services/paddleAdvisorOutputValidator.js`
- `Backend/services/paddleAdvisorPromptPolicy.js`
- `Backend/services/paddleAdvisorResponseRenderer.js`
- `Backend/services/paddleAdvisorService.js`
- `Backend/services/paddleAdvisorTokenCounter.js`
- `Backend/services/chatbotCatalogService.js`
- `Backend/services/chatbotFinderDraftService.js`
- `Backend/services/chatbotIntentRouter.js`
- `Backend/services/chatbotService.js`
- `Backend/services/chatbotSessionStore.js`

Contract/targeted tests:

- `Backend/test/paddleSpec.integration.test.js`
- `Backend/test/paddleAdvisor.api.test.js`
- `Backend/test/paddleAdvisor.unit.test.js`
- `Backend/test/chatbot.api.test.js`
- `Backend/test/chatbot.unit.test.js`
- `Backend/test/chatbot.quality.test.js`
- `Backend/test/fixtures/chatbotQualityCases.json`

Core documents:

- `docs/paddle-finder/phase-5d-ai-advisor-api-contract.md`
- `docs/paddle-finder/phase-5d-ai-advisor-architecture-design.md`
- `docs/paddle-finder/phase-5d-ai-advisor-design-report.md`
- `docs/paddle-finder/phase-5d-ai-advisor-guardrails.md`
- `docs/paddle-finder/phase-5d-ai-advisor-prompt-policy.md`
- `docs/paddle-finder/phase-5d-ai-advisor-test-plan.md`
- `docs/paddle-finder/phase-5d1a-backend-ai-advisor-report.md`
- `docs/paddle-finder/phase-5d1c0-chatbot-api-contract.md`
- `docs/paddle-finder/phase-5d1c0-chatbot-business-requirements.md`
- `docs/paddle-finder/phase-5d1c0-hybrid-ai-architecture.md`
- `docs/paddle-finder/phase-5d1c0-security-and-guardrails.md`
- `docs/paddle-finder/phase-5d1c4-chatbot-backend-report.md`

### Commit 2 — Frontend Chatbot và Finder Advisor

`feat: add deterministic chatbot and finder advisor interfaces`

- `Frontend/.env.example`
- `Frontend/src/api/paddleFinderApi.js`
- `Frontend/src/api/chatbotApi.js`
- `Frontend/src/config/chatbot.js`
- `Frontend/src/layouts/userLayout/index.jsx`
- `Frontend/src/pages/paddleFinderPage/index.jsx`
- `Frontend/src/components/chatbotWidget/index.jsx`
- `Frontend/src/components/chatbotWidget/style.scss`
- `Frontend/src/components/finderAdvisor/index.jsx`
- `Frontend/src/components/finderAdvisor/style.scss`
- `Frontend/test/chatbot.test.js`
- `docs/paddle-finder/phase-5d2-chatbot-frontend-report.md`

### Commit 3 — Local AI R&D và evidence tái lập

`test: add reproducible local AI benchmarks and safety evidence`

Fixtures/runners:

- `Backend/test/fixtures/localAiAdvisorDependent.json`
- `Backend/test/fixtures/localAiChatbotBenchmark.json`
- `Backend/test/fixtures/localAiSemanticOptimization.json`
- `Backend/test/local-ai-advisor-benchmark.js`
- `Backend/test/local-ai-advisor-refinement.js`
- `Backend/test/local-ai-benchmark.js`
- `Backend/test/local-ai-chatbot-stability.js`
- `Backend/test/local-ai-ollama-integration-smoke.js`
- `Backend/test/local-ai-resource-benchmark.js`
- `Backend/test/local-ai-semantic-optimization.js`

Result JSON:

- toàn bộ `Backend/test/results/local-ai-*.json` hiện có.

R&D reports:

- `docs/paddle-finder/phase-5d1b-ai-benchmark-plan.md`
- `docs/paddle-finder/phase-5d1b-ai-cost-assessment.md`
- `docs/paddle-finder/phase-5d1b-ai-provider-comparison.md`
- `docs/paddle-finder/phase-5d1b-ai-provider-selection-report.md`
- `docs/paddle-finder/phase-5d1c0-hardware-assessment-report.md`
- `docs/paddle-finder/phase-5d1c0-local-model-selection.md`
- `docs/paddle-finder/phase-5d1c0-system-reassessment-report.md`
- `docs/paddle-finder/phase-5d1c0-updated-roadmap.md`
- `docs/paddle-finder/phase-5d1c1-acceptance-report.md`
- `docs/paddle-finder/phase-5d1c1-local-ai-security-report.md`
- `docs/paddle-finder/phase-5d1c1-local-model-performance-report.md`
- `docs/paddle-finder/phase-5d1c1-model-comparison-report.md`
- `docs/paddle-finder/phase-5d1c1-ollama-installation-report.md`
- `docs/paddle-finder/phase-5d1c1-vietnamese-quality-benchmark.md`
- `docs/paddle-finder/phase-5d1c1a-semantic-optimization-report.md`
- `docs/paddle-finder/phase-5d1c1a1-advisor-refinement-report.md`
- `docs/paddle-finder/phase-5d1c1b-qwen3-8b-benchmark-report.md`
- `docs/paddle-finder/phase-5d1c2-ollama-integration-report.md`
- `docs/paddle-finder/phase-5d1c2a-runtime-recovery-report.md`
- `docs/paddle-finder/phase-5d3-ai-safety-cost-quality-report.md`

Việc commit evidence không đồng nghĩa Ollama được chấp thuận production. Model weights không nằm trong commit.

### Commit 4 — Full-stack UAT và release preparation

`test: add full-stack UAT and release preparation evidence`

- `Database/tests/phase-5e-uat-environment.js`
- `Backend/test/phase-5e-fullstack-uat.js`
- `Backend/test/results/phase-5e-fullstack-uat.json`
- `docs/paddle-finder/phase-5e-full-stack-uat-report.md`
- `docs/paddle-finder/phase-5f1-release-preparation-report.md`

Trước mỗi commit cần chạy `git diff --cached --check`, security scan theo staged scope và test tối thiểu của commit trong worktree/snapshot tương ứng.

## 5. Release scope v1.0

Bao gồm:

- Paddle Finder questionnaire và Recommendation Engine hiện hành.
- Finder Advisor deterministic, grounded vào Recommendation Engine và verified evidence.
- Chatbot deterministic: catalog, giá, tồn kho, Paddle Specs, so sánh, multi-turn Finder và product links.
- RAM session đơn instance, ownership capability, expiry/reset, validation, rate/concurrency guard.
- Safe fallback, context fingerprint và CB09/CB10 limitation.

Không bao gồm:

- Ollama/Gemini/OpenAI live.
- Corpus CB09/CB10 chưa phê duyệt.
- Vector database, fine-tuning, order tracking/chat commerce actions.
- Database migration hoặc schema change mới.

## 6. Production feature flag matrix đề xuất

### Backend runtime

| Tính năng | Biến | Giá trị đề xuất | Ghi chú |
|---|---|---:|---|
| Paddle Finder | Không có flag riêng | ON qua route hiện hữu | Navigation vẫn do bảng `menus` quản lý |
| Chatbot deterministic | `CHATBOT_ENABLED` | `true` | Không cần provider |
| Chatbot Ollama | `CHATBOT_OLLAMA_ENABLED` | `false` | Bắt buộc OFF |
| Finder Advisor | `AI_ADVISOR_ENABLED` | `true` | Deterministic path hoạt động với provider `none` |
| Provider | `AI_ADVISOR_PROVIDER` | `none` | Không dùng `mock` hoặc `ollama` |
| Mock allow | `AI_ADVISOR_ALLOW_MOCK` | `false` | Mock còn bị chặn thêm bởi `NODE_ENV=production` |
| Ollama Advisor | `AI_ADVISOR_OLLAMA_ENABLED` | `false` | Bắt buộc OFF |
| Gemini/OpenAI | Không có runtime integration | OFF/BLOCKED | Không cấu hình key |

Backend chỉ tạo Mock provider khi đồng thời `provider=mock`, allow flag bật và `NODE_ENV` là `test` hoặc `development`. Production không thỏa guard này.

### Frontend build-time

| Biến | Giá trị release đề xuất |
|---|---:|
| `VITE_CHATBOT_ENABLED` | `true` |
| `VITE_FINDER_ADVISOR_ENABLED` | `true` |
| `VITE_API_BASE_URL` | Origin Backend production đã phê duyệt |

Các biến `VITE_*` được đóng vào bundle khi build. Thay đổi chúng yêu cầu rebuild/redeploy Frontend; không phải runtime toggle. `.env.example` tiếp tục mặc định OFF để fail-safe.

## 7. Compatibility và operational limits

### API

- Endpoint mới là additive: `POST /api/chatbot/messages`, reset session và `POST /api/paddle-finder/advisor`.
- `POST /api/paddle-finder/recommendations` chỉ bổ sung `context_fingerprint`; client cũ có thể bỏ qua field.
- Product/cart/checkout/order API không thay đổi trong Phase 5D–5F.

### Database

- Không có migration mới.
- Runtime tương thích production hiện tại: MariaDB 11.5.2, 17 bảng, migration 002/003/004 đã hiện diện, 4 trigger Paddle Specs.
- Finder/Chatbot chỉ đọc catalog/Paddle Specs; session nằm trong RAM.
- Phase 5E đã xác nhận production row count không đổi sau UAT clone.

### Session/rate limit

Mặc định phù hợp demo/single instance:

- idle TTL 20 phút, absolute TTL 60 phút;
- tối đa 12 user turns;
- tối đa 500 sessions/process;
- 20 request/phút/owner;
- concurrency 2/owner, 10/process.

Giới hạn: restart làm mất session; nhiều Backend instances không chia sẻ session/rate limit. Release v1.0 chỉ nên chạy một instance hoặc dùng sticky routing với chấp nhận mất session khi restart. Horizontal scale cần shared store ở phase sau.

### Nội dung truyền thông

- Không quảng bá đây là LLM/AI live.
- Nên mô tả là “trợ lý tư vấn dựa trên dữ liệu sản phẩm đã xác minh và quy tắc của LuzzShop”.
- CB09/CB10 phải tiếp tục nói rõ chưa có corpus chính thức được cấu hình.

## 8. Deployment plan đề xuất

Repository không có GitHub Actions, Docker, PM2 ecosystem, Windows service manifest hay Nginx config. Quy trình hiện quan sát được là chạy Backend bằng `node server.js`/`npm start` và build Frontend bằng Vite. Chủ dự án phải xác nhận service manager và web host thực tế trước release.

### Preflight

1. Phê duyệt 4 commit, tạo local checkpoint rồi kiểm tra commit SHA/release diff.
2. Chạy security scan, Backend 71/71, commerce 11/11, Frontend 16/16, lint/build trên đúng release commit.
3. Xác nhận production vẫn là MariaDB 11.5.2 / `luzzshop` / 17 bảng / migrations 002–004.
4. Tạo backup mới và restore-verify theo tooling đã phê duyệt; dù không có schema change, đây là safety gate cho release ứng dụng có commerce dùng chung.
5. Chốt Backend host/port, TLS/reverse proxy, `VITE_API_BASE_URL`, CORS origin và service account.
6. Chốt single-instance topology và memory ceiling.
7. Xác nhận không có auto-deploy ngoài repo khi push `develop`.

### Thứ tự phát hành

1. Đưa ứng dụng vào maintenance ngắn hoặc chuẩn bị atomic switch.
2. Giữ database nguyên trạng; không chạy migration.
3. Phát hành Backend release artifact với deterministic flags ON, provider `none`, mọi live AI/mock flag OFF.
4. Kiểm tra Backend root, catalog, Finder, Advisor deterministic, Chatbot greeting/search và commerce read endpoint.
5. Build Frontend bằng API origin production và hai UI flags ON.
6. Phát hành `Frontend/dist` theo cơ chế atomic directory/symlink của host thực tế.
7. Chạy smoke test rồi mở lại traffic.

### Production smoke

- Product listing/detail, menu Paddle Finder.
- Questionnaire 6 bước; giá/tồn kho/rank/evidence hợp lệ.
- Advisor deterministic không thay rank/score.
- Chatbot greeting, search, giá/tồn kho, limitation CB09/CB10.
- Session reset và wrong-owner rejection.
- Widget không xuất hiện ở Admin/checkout.
- Guest cart/checkout smoke theo đơn test được phê duyệt; xác nhận stock/idempotency.
- Kiểm tra 4xx/5xx, memory/session count và không có request tới Ollama/cloud.

### Stop conditions

- Database identity/schema khác baseline.
- Backend không kết nối DB hoặc bất kỳ commerce smoke nào fail.
- Mock/Ollama/cloud provider được khởi tạo.
- Finder rank/score khác engine baseline, unsupported claim hoặc product link không hợp lệ.
- Frontend bundle trỏ sai API origin.
- 5xx tăng, memory tăng bất thường hoặc session isolation fail.

## 9. Kill switch và rollback

### Kill switch không rollback code

1. Đặt `CHATBOT_ENABLED=false` và restart Backend để trả 503 an toàn.
2. Đặt `AI_ADVISOR_ENABLED=false` và restart Backend để Advisor dùng fallback disabled.
3. Luôn giữ `CHATBOT_OLLAMA_ENABLED=false`, `AI_ADVISOR_OLLAMA_ENABLED=false`, `AI_ADVISOR_ALLOW_MOCK=false`.
4. Vì UI flags là build-time, muốn ẩn widget/Advisor phải rebuild Frontend với hai `VITE_*` bằng `false`; Backend kill switch bảo vệ ngay trong thời gian chờ rebuild.

### Rollback release

1. Disable Chatbot/Advisor Backend để giảm bề mặt lỗi.
2. Chuyển Frontend về artifact/commit trước release.
3. Chuyển Backend về artifact/commit trước release và restart.
4. Smoke product, cart, checkout, order và inventory.
5. Không restore database và không chạy migration DOWN: release này không đổi schema, còn restore có thể làm mất order/inventory phát sinh sau backup.
6. Session RAM mới bị mất khi rollback/restart là hành vi chấp nhận của MVP; dữ liệu commerce không phụ thuộc session chatbot.

## 10. Test evidence tái sử dụng

Không chạy lại test vì runtime/config không thay đổi sau Phase 5E.

- Full-stack API UAT: 14/14 PASS.
- Backend Chatbot/Advisor/Finder: 71/71 PASS.
- Commerce integration: 11/11 PASS.
- Frontend: 16/16 PASS.
- ESLint và Vite build: PASS.
- Responsive 390/768/1440/1920: PASS.
- Ollama stability: FAIL/NO-GO từ Phase 5D.3.

## 11. GO/NO-GO theo phạm vi

| Phạm vi | Trạng thái |
|---|---|
| Git checkpoint theo 4 commit | GO sau phê duyệt |
| Paddle Finder deterministic | GO |
| Chatbot deterministic single-instance | GO có điều kiện cấu hình |
| Finder Advisor deterministic | GO có điều kiện cấu hình |
| Mock production | NO-GO |
| Ollama/Gemini/OpenAI live | NO-GO |
| CB09/CB10 đầy đủ | NO-GO; limitation vẫn hợp lệ |
| Production release | NO-GO cho tới khi chốt host/process manager, API origin, backup/restore gate và release commit |

## 12. Quyết định cần chủ dự án phê duyệt

1. Phê duyệt hoặc điều chỉnh kế hoạch 4 commit ở mục 4.
2. Có commit toàn bộ benchmark result JSON và R&D reports để phục vụ đồ án hay chỉ giữ tập evidence tối thiểu.
3. Xác nhận deployment topology thực tế: Backend process manager/service, Frontend web host/reverse proxy và domain/API origin.
4. Xác nhận release chạy một Backend instance trong MVP.
5. Phê duyệt production feature matrix ở mục 6.
6. Xác nhận wording public không tuyên bố LLM live.
7. Phê duyệt checkpoint Git riêng trước; production release phải có lệnh xác nhận riêng sau đó.
