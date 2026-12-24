import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FiSearch,
  FiEdit2,
  FiTrash2,
  FiPlus,
  FiUploadCloud,
  FiDownload,
  FiBox,
  FiAlertTriangle,
  FiLayers,
  FiDollarSign,
  FiImage,
} from "react-icons/fi";
import { useAllProductsQuery, useDeleteProductMutation } from "../../redux/api/productApiSlice";
import { useRestockProductMutation } from "../../redux/api/restockApiSlice";
import Loader from "../../components/Loader";
import ProductImage from "../../components/ProductImage";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import { downloadFile } from "../../Utils/download";
import { getErrorMessage } from "../../Utils/errors";
import { formatINR } from "../../Utils/format";
import { formatRam, formatStorage } from "../../Utils/specs";

const LOW_STOCK = 3;
const THUMB_WIDTHS = [96]; // 48px thumbnail at 2x

const STAT_TONES = {
  slate: "bg-slate-100 text-ink-soft",
  red: "bg-brand-50 text-brand-600",
  amber: "bg-amber-50 text-amber-600",
  green: "bg-emerald-50 text-emerald-600",
};

const STOCK_FILTERS = [
  ["all", "All"],
  ["low", "Low stock"],
  ["out", "Out of stock"],
];

const StatCard = ({ icon: Icon, label, value, tone = "slate" }) => {
  return (
    <div className="card flex items-center gap-4 p-4">
      <span className={`grid h-11 w-11 place-items-center rounded-xl ${STAT_TONES[tone]}`}>
        <Icon size={20} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-xl font-bold text-ink">{value}</p>
        <p className="text-xs text-ink-muted">{label}</p>
      </div>
    </div>
  );
};

const StockBadge = ({ stock }) =>
  stock <= 0 ? (
    <span className="badge-red">Out of stock</span>
  ) : stock <= LOW_STOCK ? (
    <span className="badge-amber">{stock} · Low</span>
  ) : (
    <span className="badge-green">{stock} in stock</span>
  );

const RestockCell = ({ product }) => {
  const [qty, setQty] = useState("");
  const [restock, { isLoading }] = useRestockProductMutation();

  const submit = async (e) => {
    e.preventDefault();
    const n = parseInt(qty, 10);
    if (!n || n <= 0) return toast.error("Enter a quantity greater than 0");
    try {
      await restock({ productId: product._id, quantity: n }).unwrap();
      toast.success(`Added ${n} to ${product.name}`);
      setQty("");
    } catch (err) {
      toast.error(getErrorMessage(err, "Restock failed"));
    }
  };

  return (
    <form onSubmit={submit} className="flex items-center gap-1.5">
      <input
        type="number"
        min="1"
        value={qty}
        onChange={(e) => setQty(e.target.value)}
        placeholder="Qty"
        aria-label={`Quantity to add to ${product.name}`}
        className="input w-20 px-2.5 py-1.5"
      />
      <button
        type="submit"
        disabled={isLoading || !qty}
        className="btn-secondary px-2.5 py-1.5"
        title="Add stock"
        aria-label={`Add stock to ${product.name}`}
      >
        <FiPlus aria-hidden="true" />
      </button>
    </form>
  );
};

const AllProducts = () => {
  useDocumentTitle("Inventory");

  const { data: products = [], isLoading, error } = useAllProductsQuery();
  const [deleteProduct] = useDeleteProductMutation();
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("all");
  const [exporting, setExporting] = useState(false);

  const stats = useMemo(() => {
    const units = products.reduce((a, p) => a + (p.stock || 0), 0);
    const value = products.reduce((a, p) => a + (p.stock || 0) * (p.purchasePrice || 0), 0);
    const out = products.filter((p) => (p.stock || 0) <= 0).length;
    const low = products.filter((p) => p.stock > 0 && p.stock <= LOW_STOCK).length;
    return { units, value, out, low };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (q && ![p.name, p.brand, p.processor, p.category?.name].join(" ").toLowerCase().includes(q)) return false;
      if (stockFilter === "out" && p.stock > 0) return false;
      if (stockFilter === "low" && !(p.stock > 0 && p.stock <= LOW_STOCK)) return false;
      return true;
    });
  }, [products, search, stockFilter]);

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete "${p.name}"? This also removes its images and cannot be undone.`)) return;
    try {
      await deleteProduct(p._id).unwrap();
      toast.success("Product deleted");
    } catch (err) {
      toast.error(getErrorMessage(err, "Delete failed"));
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await downloadFile("/api/products/export", "products.xlsx");
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Products</p>
          <h1 className="section-title mt-1">Inventory</h1>
          <p className="mt-1 text-sm text-ink-muted">Manage stock, prices and listings.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={handleExport} disabled={exporting} className="btn-secondary">
            <FiDownload /> {exporting ? "Preparing…" : "Download Excel"}
          </button>
          <Link to="/admin/import" className="btn-secondary">
            <FiUploadCloud /> Import Excel
          </Link>
          <Link to="/admin/productlist" className="btn-primary">
            <FiPlus /> Add product
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard icon={FiBox} label="Products" value={products.length} />
        <StatCard icon={FiLayers} label="Units in stock" value={stats.units} tone="green" />
        <StatCard icon={FiAlertTriangle} label="Low / out of stock" value={`${stats.low} / ${stats.out}`} tone="amber" />
        <StatCard icon={FiDollarSign} label="Stock value (cost)" value={formatINR(stats.value)} tone="red" />
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="relative min-w-[220px] flex-1">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, brand, processor, category…"
              aria-label="Search products"
              className="input pl-10"
            />
          </div>
          <div className="flex rounded-xl bg-slate-100 p-1 text-sm">
            {STOCK_FILTERS.map(([k, l]) => (
              <button
                key={k}
                aria-pressed={stockFilter === k}
                onClick={() => setStockFilter(k)}
                className={`rounded-lg px-3 py-1.5 font-medium transition ${
                  stockFilter === k ? "bg-white text-ink shadow-sm" : "text-ink-muted hover:text-ink"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <Loader label="Loading inventory…" />
        ) : error ? (
          <p className="p-8 text-center text-brand-700">Could not load products.</p>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-semibold text-ink">{products.length ? "No products match" : "No products yet"}</p>
            <p className="mt-1 text-sm text-ink-muted">
              {products.length ? "Try a different search or filter." : "Add one manually or import from Excel."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="table-base [&_td]:px-3 [&_th]:px-3">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col" className="text-right">MRP</th>
                  <th scope="col" className="text-right">Online price</th>
                  <th scope="col" className="text-right">Our price</th>
                  <th scope="col">Stock</th>
                  <th scope="col">Restock</th>
                  <th scope="col" className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <div className="flex min-w-[240px] items-center gap-3">
                        {p.images?.[0] ? (
                          // Decorative: the product name is the link right next to it
                          <ProductImage
                            src={p.images[0]}
                            alt=""
                            widths={THUMB_WIDTHS}
                            sizes="48px"
                            width={48}
                            height={48}
                            className="h-12 w-12 shrink-0 rounded-lg bg-white object-contain ring-1 ring-slate-200"
                          />
                        ) : (
                          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400" title="No image">
                            <FiImage />
                          </span>
                        )}
                        <div className="min-w-0">
                          <Link to={`/product/${p._id}`} className="line-clamp-2 font-semibold text-ink hover:text-brand-600">
                            {p.name}
                          </Link>
                          <p className="text-xs text-ink-muted">
                            {p.category?.name && `${p.category.name} · `}
                            {formatRam(p.RAM)} / {formatStorage(p.storage)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap text-right">{p.originalPrice ? formatINR(p.originalPrice) : "—"}</td>
                    <td className="whitespace-nowrap text-right">{p.onlinePrice ? formatINR(p.onlinePrice) : "—"}</td>
                    <td className="whitespace-nowrap text-right">
                      <span className="font-semibold text-ink">{formatINR(p.price)}</span>
                      {p.purchasePrice > 0 && (
                        <span className="block text-xs text-ink-muted">Cost {formatINR(p.purchasePrice)}</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap">
                      <StockBadge stock={p.stock || 0} />
                    </td>
                    <td>
                      <RestockCell product={p} />
                    </td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <Link
                          to={`/admin/product/update/${p._id}`}
                          className="btn-ghost px-2.5 py-2"
                          title="Edit"
                          aria-label={`Edit ${p.name}`}
                        >
                          <FiEdit2 aria-hidden="true" />
                        </Link>
                        <button
                          onClick={() => handleDelete(p)}
                          className="btn-ghost px-2.5 py-2 hover:text-brand-600"
                          title="Delete"
                          aria-label={`Delete ${p.name}`}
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

export default AllProducts;
