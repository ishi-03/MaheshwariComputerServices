import { useState, useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  useUpdateProductMutation,
  useDeleteProductMutation,
  useGetProductByIdQuery,
  useUploadProductImageMutation,
  useGetProductEnumsQuery,
} from "../../redux/api/productApiSlice";
import { useFetchCategoriesQuery } from "../../redux/api/categoryApiSlice";
import { toast } from "react-toastify";
import ProductImage from "../../components/ProductImage";
import { getErrorMessage } from "../../Utils/errors";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import { DESCRIPTION_HINT, SPEC_FIELDS, SPEC_KEYS } from "./productFields";
import SpecInput, { SpecSuggestions } from "./SpecInput";
import {
  FiAlertTriangle,
  FiUploadCloud,
  FiArrowLeft,
  FiFileText,
  FiTag,
  FiCpu,
  FiSliders,
  FiImage,
  FiSave,
  FiTrash2,
  FiExternalLink,
  FiHash,
  FiX,
} from "react-icons/fi";

// Display labels for the non-spec form keys (spec labels are in productFields.js)
const LABELS = {
  name: "Product name",
  description: "Short description",
  detailedDescription: "Detailed description",
  originalPrice: "MRP (₹)",
  onlinePrice: "Online price (₹)",
  price: "Our price (₹)",
  purchasePrice: "Purchase cost (₹)",
  category: "Category",
  stock: "Stock quantity",
  weight: "Weight (kg)",
  warranty: "Warranty",
  dimensions: "Dimensions (cm)",
  C_Type: "USB Type-C ports",
  HDMI: "HDMI ports",
  USB: "USB ports",
};

// Fields validated as required on submit
const REQUIRED_FIELDS = ["name", "price", "brand", "category", "processor", "RAM", "storage"];
const REQUIRED = new Set(REQUIRED_FIELDS);
const fieldLabel = (key) => SPEC_FIELDS[key]?.label || LABELS[key] || key;

const NUMERIC = new Set(["price", "purchasePrice", "originalPrice", "onlinePrice", "stock", "weight", "dimensions", "C_Type", "HDMI", "USB"]);
const TEXTAREAS = new Set(["description", "detailedDescription"]);

const GROUPS = [
  { title: "Basic information", subtitle: "Name, category and descriptions", icon: FiFileText, cols: "md:grid-cols-2", keys: ["name", "category", "description", "detailedDescription"] },
  { title: "Pricing & inventory", subtitle: "Customers pay Our price. MRP and Online price (Amazon, Flipkart…) are shown crossed out.", icon: FiTag, cols: "sm:grid-cols-2 lg:grid-cols-3", keys: ["originalPrice", "onlinePrice", "price", "purchasePrice", "stock"] },
  { title: "Specifications", subtitle: "Shown on the product page and used by the shop filters", icon: FiCpu, cols: "sm:grid-cols-2 lg:grid-cols-3", keys: SPEC_KEYS },
  { title: "Additional details & ports", subtitle: "Warranty, physical attributes and port counts", icon: FiSliders, cols: "sm:grid-cols-3", keys: ["warranty", "weight", "dimensions", "USB", "HDMI", "C_Type"] },
];

// Helper for consistent field display
const Field = ({ label, htmlFor, children, required, className = "" }) => (
  <div className={className}>
    <label htmlFor={htmlFor} className="label">
      {label} {required && <span className="text-brand-600">*</span>}
    </label>
    {children}
  </div>
);

const Section = ({ icon: Icon, title, subtitle, children }) => (
  <section className="card p-5 sm:p-6">
    <div className="mb-5 flex items-center gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
        <Icon size={18} aria-hidden="true" />
      </span>
      <div>
        <h2 className="font-semibold text-ink">{title}</h2>
        {subtitle && <p className="text-xs text-ink-muted">{subtitle}</p>}
      </div>
    </div>
    {children}
  </section>
);

const AdminProductUpdate = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  useDocumentTitle("Edit product");

  const { data: product } = useGetProductByIdQuery(id, { skip: !id });
  const { data: enums = {} } = useGetProductEnumsQuery();
  const { data: categories = [] } = useFetchCategoriesQuery();

  const [uploadImage] = useUploadProductImageMutation();
  const [updateProduct, { isLoading: isUpdating }] = useUpdateProductMutation();
  const [deleteProduct, { isLoading: isDeleting }] = useDeleteProductMutation();

  const [form, setForm] = useState({
    name: "",
    description: "",
    detailedDescription: "",
    price: "",
    purchasePrice: "",
    originalPrice: "",
    onlinePrice: "",
    category: "",
    brand: "",
    stock: 0,
    images: [],
    ...Object.fromEntries(SPEC_KEYS.map((key) => [key, ""])),
    weight: "",
    warranty: "",
    dimensions: "",
    C_Type: 0,
    HDMI: 0,
    USB: 0,
  });

  const [imageLoading, setImageLoading] = useState(false);

  useEffect(() => {
    if (product) {
      setForm({
        name: product.name || "",
        description: product.description || "",
        detailedDescription: product.detailedDescription || "",
        price: product.price || "",
        purchasePrice: product.purchasePrice || "",
        originalPrice: product.originalPrice || "",
        onlinePrice: product.onlinePrice || "",
        // category may come populated ({ _id, name }) or as a plain id
        category: product.category?._id || product.category || "",
        brand: product.brand || "",
        stock: product.stock || 0,
        images: product.images || [],
        ...Object.fromEntries(SPEC_KEYS.map((key) => [key, product[key] || ""])),
        weight: product.weight || "",
        warranty: product.warranty || "",
        dimensions: product.dimensions || "",
        C_Type: product.C_Type || 0,
        HDMI: product.HDMI || 0,
        USB: product.USB || 0,
      });
    }
  }, [product]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const uploadFileHandler = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;

    const formData = new FormData();
    files.forEach((file) => formData.append("images", file));

    setImageLoading(true);
    try {
      const res = await uploadImage(formData).unwrap();
      setForm((prev) => ({
        ...prev,
        // the upload API returns [{ url, public_id }]; the gallery stores URLs
        images: [...prev.images, ...res.images.map((img) => img.url)],
      }));
      toast.success("Images uploaded");
    } catch (err) {
      toast.error(getErrorMessage(err, "Image upload failed"));
    } finally {
      setImageLoading(false);
    }
  };

  // The server keeps exactly the photos sent with "Save changes", in this order, and deletes the rest
  const removePhoto = (url) => setForm((prev) => ({ ...prev, images: prev.images.filter((img) => img !== url) }));
  const makeCover = (url) =>
    setForm((prev) => ({ ...prev, images: [url, ...prev.images.filter((img) => img !== url)] }));

  const handleSubmit = async (e) => {
    e.preventDefault();

    for (const field of REQUIRED_FIELDS) {
      if (!form[field]) {
        toast.error(`Please fill the "${fieldLabel(field)}" field`);
        return;
      }
    }

    try {
      const formData = new FormData();
      for (const key in form) {
        if (key === "images") {
          form[key].forEach((img) => formData.append("images", img));
        } else {
          formData.append(key, form[key]);
        }
      }

      const updated = await updateProduct({ productId: id, formData }).unwrap();
      if (updated?._id) {
        toast.success("Product updated successfully");
        navigate("/admin/allproductslist", { replace: true });
      }
    } catch (err) {
      toast.error(getErrorMessage(err, "Product update failed"));
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Are you sure? This cannot be undone.")) return;

    try {
      await deleteProduct(id).unwrap();
      toast.success("Product deleted");
      navigate("/admin/allproductslist");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to delete"));
    }
  };

  const renderInput = (key) => {
    const value = form[key];
    if (key === "category") {
      return (
        <select id="field-category" name="category" value={form.category} onChange={handleChange} className="input">
          <option value="">Select category</option>
          {categories?.map((cat) => (
            <option key={cat._id} value={cat._id}>
              {cat.name}
            </option>
          ))}
        </select>
      );
    }
    if (SPEC_FIELDS[key]) {
      return <SpecInput id={`field-${key}`} field={key} value={value} onChange={handleChange} enums={enums} />;
    }
    if (TEXTAREAS.has(key)) {
      return (
        <textarea
          id={`field-${key}`}
          name={key}
          value={value}
          onChange={handleChange}
          rows={key === "description" ? 3 : 5}
          placeholder={key === "description" ? DESCRIPTION_HINT : undefined}
          className="input resize-y"
        />
      );
    }
    return (
      <input
        type={NUMERIC.has(key) || typeof value === "number" ? "number" : "text"}
        id={`field-${key}`}
        name={key}
        value={value}
        onChange={handleChange}
        className="input"
      />
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <Link
            to="/admin/allproductslist"
            className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink"
          >
            <FiArrowLeft /> Back to inventory
          </Link>
          <p className="eyebrow">Products</p>
          <h1 className="section-title mt-1 truncate">{product?.name ? product.name : "Edit product"}</h1>
          <p className="mt-1 text-sm text-ink-muted">Update details, pricing, stock and images.</p>
        </div>
        {id && (
          <Link to={`/product/${id}`} className="btn-secondary">
            <FiExternalLink /> View in store
          </Link>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          {/* Main column */}
          <div className="min-w-0 space-y-6">
            {GROUPS.map((group) => (
              <Section key={group.title} icon={group.icon} title={group.title} subtitle={group.subtitle}>
                <div className={`grid grid-cols-1 gap-4 ${group.cols}`}>
                  {group.keys.map((key) => (
                    <Field
                      key={key}
                      htmlFor={`field-${key}`}
                      label={fieldLabel(key)}
                      required={REQUIRED.has(key)}
                      className={TEXTAREAS.has(key) ? "md:col-span-2" : ""}
                    >
                      {renderInput(key)}
                    </Field>
                  ))}
                </div>
              </Section>
            ))}
          </div>

          <SpecSuggestions enums={enums} />

          {/* Side column */}
          <div className="space-y-6">
            <div className="space-y-6 xl:sticky xl:top-28">
              <Section icon={FiImage} title="Images" subtitle="The cover is shown on the product card">
                {form.images?.length > 0 || imageLoading ? (
                  <div className="mb-4 grid grid-cols-3 gap-2">
                    {form.images?.map((img, idx) => (
                      <div key={img} className="relative">
                        <ProductImage
                          src={img}
                          alt={`${form.name || "Product"} image ${idx + 1}`}
                          widths={[160, 320]}
                          sizes="120px"
                          width={160}
                          height={160}
                          className="aspect-square w-full rounded-xl bg-white object-contain ring-1 ring-slate-200"
                        />
                        {idx === 0 ? (
                          <span className="absolute left-1.5 top-1.5 rounded-md bg-ink/80 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            Cover
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => makeCover(img)}
                            aria-label={`Make photo ${idx + 1} the cover`}
                            className="absolute inset-x-1.5 bottom-1.5 rounded-md bg-white/90 py-1 text-[10px] font-semibold text-ink shadow-sm ring-1 ring-slate-200 transition hover:text-brand-600"
                          >
                            Make cover
                          </button>
                        )}
                        {form.images.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removePhoto(img)}
                            title="Remove photo"
                            aria-label={`Remove photo ${idx + 1}`}
                            className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-white text-ink-muted shadow-sm ring-1 ring-slate-200 transition hover:text-brand-600"
                          >
                            <FiX aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    ))}
                    {imageLoading && (
                      <div className="grid aspect-square w-full animate-pulse place-items-center rounded-xl bg-slate-100 text-xs text-ink-muted">
                        Uploading…
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="mb-4 rounded-xl bg-slate-50 p-4 text-center text-sm text-ink-muted">No images yet.</p>
                )}
                <label className="group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-center transition hover:border-brand-300 hover:bg-brand-50/40 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 has-[:focus-visible]:ring-offset-2">
                  <input type="file" multiple accept="image/*" onChange={uploadFileHandler} className="sr-only" />
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200 transition group-hover:scale-105">
                    <FiUploadCloud size={20} />
                  </span>
                  <p className="mt-2 text-sm font-semibold text-ink">{imageLoading ? "Uploading…" : "Upload images"}</p>
                  <p className="text-xs text-ink-muted">PNG or JPG, multiple allowed</p>
                </label>
              </Section>

              <div className="card hidden space-y-3 p-5 xl:block">
                <button type="submit" className="btn-primary w-full py-3" disabled={isUpdating}>
                  <FiSave /> {isUpdating ? "Updating…" : "Save changes"}
                </button>
                <button type="button" onClick={handleDelete} className="btn-danger w-full" disabled={isDeleting}>
                  <FiTrash2 /> {isDeleting ? "Deleting…" : "Delete product"}
                </button>
                <p className="flex items-start gap-2 text-xs text-ink-muted">
                  <FiAlertTriangle className="mt-0.5 shrink-0 text-amber-500" />
                  Deleting a product is permanent and cannot be undone.
                </p>
              </div>

              {product?.serviceTags?.length > 0 && (
                <Section
                  icon={FiHash}
                  title={`Serial numbers (${product.serviceTags.length})`}
                  subtitle="Service tags from the supplier's sheet. Only admins see them; nothing to fill in here."
                >
                  <ul className="scroll-thin flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
                    {product.serviceTags.map((tag) => (
                      <li key={tag} className="badge-slate font-mono text-xs">
                        {tag}
                      </li>
                    ))}
                  </ul>
                </Section>
              )}
            </div>
          </div>
        </div>

        {/* Sticky action bar (small / medium screens) */}
        <div className="sticky bottom-4 z-20 xl:hidden">
          <div className="card flex items-center justify-between gap-3 p-3 shadow-lift">
            <button type="button" onClick={handleDelete} className="btn-danger" disabled={isDeleting}>
              <FiTrash2 /> <span className="hidden sm:inline">{isDeleting ? "Deleting…" : "Delete"}</span>
            </button>
            <button type="submit" className="btn-primary flex-1 sm:flex-none" disabled={isUpdating}>
              <FiSave /> {isUpdating ? "Updating…" : "Save changes"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default AdminProductUpdate;
