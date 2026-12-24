import { useState } from "react";
import { Link } from "react-router-dom";
import { FiAlertTriangle, FiArrowRight, FiCheckCircle, FiInfo } from "react-icons/fi";
import { formatINR } from "../../Utils/format";

const STAT_TONES = {
  green: "bg-emerald-50 text-emerald-700",
  blue: "bg-sky-50 text-sky-700",
  red: "bg-brand-50 text-brand-700",
  slate: "bg-slate-100 text-ink-soft",
};

const STATUS_BADGES = {
  created: <span className="badge-green">New</span>,
  updated: <span className="badge bg-sky-50 text-sky-700 ring-1 ring-sky-600/10">Update</span>,
  unchanged: <span className="badge-slate">No change</span>,
  error: <span className="badge-red">Error</span>,
};

const NOTICE_TONES = {
  info: { icon: FiInfo, className: "text-ink-soft", iconClass: "text-sky-600" },
  warning: { icon: FiAlertTriangle, className: "text-amber-700", iconClass: "" },
};

const EMPTY = <span className="text-ink-muted">—</span>;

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

const formatDateTime = (date) =>
  new Date(date).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

/** The numbers above the table. `verb` words them for a check ("New products") or a finished import ("Created"). */
const summaryStats = (result, saved) => {
  const verb = (past, future) => (saved ? past : future);
  const isLot = result.format === "lot";
  return [
    { label: isLot ? "Units in file" : "Rows in file", value: result.totalRows, tone: "slate" },
    { label: verb("Created", "New products"), value: result.created, tone: "green" },
    { label: verb("Updated", "Will be updated"), value: result.updated, tone: "blue" },
    { label: "No change", value: result.unchanged, tone: "slate", optional: true },
    { label: verb("Units added to stock", "Units to add to stock"), value: isLot ? result.unitsAdded : 0, tone: "green", optional: true },
    { label: verb("Photos uploaded", "Photos to upload"), value: result.photos, tone: "green", optional: true },
    { label: "Errors (skipped)", value: result.failed, tone: "red" },
  ].filter(({ value, optional }) => !optional || value > 0);
};

const heading = (result, saved, repeat) => {
  if (saved) return ["Import finished", "Your store is up to date."];
  if (repeat) {
    return ["This lot was imported before", "Nothing has been saved. Importing it again would add the same units to stock again."];
  }
  if (result.failed > 0) {
    return ["Some rows need attention", "Rows with errors will be skipped. Fix them in Excel, save, and choose the file again."];
  }
  return result.created + result.updated > 0
    ? ["Everything looks good", "Nothing has been saved yet. Click Import to save."]
    : ["Nothing new to import", "Your store already has everything in this file."];
};

const Notice = ({ tone = "info", children }) => {
  const { icon: Icon, className, iconClass } = NOTICE_TONES[tone];
  return (
    <p className={`flex gap-2 ${className}`}>
      <Icon className={`mt-0.5 shrink-0 ${iconClass}`} aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
};

/** A value, with the old one crossed out when the import changes it. */
const Changed = ({ from, to, format = String }) => {
  if (to === undefined) return EMPTY;
  return (
    <>
      {from !== undefined && <s className="mr-1.5 text-ink-muted">{format(from)}</s>}
      <span className="font-semibold text-ink">{format(to)}</span>
    </>
  );
};

/** What is wrong with the row, what to know about it, and what it changes. */
const Details = ({ result: { errors = [], notes = [], changes = [], status } }) => (
  <div className="mt-1 space-y-0.5 text-xs">
    {errors.map((text) => (
      <p key={text} className="font-medium text-brand-700">{text}</p>
    ))}
    {notes.map((text) => (
      <p key={text} className="text-amber-700">{text}</p>
    ))}
    {status === "updated" && changes.length > 0 && <p className="text-ink-muted">Changes: {changes.join(", ")}</p>}
  </div>
);

const ResultRow = ({ result: r }) => (
  <tr>
    <td className="font-mono text-xs text-ink-muted">{formatRows(r.rows || [r.row])}</td>
    <td className="min-w-[15rem]">
      <p className="font-medium text-ink">{r.name || EMPTY}</p>
      <Details result={r} />
    </td>
    <td className="whitespace-nowrap text-right">
      <Changed from={r.previousStock} to={r.stock} />
      {r.added > 0 && <span className="block text-xs font-semibold text-emerald-700">+{r.added}</span>}
    </td>
    <td className="whitespace-nowrap text-right text-xs">{r.originalPrice ? formatINR(r.originalPrice) : EMPTY}</td>
    <td className="whitespace-nowrap text-right text-xs">{r.onlinePrice ? formatINR(r.onlinePrice) : EMPTY}</td>
    <td className="whitespace-nowrap text-right">
      <Changed from={r.previousPrice} to={r.price} format={formatINR} />
    </td>
    <td className="whitespace-nowrap text-right">
      {r.photos || EMPTY}
      {r.newPhotos > 0 && <span className="block text-xs font-semibold text-emerald-700">{r.newPhotos} new</span>}
    </td>
    <td className="whitespace-nowrap">{STATUS_BADGES[r.status]}</td>
  </tr>
);

/** What supplier lot sheets need to say: how they were read, and whether a repeated lot can be recognised. */
const LotNotices = ({ result, repeat }) => {
  const { sheetName, lots = [], serviceTagGuess: guess, hasServiceTags } = result;
  return (
    <>
      <Notice>
        Supplier lot sheet (sheet “{sheetName}”{lots.length > 0 && `, lot ${lots.join(", ")}`}): units with the same model
        and specification become one product, and its quantity goes up by the number of units.
      </Notice>
      {guess && (
        <Notice>
          Service tags were read from column {guess.column}
          {guess.heading ? `, whose heading says “${guess.heading}” instead of “Service Tag”` : ", which has no heading"}.
        </Notice>
      )}
      {!hasServiceTags && !repeat && (
        <Notice tone="warning">
          This sheet has no Service Tag column, so importing the same file again will add its stock again.
        </Notice>
      )}
    </>
  );
};

const RepeatedLot = ({ repeat, allowed, onAllow }) => (
  <div className="rounded-xl bg-red-50 p-3 text-red-800 ring-1 ring-red-600/15">
    <p className="flex gap-2">
      <FiAlertTriangle className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>
        <b>
          {repeat.lots.length ? `Lot ${repeat.lots.join(", ")}` : "This file"} was already imported on{" "}
          {formatDateTime(repeat.lastDate)} ({repeat.units} units).
        </b>{" "}
        This sheet has no Service Tag column, so its units cannot be told apart from the ones already in stock. Add a
        “Service Tag” column to the sheet and check it again.
      </span>
    </p>
    <label className="mt-2 flex cursor-pointer items-center gap-2 pl-6 font-medium">
      <input
        type="checkbox"
        checked={allowed}
        onChange={(e) => onAllow(e.target.checked)}
        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
      />
      These are new units, import them anyway
    </label>
  </div>
);

/**
 * The outcome of checking (`saved` = false) or importing an Excel file, for both the product sheet and
 * supplier lot sheets. `repeat` is set when a lot without service tags was imported before.
 */
const ImportResult = ({ result, saved, repeat, allowRepeat, onAllowRepeat, onReset }) => {
  const someFailed = result.failed > 0 && result.failed < result.results.length;
  const [onlyErrors, setOnlyErrors] = useState(someFailed && !saved);
  const rows = onlyErrors ? result.results.filter((r) => r.status === "error") : result.results;
  const [title, subtitle] = heading(result, saved, repeat);

  return (
    <div className="card overflow-hidden animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
        <div className="flex items-center gap-3">
          {result.failed === 0 && !repeat ? (
            <FiCheckCircle className="shrink-0 text-emerald-600" size={22} aria-hidden="true" />
          ) : (
            <FiAlertTriangle className="shrink-0 text-amber-500" size={22} aria-hidden="true" />
          )}
          <div>
            <p className="font-semibold text-ink">{title}</p>
            <p className="text-xs text-ink-muted">{subtitle}</p>
          </div>
        </div>
        {saved && (
          <div className="flex gap-2">
            <button onClick={onReset} className="btn-secondary">
              Import another file
            </button>
            <Link to="/admin/allproductslist" className="btn-primary">
              View inventory <FiArrowRight aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-3 p-5">
        {summaryStats(result, saved).map(({ label, value, tone }) => (
          <div key={label} className={`rounded-2xl px-4 py-3 ${STAT_TONES[tone]}`}>
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-xs font-medium opacity-80">{label}</p>
          </div>
        ))}
      </div>

      <div className="space-y-2 px-5 pb-4 text-sm">
        {result.format === "lot" && <LotNotices result={result} repeat={repeat} />}
        {repeat && <RepeatedLot repeat={repeat} allowed={allowRepeat} onAllow={onAllowRepeat} />}
        {result.notes?.map((text) => (
          <Notice key={text}>{text}</Notice>
        ))}
        {result.createdCategories?.length > 0 && (
          <Notice>
            {saved ? "New categories created" : "New categories to create"}: <b>{result.createdCategories.join(", ")}</b>
          </Notice>
        )}
        {result.unknownHeaders?.length > 0 && (
          <Notice tone="warning">
            Columns that were not used: <b>{result.unknownHeaders.join(", ")}</b>
          </Notice>
        )}
      </div>

      {someFailed && (
        <label className="flex cursor-pointer items-center gap-2 border-t border-slate-100 px-5 py-3 text-sm text-ink-soft">
          <input
            type="checkbox"
            checked={onlyErrors}
            onChange={(e) => setOnlyErrors(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
          Show only rows with errors
        </label>
      )}

      <div className="scroll-thin max-h-[480px] overflow-auto border-t border-slate-100">
        <table className="table-base">
          <thead className="sticky top-0 z-10">
            <tr>
              <th scope="col">Row</th>
              <th scope="col">Product</th>
              <th scope="col" className="text-right">Quantity</th>
              <th scope="col" className="text-right">MRP</th>
              <th scope="col" className="text-right">Online price</th>
              <th scope="col" className="text-right">Our price</th>
              <th scope="col" className="text-right">Photos</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <ResultRow key={r.row} result={r} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ImportResult;
