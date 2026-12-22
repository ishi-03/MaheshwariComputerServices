const styles = {
  success: "bg-emerald-50 text-emerald-800 ring-emerald-600/15",
  error: "bg-brand-50 text-brand-800 ring-brand-600/15",
  danger: "bg-brand-50 text-brand-800 ring-brand-600/15",
  info: "bg-sky-50 text-sky-800 ring-sky-600/15",
};

const Message = ({ variant = "info", children }) => (
  <div
    // Errors are announced by screen readers as soon as they appear
    role={variant === "danger" || variant === "error" ? "alert" : undefined}
    className={`rounded-xl px-4 py-3 text-sm ring-1 ${styles[variant] || styles.info}`}
  >
    {children}
  </div>
);

export default Message;
