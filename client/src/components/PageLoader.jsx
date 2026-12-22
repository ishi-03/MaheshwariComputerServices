import Loader from "./Loader";

/** Placeholder shown while a lazily loaded page downloads (reserves height to avoid layout shift). */
const PageLoader = () => (
  <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-live="polite">
    <Loader label="Loading…" />
  </div>
);

export default PageLoader;
