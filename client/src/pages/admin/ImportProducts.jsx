import { useRef, useState } from "react";
import { toast } from "react-toastify";
import { FiDownload, FiFileText, FiRefreshCw, FiUploadCloud, FiX } from "react-icons/fi";
import { useImportProductsMutation } from "../../redux/api/productApiSlice";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import { downloadFile } from "../../Utils/download";
import { getErrorMessage } from "../../Utils/errors";
import ImportResult from "./ImportResult";

const DOWNLOADS = {
  blank: { url: "/api/products/import/template", file: "products-blank.xlsx" },
  products: { url: "/api/products/export", file: "products.xlsx" },
  lot: { url: "/api/products/import/template?format=lot", file: "lot-sheet.xlsx" },
};

const HOW_TO_FILL = [
  ["One row = one product", "Columns with a red * are needed, the rest are optional."],
  ["Three prices", "MRP and Online price are shown crossed out. Our price is what the customer pays."],
  ["Quantity", "The pieces you have now. Uploading the same file twice never doubles the stock."],
  ["Photos", "Copy a photo, click a Photo cell in the product's row and press Ctrl+V. A photo link also works."],
];

/** Browsers refuse to upload a file that was saved again after it was chosen. */
const isReadable = (file) =>
  file.slice(0, 1).arrayBuffer().then(
    () => true,
    () => false
  );

const formatSize = (bytes) => (bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

const Step = ({ number, title, children }) => (
  <li className="card flex flex-col p-5">
    <div className="mb-4 flex items-center gap-3">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white">{number}</span>
      <h2 className="font-semibold text-ink">{title}</h2>
    </div>
    {children}
  </li>
);

const DropZone = ({ onPick }) => {
  const [dragging, setDragging] = useState(false);

  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        onPick(e.dataTransfer.files?.[0]);
      }}
      className={`flex flex-1 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 has-[:focus-visible]:ring-offset-2 ${
        dragging ? "border-brand-500 bg-brand-50" : "border-slate-300 bg-white hover:border-brand-400 hover:bg-brand-50/40"
      }`}
    >
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-600 text-white shadow-glow">
        <FiUploadCloud size={22} aria-hidden="true" />
      </span>
      <span className="mt-3 font-semibold text-ink">Drop your Excel here, or click to choose</span>
      <span className="mt-1 text-xs text-ink-muted">.xlsx or .csv · up to 30 MB</span>
      <input type="file" accept=".xlsx,.csv" className="sr-only" onChange={(e) => onPick(e.target.files?.[0])} />
    </label>
  );
};

const ImportProducts = () => {
  useDocumentTitle("Import products");

  const [file, setFile] = useState(null);
  const [outcome, setOutcome] = useState(null); // { result, saved }: the last check or import
  const [allowRepeat, setAllowRepeat] = useState(false); // confirmed: a lot imported before has new units
  const [downloading, setDownloading] = useState("");
  const resultRef = useRef(null);
  const [importProducts, { isLoading }] = useImportProductsMutation();

  const pickFile = (picked) => {
    if (picked && !/\.(xlsx|csv)$/i.test(picked.name)) {
      toast.error("Please choose an .xlsx or .csv file");
      return;
    }
    setFile(picked || null);
    setOutcome(null);
    setAllowRepeat(false);
  };
  const reset = () => pickFile(null);

  const run = async (dryRun) => {
    if (!(await isReadable(file))) {
      toast.info("This file was saved again after you chose it. Please choose it once more.");
      reset();
      return;
    }
    const form = new FormData();
    form.append("file", file);
    form.append("dryRun", String(dryRun));
    form.append("allowRepeat", String(!dryRun && allowRepeat));
    try {
      const result = await importProducts(form).unwrap();
      setOutcome({ result, saved: !dryRun });
      setAllowRepeat(false);
      if (!dryRun) toast.success(`Imported: ${result.created} new, ${result.updated} updated`);
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (err) {
      toast.error(getErrorMessage(err, "Import failed"));
    }
  };

  const download = async (kind) => {
    setDownloading(kind);
    try {
      await downloadFile(DOWNLOADS[kind].url, DOWNLOADS[kind].file);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDownloading("");
    }
  };

  const { result, saved } = outcome || {};
  const checked = Boolean(result) && !saved;
  const willImport = checked ? result.created + result.updated : 0;
  const repeat = checked && result.earlierImport; // lot imported before, and the sheet has no service tags

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Products</p>
        <h1 className="section-title mt-1">Import from Excel</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-muted">
          One Excel for everything: prices, stock, photos and specifications.
        </p>
      </div>

      <ol className="grid gap-4 lg:grid-cols-3">
        <Step number="1" title="Download the Excel">
          <div className="space-y-3">
            <button onClick={() => download("products")} disabled={Boolean(downloading)} className="btn-primary w-full py-3">
              <FiDownload aria-hidden="true" /> {downloading === "products" ? "Preparing…" : "My products"}
            </button>
            <p className="text-xs text-ink-muted">Everything in your store. Change prices, stock or photos and upload it again.</p>
            <button onClick={() => download("blank")} disabled={Boolean(downloading)} className="btn-secondary w-full py-3">
              <FiFileText aria-hidden="true" /> {downloading === "blank" ? "Preparing…" : "Blank sheet"}
            </button>
            <p className="text-xs text-ink-muted">For new products. It has an example row and a help page.</p>
          </div>
        </Step>

        <Step number="2" title="Fill it in">
          <dl className="space-y-3 text-sm">
            {HOW_TO_FILL.map(([title, text]) => (
              <div key={title}>
                <dt className="font-semibold text-ink">{title}</dt>
                <dd className="text-xs text-ink-muted">{text}</dd>
              </div>
            ))}
          </dl>
        </Step>

        <Step number="3" title="Upload it">
          {file ? (
            <div className="flex flex-1 flex-col gap-3">
              <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                  <FiFileText size={20} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{file.name}</p>
                  <p className="text-xs text-ink-muted">{formatSize(file.size)}</p>
                </div>
                <button onClick={reset} disabled={isLoading} className="btn-ghost px-2.5" aria-label="Remove file">
                  <FiX aria-hidden="true" />
                </button>
              </div>
              {!saved && (
                <button onClick={() => run(true)} disabled={isLoading} className={`${checked ? "btn-secondary" : "btn-primary"} w-full py-3`}>
                  <FiRefreshCw className={isLoading ? "animate-spin" : ""} aria-hidden="true" /> {checked ? "Check again" : "Check file"}
                </button>
              )}
              {willImport > 0 && (
                <button onClick={() => run(false)} disabled={isLoading || (repeat && !allowRepeat)} className="btn-primary w-full py-3">
                  {isLoading ? "Working…" : `Import ${willImport} product${willImport > 1 ? "s" : ""}`}
                </button>
              )}
              <p className="text-xs text-ink-muted" aria-live="polite">
                {isLoading && result?.photos > 0
                  ? `Uploading ${result.photos} photo${result.photos > 1 ? "s" : ""}. This can take a few minutes, please keep this page open.`
                  : !result && "Checking saves nothing. You see every change first, then import."}
              </p>
            </div>
          ) : (
            <DropZone onPick={pickFile} />
          )}
        </Step>
      </ol>

      {result && (
        <div ref={resultRef} className="scroll-mt-28">
          <ImportResult
            key={saved ? "saved" : "checked"}
            result={result}
            saved={saved}
            repeat={repeat}
            allowRepeat={allowRepeat}
            onAllowRepeat={setAllowRepeat}
            onReset={reset}
          />
        </div>
      )}

      <p className="text-sm text-ink-muted">
        Got a supplier&apos;s lot sheet (Make, Model, Full Specification)? Upload it as it is: equal laptops are counted and
        added to your stock.{" "}
        <button onClick={() => download("lot")} disabled={Boolean(downloading)} className="font-medium text-brand-600 hover:underline">
          Download a blank lot sheet
        </button>
      </p>
    </div>
  );
};

export default ImportProducts;
