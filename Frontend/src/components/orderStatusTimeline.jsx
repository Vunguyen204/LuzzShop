import "./orderStatusTimeline.scss";

const dateTime = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});

export default function OrderStatusTimeline({ status, history = [], labels }) {
  return (
    <section className="order-status-timeline" aria-label="Theo dõi trạng thái đơn hàng">
      <h3>Theo dõi đơn hàng</h3>
      <p>Trạng thái hiện tại <strong>{labels[status] || status || "Chưa có thông tin"}</strong></p>
      {history.length ? (
        <ol>
          {history.map((event) => (
            <li key={event.history_id}>
              <strong>{labels[event.to_status] || event.to_status}</strong>
              <time dateTime={event.recorded_at}>{dateTime.format(new Date(event.recorded_at))}</time>
            </li>
          ))}
        </ol>
      ) : <p>Chưa có lịch sử trạng thái được ghi nhận cho đơn hàng này.</p>}
    </section>
  );
}
