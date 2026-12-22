import { useEffect } from "react";
import { isRouteErrorResponse, Link, useRouteError } from "react-router-dom";
import { FiAlertTriangle, FiHome, FiRefreshCw } from "react-icons/fi";
import useDocumentTitle from "../hooks/useDocumentTitle";

const RELOAD_KEY = "chunk-reload-at";

// After a new deploy, old lazily-loaded chunks no longer exist on the server
const isChunkLoadError = (error) =>
  /dynamically imported module|Importing a module script failed|Loading chunk|Unable to preload CSS/i.test(
    String(error?.message || "")
  );

/** Route-level error screen. Also used as the 404 page (no error = unknown URL). */
const RouteError = () => {
  const error = useRouteError();
  const notFound = !error || (isRouteErrorResponse(error) && error.status === 404);
  useDocumentTitle(notFound ? "Page not found" : "Something went wrong");

  useEffect(() => {
    if (!isChunkLoadError(error)) return;
    const lastReload = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
    if (Date.now() - lastReload > 10000) {
      sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
      window.location.reload();
    }
  }, [error]);

  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600" aria-hidden="true">
        <FiAlertTriangle size={26} />
      </span>
      <h1 className="section-title">{notFound ? "Page not found" : "Something went wrong"}</h1>
      <p className="mt-2 max-w-md text-ink-muted">
        {notFound
          ? "The page you are looking for does not exist or has been moved."
          : "Please reload the page. If the problem continues, try again in a few minutes."}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {!notFound && (
          <button type="button" onClick={() => window.location.reload()} className="btn-primary">
            <FiRefreshCw aria-hidden="true" /> Reload
          </button>
        )}
        <Link to="/" className={notFound ? "btn-primary" : "btn-secondary"}>
          <FiHome aria-hidden="true" /> Go home
        </Link>
      </div>
    </div>
  );
};

export default RouteError;
