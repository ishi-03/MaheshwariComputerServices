/** Green badge when `ok`, amber otherwise (paid / delivered states). */
const StatusBadge = ({ ok, okText = "Completed", pendingText = "Pending" }) =>
  ok ? <span className="badge-green">{okText}</span> : <span className="badge-amber">{pendingText}</span>;

export default StatusBadge;
