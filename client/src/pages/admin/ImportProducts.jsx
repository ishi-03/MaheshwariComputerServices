import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FiDownload,
  FiUploadCloud,
  FiFileText,
  FiX,
  FiCheckCircle,
  FiAlertTriangle,
  FiRefreshCw,
  FiArrowRight,
  FiInfo,
} from "react-icons/fi";
import { useImportProductsMutation } from "../../redux/api/productApiSlice";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import { downloadFile } from "../../Utils/download";
import { getErrorMessage } from "../../Utils/errors";
import { formatINR } from "../../Utils/format";

const STAT_TONES = {
  green: "bg-emerald-50 text-emerald-700",
  blue: "bg-sky-50 text-sky-700",
  red: "bg-brand-50 text-brand-700",
  slate: "bg-slate-100 text-ink-soft",
};

const STEPS = [
  ["1", "Pick your file", "Your supplier's lot sheet as it is, or one of our templates."],
  ["2", "Check", "Every row is checked before anything is saved."],
  ["3", "Import", "Valid rows are saved. Fix errors in Excel and upload again."],
];

const DOWNLOADS = {
  lot: { url: "/api/products/import/template?format=lot", file: "lot-sheet-template.xlsx" },
  detailed: { url: "/api/products/import/template", file: "product-import-template.xlsx" },
  export: { url: "/api/products/export", file: "products.xlsx" },
};

const Stat = ({ label, value, tone }) => (
  <div className={`rounded-2xl px-4 py-3 ${STAT_TONES[tone]}`}>
    <p className="text-2xl font-bold">{value}</p>
    <p className="text-xs font-medium opacity-80">{label}</p>
  </div>
);

const statusBadge = {
  created: <span className="badge-green">New</span>,
  updated: <span className="badge bg-sky-50 text-sky-700 ring-1 ring-sky-600/10">Update</span>,
  unchanged: <span className="badge-slate">No change</span>,
  error: <span className="badge-red">Error</span>,
};

/** [5, 6, 7, 12] -> "5–7, 12" */
const formatRows = (rows) => {
  const parts = [];
  for (let i = 0; i < rows.length; i++) {
    const start = rows[i];
    while (i + 1 < rows.length && rows[i + 1] === rows[i] + 1) i++;
    parts.push(start === rows[i] ? `${start}` : `${start}–${rows[i]}`);
  }
  return parts.join(", ");
};

const Details = ({ result }) => {
  if (result.errors?.length) {
    return (
      <ul className="list-disc space-y-0.5 pl-4 text-brand-700">
        {result.errors.map((e) => (
          <li key={e}>{e}</li>
        ))}
      </ul>
    );
  }
  if (result.notes?.length) {
    return (
      <ul className="list-disc space-y-0.5 pl-4 text-amber-700">
        {result.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    );
  }
  return <span className="text-ink-muted">OK</span>;
};

const summaryStats = (result, done) => {
  const verb = (past, future) => (done ? past : future);
  if (result.format === "lot") {
    return [
      { label: "Units in file", value: result.totalRows, tone: "slate" },
      { label: "Products", value: result.products, tone: "slate" },
      { label: verb("Created", "New products"), value: result.created, tone: "green" },
      { label: verb("Updated", "Will be updated"), value: result.updated, tone: "blue" },
      result.unchanged > 0 && { label: "No change", value: result.unchanged, tone: "slate" },
      { label: verb("Units added to stock", "Units to add to stock"), value: result.unitsAdded, tone: "green" },
      { label: "Errors (skipped)", value: result.failed, tone: "red" },
    ].filter(Boolean);
  }
  return [
    { label: "Rows in file", value: result.totalRows, tone: "slate" },
    { label: verb("Created", "Will be created"), value: result.created, tone: "green" },
    { label: verb("Updated", "Will be updated"), value: result.updated, tone: "blue" },
    { label: "Errors (skipped)", value: result.failed, tone: "red" },
  ];
};

const ImportProducts = () => {
  useDocumentTitle("Import products");

  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState(null); // dry-run result
  const [done, setDone] = useState(null); // real import result
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [downloading, setDownloading] = useState("");
  const inputRef = useRef(null);
  const [importProducts, { isLoading }] = useImportProductsMutation();

  const pickFile = (f) => {
    if (!f) return;
    if (!/\.(xlsx|csv)$/i.test(f.name)) {
      toast.error("Please choose an .xlsx or .csv file");
      return;
    }
    setFile(f);
    setPreview(null);
    setDone(null);
  };

  const run = async (dryRun) => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("dryRun", dryRun ? "true" : "false");
    try {
      const res = await importProducts(fd).unwrap();
      if (dryRun) {
        setPreview(res);
        setOnlyErrors(res.failed > 0 && res.failed < res.results.length);
      } else {
        setDone(res);
        setPreview(null);
        toast.success(
          res.format === "lot"
            ? `Imported: ${res.created} new, ${res.updated} updated, ${res.unitsAdded} units added to stock`
            : `Imported: ${res.created} new, ${res.updated} updated`
        );
      }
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

  const reset = () => {
    setFile(null);
    setPreview(null);
    setDone(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const result = done || preview;
  const isLot = result?.format === "lot";
  const rows = result ? (onlyErrors ? result.results.filter((r) => r.status === "error") : result.results) : [];
  const willImport = preview ? preview.created + preview.updated : 0;

  let heading = "Some rows need attention";
  let subheading = "Rows with errors will be skipped. Fix them in Excel and upload again.";
  if (done) {
    heading = "Import finished";
    subheading = "Products are live in your store.";
  } else if (result?.failed === 0) {
    heading = willImport ? "Everything looks good" : "Nothing new to import";
    subheading = willImport
      ? "Nothing has been saved yet. Click Import to save."
      : "Every unit in this file is already in your inventory.";
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Products</p>
          <h1 className="section-title mt-1">Import from Excel</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-muted">
            Upload your supplier&apos;s lot sheet (Service Tag, Make, Model, Full Specification, Price) as it is, or our
            detailed template. Existing products are updated, not duplicated.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => download("export")} className="btn-secondary" disabled={!!downloading}>
            <FiDownload /> {downloading === "export" ? "Preparing…" : "Export current products"}
          </button>
          <button onClick={() => download("detailed")} className="btn-secondary" disabled={!!downloading}>
            <FiFileText /> {downloading === "detailed" ? "Preparing…" : "Detailed template"}
          </button>
          <button onClick={() => download("lot")} className="btn-dark" disabled={!!downloading}>
            <FiFileText /> {downloading === "lot" ? "Preparing…" : "Lot sheet template"}
          </button>
        </div>
      </div>

      {/* Steps */}
      <ol className="grid gap-3 sm:grid-cols-3">
        {STEPS.map(([n, t, d]) => (
          <li key={n} className="card flex gap-3 p-4">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-sm font-bold text-brand-700">
              {n}
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">{t}</p>
              <p className="text-xs text-ink-muted">{d}</p>
            </div>
          </li>
        ))}
      </ol>

      {/* Drop zone */}
      {!file ? (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pickFile(e.dataTransfer.files?.[0]);
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-14 text-center transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 has-[:focus-visible]:ring-offset-2 ${
            dragging ? "border-brand-500 bg-brand-50" : "border-slate-300 bg-white hover:border-brand-400 hover:bg-brand-50/40"
          }`}
        >
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-600 text-white shadow-glow">
            <FiUploadCloud size={26} />
          </span>
          <p className="mt-4 text-base font-semibold text-ink">Drop your Excel file here, or click to browse</p>
          <p className="mt-1 text-sm text-ink-muted">.xlsx or .csv · up to 5 MB · max 2000 rows</p>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.csv"
            className="sr-only"
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
        </label>
      ) : (
        <div className="card flex flex-wrap items-center gap-4 p-4">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
            <FiFileText size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-ink">{file.name}</p>
            <p className="text-xs text-ink-muted">{(file.size / 1024).toFixed(1)} KB</p>
          </div>
          {!done && (
            <button onClick={() => run(true)} className="btn-secondary" disabled={isLoading}>
              <FiRefreshCw className={isLoading && !preview ? "animate-spin" : ""} /> {preview ? "Re-check" : "Check file"}
            </button>
          )}
          {preview && willImport > 0 && (
            <button onClick={() => run(false)} className="btn-primary" disabled={isLoading}>
              {isLoading ? "Importing…" : `Import ${willImport} product${willImport > 1 ? "s" : ""}`}
            </button>
          )}
          <button onClick={reset} className="btn-ghost px-2.5" aria-label="Remove file">
            <FiX />
          </button>
        </div>
      )}

      {/* Result */}
      {result && (
        <div className="card overflow-hidden animate-fade-up">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
            <div className="flex items-center gap-3">
              {result.failed === 0 ? (
                <FiCheckCircle className="text-emerald-600" size={22} />
              ) : (
                <FiAlertTriangle className="text-amber-500" size={22} />
              )}
              <div>
                <p className="font-semibold text-ink">{heading}</p>
                <p className="text-xs text-ink-muted">{subheading}</p>
              </div>
            </div>
            {done && (
              <div className="flex gap-2">
                <button onClick={reset} className="btn-secondary">
                  Import another file
                </button>
                <Link to="/admin/allproductslist" className="btn-primary">
                  View inventory <FiArrowRight />
                </Link>
              </div>
            )}
          </div>

          <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3 p-5">
            {summaryStats(result, done).map((s) => (
              <Stat key={s.label} {...s} />
            ))}
          </div>

          <div className="space-y-2 px-5 pb-4 text-sm">
            {isLot && (
              <p className="flex gap-2 text-ink-soft">
                <FiInfo className="mt-0.5 shrink-0 text-sky-600" />
                <span>
                  Supplier lot sheet detected (sheet “{result.sheetName}”{result.lots?.length > 0 && `, lot ${result.lots.join(", ")}`}).
                  Units with the same model and specification become one product, and its stock is the number of units.
                  <b> Price</b> is the selling price and <b>Online Price</b> is shown struck through as the MRP.
                </span>
              </p>
            )}
            {isLot && !result.hasServiceTags && (
              <p className="flex gap-2 text-amber-700">
                <FiAlertTriangle className="mt-0.5 shrink-0" />
                <span>
                  This sheet has no Service Tag column, so importing the same file again will add its stock again.
                </span>
              </p>
            )}
            {result.createdCategories?.length > 0 && (
              <p className="text-ink-soft">
                <b>New categories{done ? " created" : " to create"}:</b> {result.createdCategories.join(", ")}
              </p>
            )}
            {result.unknownHeaders?.length > 0 && (
              <p className="text-amber-700">
                <b>Ignored columns:</b> {result.unknownHeaders.join(", ")}
              </p>
            )}
          </div>

          {result.failed > 0 && result.failed < result.results.length && (
            <div className="flex items-center gap-2 border-t border-slate-100 px-5 py-3 text-sm">
              <label className="flex cursor-pointer items-center gap-2 text-ink-soft">
                <input
                  type="checkbox"
                  checked={onlyErrors}
                  onChange={(e) => setOnlyErrors(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                Show only rows with errors
              </label>
            </div>
          )}

          <div className="max-h-[480px] overflow-auto scroll-thin border-t border-slate-100">
            <table className="table-base">
              <thead className="sticky top-0">
                <tr>
                  <th scope="col" className="w-24">{isLot ? "Rows" : "Row"}</th>
                  <th scope="col">Product</th>
                  {isLot && (
                    <>
                      <th scope="col" className="w-28 text-right">Units</th>
                      <th scope="col" className="w-32 text-right">Price</th>
                    </>
                  )}
                  <th scope="col" className="w-28">Status</th>
                  <th scope="col">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.row}>
                    <td className="font-mono text-xs text-ink-muted">#{formatRows(r.rows || [r.row])}</td>
                    <td className="font-medium text-ink">{r.name || <span className="text-ink-muted">—</span>}</td>
                    {isLot && (
                      <>
                        <td className="whitespace-nowrap text-right text-xs">
                          {r.units ? (
                            <>
                              <span className={r.added ? "font-semibold text-emerald-700" : "text-ink-muted"}>+{r.added}</span>
                              {r.added !== r.units && <span className="text-ink-muted"> of {r.units}</span>}
                            </>
                          ) : (
                            <span className="text-ink-muted">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap text-right text-xs">
                          {r.price ? (
                            <>
                              <span className="font-semibold text-ink">{formatINR(r.price)}</span>
                              {r.previousPrice !== undefined && (
                                <span className="block text-ink-muted">
                                  was <s>{formatINR(r.previousPrice)}</s>
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-ink-muted">—</span>
                          )}
                        </td>
                      </>
                    )}
                    <td>{statusBadge[r.status]}</td>
                    <td className="text-xs">
                      <Details result={r} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card p-5 text-sm text-ink-soft">
        <p className="font-semibold text-ink">Tips</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            <b>Supplier lot sheet:</b> one row per unit. RAM, storage, processor, display, OS and graphics are read from{" "}
            <b>Full Specification</b>, and <b>Make</b> decides the category (LT = Laptops, DT = Desktops).
          </li>
          <li>
            Service tags are remembered, so uploading the same sheet again never adds a unit twice. A new lot adds only its
            new units to the stock.
          </li>
          <li>
            <b>Detailed template:</b> one product per row with every specification. Rows are matched by <b>Name</b>, and
            for updates only filled cells change.
          </li>
          <li>Categories are created automatically if they don&apos;t exist yet.</li>
          <li>
            Photos: paste image links in an <b>Image URLs</b> column, or add photos later from{" "}
            <Link to="/admin/allproductslist" className="font-medium text-brand-600 hover:underline">
              Inventory → Edit
            </Link>
            .
          </li>
          <li>To change many prices or stock at once: export current products, edit them in Excel, then import that file.</li>
        </ul>
      </div>
    </div>
  );
};

export default ImportProducts;
