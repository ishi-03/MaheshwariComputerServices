import { useMemo, useState } from "react";
import { toast } from "react-toastify";
import { FiEdit2, FiTrash2, FiRefreshCw } from "react-icons/fi";
import {
  useGetAllRestockHistoryQuery,
  useUpdateRestockHistoryMutation,
  useDeleteRestockHistoryMutation,
} from "../../redux/api/restockApiSlice";
import Loader from "../../components/Loader";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import { getErrorMessage } from "../../Utils/errors";
import { formatINR } from "../../Utils/format";

const RestockHistoryPage = () => {
  useDocumentTitle("Restock history");

  const { data: history = [], isLoading, error } = useGetAllRestockHistoryQuery();
  const [updateRestockHistory] = useUpdateRestockHistoryMutation();
  const [deleteRestockHistory] = useDeleteRestockHistoryMutation();

  const [product, setProduct] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const productNames = useMemo(
    () => [...new Set(history.map((h) => h.product?.name).filter(Boolean))].sort(),
    [history]
  );

  const filtered = useMemo(() => {
    // Parse the date bounds once, not once per row
    const from = startDate ? new Date(`${startDate}T00:00:00`) : null;
    const to = endDate ? new Date(`${endDate}T23:59:59.999`) : null;
    return history.filter((h) => {
      if (product && h.product?.name !== product) return false;
      const d = new Date(h.date);
      if (from && d < from) return false;
      if (to && d > to) return false;
      return true;
    });
  }, [history, product, startDate, endDate]);

  const totalUnits = filtered.reduce((a, h) => a + (h.quantity || 0), 0);
  const totalCost = filtered.reduce((a, h) => a + (h.quantity || 0) * (h.product?.purchasePrice || 0), 0);

  const handleUpdate = async (entry) => {
    const val = window.prompt("New quantity for this restock entry:", entry.quantity);
    if (val === null) return;
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return toast.error("Enter a valid number");
    try {
      await updateRestockHistory({ id: entry._id, updatedData: { quantity: n } }).unwrap();
      toast.success("Restock entry updated (stock adjusted)");
    } catch (err) {
      toast.error(getErrorMessage(err, "Update failed"));
    }
  };

  const handleDelete = async (entry) => {
    if (!window.confirm("Delete this record? Product stock will not change.")) return;
    try {
      await deleteRestockHistory(entry._id).unwrap();
      toast.success("Record deleted");
    } catch (err) {
      toast.error(getErrorMessage(err, "Delete failed"));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Inventory</p>
        <h1 className="section-title mt-1">Restock history</h1>
        <p className="mt-1 text-sm text-ink-muted">Every stock addition, from the Inventory page or an Excel import.</p>
      </div>

      <div className="card grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="restock-product" className="label">
            Product
          </label>
          <select id="restock-product" value={product} onChange={(e) => setProduct(e.target.value)} className="input">
            <option value="">All products</option>
            {productNames.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="restock-from" className="label">
            From
          </label>
          <input
            id="restock-from"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="input"
          />
        </div>
        <div>
          <label htmlFor="restock-to" className="label">
            To
          </label>
          <input
            id="restock-to"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="input"
          />
        </div>
        <div className="flex items-end">
          <button
            onClick={() => {
              setProduct("");
              setStartDate("");
              setEndDate("");
            }}
            className="btn-secondary w-full"
          >
            <FiRefreshCw /> Reset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          ["Entries", filtered.length],
          ["Units added", totalUnits],
          ["Cost", formatINR(totalCost)],
        ].map(([l, v]) => (
          <div key={l} className="card p-4">
            <p className="text-xl font-bold text-ink">{v}</p>
            <p className="text-xs text-ink-muted">{l}</p>
          </div>
        ))}
      </div>

      <div className="card overflow-hidden">
        {isLoading ? (
          <Loader label="Loading history…" />
        ) : error ? (
          <p className="p-8 text-center text-brand-700">Could not load restock history.</p>
        ) : filtered.length === 0 ? (
          <p className="p-12 text-center text-ink-muted">No restock records found.</p>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="table-base">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Product</th>
                  <th scope="col" className="text-right">Qty added</th>
                  <th scope="col" className="text-right">Unit cost</th>
                  <th scope="col" className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((h) => (
                  <tr key={h._id}>
                    <td className="whitespace-nowrap">
                      {new Date(h.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                    </td>
                    <td>
                      <p className="font-medium text-ink">{h.product?.name || <span className="text-ink-muted">Deleted product</span>}</p>
                      {h.note && <p className="text-xs text-ink-muted">{h.note}</p>}
                    </td>
                    <td className="text-right">
                      <span className="badge-green">+{h.quantity}</span>
                    </td>
                    <td className="whitespace-nowrap text-right">
                      {h.product?.purchasePrice ? formatINR(h.product.purchasePrice) : "—"}
                    </td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => handleUpdate(h)}
                          className="btn-ghost px-2.5 py-2"
                          title="Edit quantity"
                          aria-label={`Edit quantity for ${h.product?.name || "deleted product"}`}
                        >
                          <FiEdit2 aria-hidden="true" />
                        </button>
                        <button
                          onClick={() => handleDelete(h)}
                          className="btn-ghost px-2.5 py-2 hover:text-brand-600"
                          title="Delete"
                          aria-label={`Delete restock record for ${h.product?.name || "deleted product"}`}
                        >
                          <FiTrash2 aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default RestockHistoryPage;
