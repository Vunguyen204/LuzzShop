# Phase 5D.1C.1 — Báo cáo cài đặt Ollama

Ngày kiểm tra: 27/11/2026 (Asia/Saigon).

## Kết quả

- Ollama standalone chính thức v0.40.18, nguồn `https://ollama.com/download/ollama-windows-amd64.zip`.
- Archive: 1.717.307.988 byte; SHA-256 `CA97292AC1E9ACC77FCF473BB2741FA6ACD12E3798F261B419680068B7CC4C16`; 80 entry, có `ollama.exe`.
- Binary: `D:/AI/Ollama/bin/ollama.exe`; model: `D:/AI/Ollama/models`; không nằm trong repository.
- API `http://127.0.0.1:11434`; socket thực tế chỉ bind `127.0.0.1`, PID tại thời điểm kiểm tra 26652.
- User environment: `OLLAMA_MODELS`, `OLLAMA_HOST=127.0.0.1:11434`, `OLLAMA_NO_CLOUD=1`, `OLLAMA_NUM_PARALLEL=1`, `OLLAMA_MAX_LOADED_MODELS=1`.

## Model

| Tag | Digest | Dung lượng | Metadata thực tế | Quantization | License |
|---|---|---:|---|---|---|
| `qwen3:4b-instruct-2507-q4_K_M` | `0edcdef34593eac1aa2be9c7d06c432dcf81945adca5eca2f27662c18f168ba0` | 2.497.293.803 B | 4.0B | Q4_K_M | Apache-2.0 |
| `qwen3:1.7b-q4_K_M` | `8f68893c685c3ddff2aa3fffce2aa60a30bb2da65ca488b61fff134a4d1730e7` | 1.359.293.444 B | 2.0B | Q4_K_M | Apache-2.0 |

Tag 1.7B hiện báo 2.0B parameters qua API; báo cáo dùng metadata thực tế. Tổng model storage đo được 3,592 GiB. Không tải model 8B.

## Lưu ý

Installer GUI ban đầu không tạo installation có thể xác minh; không kill tiến trình không rõ nguồn. Phương án standalone chính thức được dùng. Không thay firewall, driver hay machine-wide configuration.
