const Loader = ({ label }) => (
  <div role="status" className="flex flex-col items-center justify-center gap-3 py-6">
    <div className="h-12 w-12 animate-spin rounded-full border-4 border-brand-100 border-t-brand-600" aria-hidden="true" />
    {label ? <p className="text-sm text-ink-muted">{label}</p> : <span className="sr-only">Loading…</span>}
  </div>
);

export default Loader;
