import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import AdminButton from "../../components/adminButton";
import OutlineIcon from "../../components/header/OutlineIcon";
import { confirmProductImport, downloadProductImportTemplate, previewProductImport } from "../../api/productImportApi";
import "./style.scss";

const listPath = "/admin/products";
const money = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const labels = {
  static_weight_min_g: "Khối lượng tối thiểu (g)", static_weight_max_g: "Khối lượng tối đa (g)",
  average_weight_g: "Khối lượng trung bình (g)", core_thickness_mm: "Độ dày lõi (mm)",
  paddle_length_mm: "Chiều dài vợt (mm)", paddle_width_mm: "Chiều rộng vợt (mm)",
  handle_length_mm: "Chiều dài cán (mm)", grip_circumference_mm: "Chu vi cán (mm)",
  balance_point_mm: "Điểm cân bằng (mm)", swing_weight: "Quán tính vung (kg·cm²)",
  twist_weight: "Quán tính xoắn (kg·cm²)", face_material: "Vật liệu mặt",
  core_material: "Vật liệu lõi", construction: "Cấu tạo", paddle_shape: "Dáng vợt",
};
const shapes = { STANDARD: "Tiêu chuẩn", ELONGATED: "Kéo dài", WIDEBODY: "Mặt rộng", HYBRID: "Kết hợp", OTHER: "Khác" };
const countLabels = { products: "Sản phẩm", variants: "Biến thể", images: "Ảnh", specs: "Hồ sơ vợt", sources: "Nguồn minh chứng" };
const invalidPreview = new Set(["PREVIEW_EXPIRED", "PREVIEW_NOT_FOUND", "PREVIEW_CONSUMED", "PREVIEW_CHANGED", "IMAGE_CHANGED", "CATALOG_CHANGED", "DUPLICATE_IDENTIFIER", "IDEMPOTENCY_CONFLICT"]);
const fileIssues = (error) => Array.isArray(error.response?.data?.issues) ? error.response.data.issues : [];
const errorMessage = (error, fallback) => typeof error.response?.data?.message === "string" ? error.response.data.message : fallback;
const steps = ["Chuẩn bị tệp", "Kiểm tra dữ liệu", "Xác nhận nhập", "Kết quả"];

function FilePicker({ name, label, accept, multiple, summary, disabled, onChange }) {
  const input = useRef(null);
  return <fieldset className="bulk-import__picker" disabled={disabled}>
    <legend>{label}</legend>
    <p id={`bulk-${name}-selection`}>{summary || "Chưa chọn tệp"}</p>
    <input ref={input} name={name} type="file" accept={accept} multiple={multiple} hidden
      onChange={(event) => {
        if (event.target.files.length) onChange(name, Array.from(event.target.files));
        event.target.value = "";
      }} />
    <div>
      <AdminButton variant="secondary" icon="fa-folder-open" aria-describedby={`bulk-${name}-selection`}
        aria-label={`${summary ? "Thay" : "Chọn"} ${multiple ? "ảnh sản phẩm" : "tệp Excel"}`}
        onClick={() => input.current.click()}>{summary ? "Thay tệp" : "Chọn tệp"}</AdminButton>
      {summary && <AdminButton variant="ghost" onClick={(event) => {
        event.currentTarget.previousElementSibling?.focus();
        onChange(name, []);
      }}>Bỏ chọn</AdminButton>}
    </div>
  </fieldset>;
}

function Counts({ counts }) {
  return <dl className="bulk-import__counts">
    {Object.entries(countLabels).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{counts[key] ?? 0}</dd></div>)}
  </dl>;
}

function Issues({ issues }) {
  if (!issues.length) return null;
  return <ul className="bulk-import__issues" aria-label="Kết quả kiểm tra tệp">
    {issues.map(({ severity, sheet, row, field, message }, index) => (
      <li key={index} data-warning={severity === "WARNING"}>
        <strong>{[severity === "WARNING" ? "Cảnh báo" : "Lỗi", sheet, row && `Dòng ${row}`, field].filter(Boolean).join(" · ")}</strong>
        <span>{message}</span>
      </li>
    ))}
  </ul>;
}

function ImagePreview({ file, filename }) {
  const image = useRef(null);
  useEffect(() => {
    if (!file) return;
    const element = image.current;
    const url = URL.createObjectURL(file);
    element.src = url;
    return () => {
      element.removeAttribute("src");
      URL.revokeObjectURL(url);
    };
  }, [file]);
  return <figure>{file && <img ref={image} alt={filename} loading="lazy" />}<figcaption>{filename}</figcaption></figure>;
}

function ProductPreview({ item, files }) {
  const { product, variants, specs, images, sources } = item;
  return <details className="bulk-import__product">
    <summary>
      <strong>{product.product_name}</strong>
      <span>{product.sku} · {money.format(product.price_vnd)} · {variants.length} biến thể</span>
    </summary>
    <p>{product.category_name} · {product.brand_name}</p>
    <p>Đường dẫn sản phẩm: <strong>{product.slug}</strong></p>
    {product.old_price_vnd != null && <p>Giá cũ: {money.format(product.old_price_vnd)}</p>}
    <h4>Biến thể và tồn kho</h4>
    <div className="bulk-import__table" role="region" aria-label="Bảng biến thể có thể cuộn" tabIndex={0}>
      <table>
        <thead><tr>{["Mã biến thể", "Phân loại", "Tồn kho"].map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{variants.map((variant) => <tr key={variant.variant_key}>
          <th scope="row">{variant.variant_key}</th>
          <td>{[variant.color, variant.size].filter(Boolean).join(" / ") || "Không phân loại"}</td>
          <td>{variant.stock}</td>
        </tr>)}</tbody>
      </table>
    </div>
    {images.length > 0 && <div className="bulk-import__images">
      {images.map((image) => <div key={`${image.role}-${image.variant_key}`}>
        <ImagePreview file={files.get(image.filename)} filename={image.filename} />
        <small>{image.variant_key ? `Biến thể ${image.variant_key}` : "Ảnh chính sản phẩm"}</small>
      </div>)}
    </div>}
    {specs && <>
      <h4>Thông số vợt</h4>
      <dl className="bulk-import__specs">{Object.entries(labels).map(([key, label]) => (
        <div key={key}><dt>{label}</dt><dd>{key === "paddle_shape" ? (shapes[specs[key]] ?? "Chưa có dữ liệu") : (specs[key] ?? "Chưa có dữ liệu")}</dd></div>
      ))}</dl>
      <p>{sources.length} nguồn minh chứng · Chờ xác minh sau khi nhập</p>
    </>}
  </details>;
}

export default function AdminProductImportPage() {
  const [workbook, setWorkbook] = useState(null);
  const [images, setImages] = useState([]);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [issues, setIssues] = useState([]);
  const [busy, setBusy] = useState("");
  const [retry, setRetry] = useState(false);
  const [approved, setApproved] = useState(false);
  const [previewAttempted, setPreviewAttempted] = useState(false);
  const inFlight = useRef(false);
  const key = useRef(null);
  const confirmation = useRef(null);

  function changeFiles(name, files) {
    if (inFlight.current || retry) return;
    if (name === "workbook") setWorkbook(files[0] ?? null);
    else setImages(files);
    key.current = null;
    setPreview(null);
    setResult(null);
    setError(null);
    setIssues([]);
    setApproved(false);
    setPreviewAttempted(false);
  }

  async function run(kind, action) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(kind);
    setError(null);
    setIssues([]);
    try { await action(); }
    finally {
      inFlight.current = false;
      setBusy("");
    }
  }

  function requestPreview(event) {
    event.preventDefault();
    if (!workbook || retry) return;
    void run("preview", async () => {
      setPreviewAttempted(true);
      setPreview(null);
      setResult(null);
      setApproved(false);
      key.current = null;
      try { setPreview(await previewProductImport(workbook, images)); }
      catch (failure) {
        setError(errorMessage(failure, "Không thể kiểm tra tệp. Hãy thử lại."));
        setIssues(fileIssues(failure));
      }
    });
  }

  function confirm() {
    if (!preview?.can_confirm || !approved || result) return;
    confirmation.current?.close();
    void run("confirm", async () => {
      try {
        if (!globalThis.crypto?.randomUUID) {
          setError("Hãy mở trang qua HTTPS hoặc localhost để xác nhận nhập.");
          return;
        }
        key.current ??= globalThis.crypto.randomUUID();
        setResult(await confirmProductImport(preview, key.current));
        setRetry(false);
      } catch (failure) {
        const code = failure.response?.data?.code;
        const stale = invalidPreview.has(code);
        const uncertain = Boolean(key.current) && !stale;
        setRetry(uncertain);
        if (stale) {
          setPreview(null);
          setApproved(false);
        }
        setError(errorMessage(failure, "Chưa nhận được kết quả nhập. Hãy thử lại cùng lượt xác nhận."));
        setIssues(fileIssues(failure));
      }
    });
  }

  function cancelConfirmation() {
    setApproved(false);
    confirmation.current?.close();
  }

  const filesByName = new Map(images.map((file) => [file.name, file]));
  const step = result ? 3 : preview?.can_confirm ? 2 : previewAttempted ? 1 : 0;
  return <div className="bulk-import">
    <header className="bulk-import__header">
      <div><h2>Nhập hàng loạt</h2><p>Tạo sản phẩm mới từ mẫu Excel tiếng Việt, tối đa 150 sản phẩm mỗi lô.</p></div>
      <Link className="bulk-import__back" to={listPath}><OutlineIcon name="arrow" />Quay lại</Link>
    </header>

    <nav aria-label="Tiến trình nhập hàng">
      <ol className="bulk-import__steps">
        {steps.map((label, index) => <li key={label} aria-current={index === step ? "step" : undefined}
          data-done={index < step}><span aria-hidden="true">{index + 1}</span>{label}</li>)}
      </ol>
    </nav>

    <section className="bulk-import__section" aria-labelledby="bulk-input">
      <div className="bulk-import__header">
        <h3 id="bulk-input">Tệp nhập</h3>
        <AdminButton icon="fa-download" disabled={Boolean(busy)} loading={busy === "download"} onClick={() => run("download", async () => {
          try { await downloadProductImportTemplate(); }
          catch { setError("Không tải được mẫu Excel. Hãy thử lại."); }
        })}>Tải mẫu Excel tiếng Việt</AdminButton>
      </div>
      <form onSubmit={requestPreview}>
        <div className="bulk-import__files">
          <FilePicker name="workbook" label="Tệp Excel (.xlsx)" accept=".xlsx" summary={workbook?.name}
            disabled={Boolean(busy) || retry} onChange={changeFiles} />
          <FilePicker name="images" label="Ảnh sản phẩm (tùy chọn)" accept=".jpg,.jpeg,.png,.webp" multiple
            summary={images.length ? `${images.length} ảnh đã chọn` : ""} disabled={Boolean(busy) || retry} onChange={changeFiles} />
        </div>
        <aside className="bulk-import__guidance" aria-label="Hướng dẫn nhập tệp">
          <h4>Hướng dẫn nhập</h4>
          <ul>
            <li>Giữ nguyên bảy sheet trong mẫu Excel. Mỗi lô tối đa 150 sản phẩm.</li>
            <li>Tên ảnh phải trùng với khai báo trong sheet Hình ảnh. Tối đa 5 MiB mỗi ảnh và 150 MiB cả lượt tải.</li>
          </ul>
        </aside>
        <AdminButton variant="primary" type="submit" disabled={!workbook || Boolean(busy) || retry} loading={busy === "preview"}>Kiểm tra và xem trước</AdminButton>
        {busy === "preview" && <p role="status">Đang kiểm tra tệp và đối chiếu dữ liệu…</p>}
      </form>
    </section>
    {error && <div role="alert" className="bulk-import__notice">{error}</div>}
    <Issues issues={issues} />

    {preview && !result && <section className="bulk-import__section" aria-labelledby="bulk-preview">
      <h3 id="bulk-preview">Xem trước lô nhập</h3>
      <p>Bản xem trước có hiệu lực đến {new Date(preview.expires_at).toLocaleString("vi-VN")}.</p>
      <Counts counts={preview.counts} />
      <Issues issues={preview.issues} />
      {preview.products.map((item) => <ProductPreview key={item.product.product_key} item={item} files={filesByName} />)}
      {preview.can_confirm ? <div className="bulk-import__confirm">
        <p role="status">{busy === "confirm" ? "Đang chờ kết quả nhập…" : retry
          ? "Hãy thử lại trên màn hình này để lấy kết quả bằng cùng khóa xác nhận."
          : "Đã hoàn tất kiểm tra. Xem lại dữ liệu trước khi xác nhận nhập."}</p>
        <AdminButton variant="primary" disabled={Boolean(busy)} loading={busy === "confirm"}
          onClick={retry ? confirm : () => confirmation.current.showModal()}>
          {retry ? "Thử lại cùng lượt xác nhận" : "Xác nhận nhập sản phẩm"}
        </AdminButton>
        <dialog ref={confirmation} className="admin-modal__content bulk-import__dialog" aria-labelledby="bulk-confirm-title"
          onCancel={(event) => { event.preventDefault(); cancelConfirmation(); }}
          onClick={(event) => { if (event.target === event.currentTarget) cancelConfirmation(); }}>
          <div>
            <header className="admin-modal__header"><h3 id="bulk-confirm-title">Xác nhận nhập sản phẩm</h3></header>
            <div className="bulk-import__dialog-body">
              <p>Sản phẩm mới được tạo ở trạng thái ngừng bán.</p>
              <label><input type="checkbox" checked={approved} onChange={(event) => setApproved(event.target.checked)} />
                Tôi đã kiểm tra nội dung và đồng ý nhập lô này.
              </label>
            </div>
            <footer>
              <AdminButton onClick={cancelConfirmation}>Hủy</AdminButton>
              <AdminButton variant="primary" disabled={!approved} onClick={confirm}>Xác nhận nhập</AdminButton>
            </footer>
          </div>
        </dialog>
      </div> : <p role="status">Hãy sửa các lỗi trong tệp rồi kiểm tra lại để tiếp tục.</p>}
    </section>}

    {result && <section className="bulk-import__section" aria-labelledby="bulk-result" aria-live="polite">
      <h3 id="bulk-result">Đã nhập sản phẩm</h3>
      <Counts counts={result.counts} />
      <p>Sản phẩm ở trạng thái ngừng bán. Hồ sơ vợt và nguồn minh chứng chờ kiểm tra trong Admin.</p>
      <ul>{result.products.map((product) => <li key={product.product_id}>
        <Link to={`${listPath}/${product.product_id}/variants`}>
          {preview.products.find((item) => item.product.product_key === product.product_key)?.product.product_name || product.product_key}
        </Link> · Mã sản phẩm {product.product_id}
      </li>)}</ul>
      <Link className="bulk-import__back" to={listPath}><OutlineIcon name="arrow" />Quản lý sản phẩm</Link>
    </section>}
  </div>;
}
