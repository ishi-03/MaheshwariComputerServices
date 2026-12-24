import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FiUploadCloud,
  FiImage,
  FiFileText,
  FiTag,
  FiCpu,
  FiSliders,
  FiPlus,
  FiTrash2,
  FiSave,
  FiBox,
} from "react-icons/fi";

import {
  useCreateProductMutation,
  useGetProductEnumsQuery,
} from "../../redux/api/productApiSlice";
import { useFetchCategoriesQuery } from "../../redux/api/categoryApiSlice";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import { getErrorMessage } from "../../Utils/errors";
import { DESCRIPTION_HINT, SPEC_FIELDS, SPEC_KEYS } from "./productFields";
import SpecInput, { SpecSuggestions } from "./SpecInput";

const PORT_TYPES = ["USB", "HDMI", "C_Type", "Ethernet", "Audio Jack", "VGA"];

const Section = ({ icon: Icon, title, subtitle, children, action }) => (
  <section className="card p-5 sm:p-6">
    <div className="mb-5 flex items-start justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <Icon size={18} />
        </span>
        <div>
          <h2 className="font-semibold text-ink">{title}</h2>
          {subtitle && <p className="text-xs text-ink-muted">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
    {children}
  </section>
);

const RupeeInput = ({ id, value, onChange, placeholder = "0" }) => (
  <div className="relative">
    <span
      aria-hidden="true"
      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-ink-muted"
    >
      ₹
    </span>
    <input
      id={id}
      type="number"
      min="0"
      className="input pl-8"
      value={value}
      onChange={onChange}
      placeholder={placeholder}
    />
  </div>
);

const ProductList = () => {
  useDocumentTitle("Add product");

  const navigate = useNavigate();
  const [createProduct, { isLoading: isCreating }] = useCreateProductMutation();

  const { data: categories = [] } = useFetchCategoriesQuery();
  const { data: enums = {} } = useGetProductEnumsQuery();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [originalPrice, setOriginalPrice] = useState("");
  const [onlinePrice, setOnlinePrice] = useState("");
  const [category, setCategory] = useState("");
  const [stock, setStock] = useState(0);

  // Processor, brand, RAM, storage, display… (see productFields.js)
  const [specs, setSpecs] = useState(() => Object.fromEntries(SPEC_KEYS.map((key) => [key, ""])));
  const handleSpecChange = (e) => setSpecs((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  const [warranty, setWarranty] = useState("");
  const [weight, setWeight] = useState("");
  const [dimensions, setDimensions] = useState("");
  const [ports, setPorts] = useState([]);
  const updatePort = (index, changes) =>
    setPorts((prev) => prev.map((port, i) => (i === index ? { ...port, ...changes } : port)));
  const [detailedDescription, setDetailedDescription] = useState("");

  const [images, setImages] = useState([]);
  const [previewUrls, setPreviewUrls] = useState([]);

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    setImages(files);
    setPreviewUrls(files.map((f) => URL.createObjectURL(f)));
  };

  // Free the previous previews' blob memory when the selection changes or the page unmounts
  useEffect(() => () => previewUrls.forEach((url) => URL.revokeObjectURL(url)), [previewUrls]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (images.length === 0) {
      toast.error("Please select at least one image");
      return;
    }

    try {
      const fd = new FormData();
      images.forEach((img) => fd.append("images", img));

      fd.append("name", name);
      fd.append("description", description);
      fd.append("detailedDescription", detailedDescription);
      fd.append("warranty", warranty);

      fd.append("category", category);

      fd.append("price", Number(price));
      fd.append("purchasePrice", Number(purchasePrice));
      fd.append("originalPrice", Number(originalPrice));
      fd.append("onlinePrice", Number(onlinePrice));
      fd.append("stock", Number(stock));
      fd.append("weight", Number(weight));
      fd.append("dimensions", Number(dimensions));

      Object.entries(specs).forEach(([field, value]) => {
        if (value.trim()) fd.append(field, value.trim());
      });

      // Total quantity per port type, derived from the rows at submit time
      // (rows without a type are ignored; two rows of the same type add up)
      const portCount = {};
      for (const { type, quantity } of ports) {
        if (type) portCount[type] = (portCount[type] || 0) + (Number(quantity) || 0);
      }
      fd.append("portCount", JSON.stringify(portCount));

      const data = await createProduct(fd).unwrap();
      toast.success(`${data.name} created`);
      navigate("/admin/allproductslist");
    } catch (err) {
      toast.error(getErrorMessage(err, "Product creation failed"));
    }
  };

  const renderSpecInputs = () =>
    SPEC_KEYS.map((field) => (
      <div key={field} className={SPEC_FIELDS[field].wide ? "sm:col-span-2 lg:col-span-1" : ""}>
        <label htmlFor={`product-${field}`} className="label">
          {SPEC_FIELDS[field].label}
          {SPEC_FIELDS[field].required && <span className="text-brand-600"> *</span>}
        </label>
        <SpecInput id={`product-${field}`} field={field} value={specs[field]} onChange={handleSpecChange} enums={enums} />
      </div>
    ));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Products</p>
          <h1 className="section-title mt-1">Add product</h1>
          <p className="mt-1 text-sm text-ink-muted">Create a single listing. Adding many? Import them from Excel.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/import" className="btn-secondary">
            <FiUploadCloud /> Import from Excel
          </Link>
          <Link to="/admin/allproductslist" className="btn-ghost">
            <FiBox /> Inventory
          </Link>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          {/* Main column */}
          <div className="min-w-0 space-y-6">
            {/* Basic information */}
            <Section icon={FiFileText} title="Basic information" subtitle="Name, category and descriptions">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor="product-name" className="label">
                    Product name<span className="text-brand-600"> *</span>
                  </label>
                  <input
                    id="product-name"
                    type="text"
                    className="input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Dell Latitude 7490 i5 8th Gen"
                  />
                </div>
                <div>
                  <label htmlFor="product-category" className="label">
                    Category<span className="text-brand-600"> *</span>
                  </label>
                  <select
                    id="product-category"
                    className="input"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="">Select category</option>
                    {categories.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="product-description" className="label">
                    Short description
                  </label>
                  <textarea
                    id="product-description"
                    className="input resize-y"
                    rows="3"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={DESCRIPTION_HINT}
                  />
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="product-detailed-description" className="label">
                    Detailed description
                  </label>
                  <textarea
                    id="product-detailed-description"
                    className="input resize-y"
                    rows="5"
                    value={detailedDescription}
                    onChange={(e) => setDetailedDescription(e.target.value)}
                    placeholder="Condition, what's in the box, notable features…"
                  />
                </div>
              </div>
            </Section>

            {/* Pricing & inventory */}
            <Section
              icon={FiTag}
              title="Pricing & inventory"
              subtitle="Customers pay Our price. MRP and Online price (Amazon, Flipkart…) are shown crossed out."
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label htmlFor="product-original-price" className="label">
                    MRP
                  </label>
                  <RupeeInput
                    id="product-original-price"
                    value={originalPrice}
                    onChange={(e) => setOriginalPrice(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="product-online-price" className="label">
                    Online price
                  </label>
                  <RupeeInput
                    id="product-online-price"
                    value={onlinePrice}
                    onChange={(e) => setOnlinePrice(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="product-price" className="label">
                    Our price<span className="text-brand-600"> *</span>
                  </label>
                  <RupeeInput id="product-price" value={price} onChange={(e) => setPrice(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="product-purchase-price" className="label">
                    Purchase cost
                  </label>
                  <RupeeInput
                    id="product-purchase-price"
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="product-stock" className="label">
                    Stock quantity
                  </label>
                  <input
                    id="product-stock"
                    type="number"
                    min="0"
                    className="input"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    placeholder="0"
                  />
                </div>
              </div>
            </Section>

            {/* Specifications */}
            <Section
              icon={FiCpu}
              title="Specifications"
              subtitle="Shown on the product page and used by the shop filters. Pick a suggestion or type your own."
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{renderSpecInputs()}</div>
              <SpecSuggestions enums={enums} />
            </Section>

            {/* Additional details */}
            <Section icon={FiSliders} title="Additional details" subtitle="Warranty and physical attributes">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="product-warranty" className="label">
                    Warranty
                  </label>
                  <input
                    id="product-warranty"
                    type="text"
                    className="input"
                    value={warranty}
                    onChange={(e) => setWarranty(e.target.value)}
                    placeholder="e.g. 6 months"
                  />
                </div>
                <div>
                  <label htmlFor="product-weight" className="label">
                    Weight (kg)
                  </label>
                  <input
                    id="product-weight"
                    type="number"
                    step="0.1"
                    className="input"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    placeholder="0.0"
                  />
                </div>
                <div>
                  <label htmlFor="product-dimensions" className="label">
                    Dimensions (cm)
                  </label>
                  <input
                    id="product-dimensions"
                    type="number"
                    step="0.1"
                    className="input"
                    value={dimensions}
                    onChange={(e) => setDimensions(e.target.value)}
                    placeholder="0.0"
                  />
                </div>
              </div>
            </Section>

            {/* Ports */}
            <Section
              icon={FiSliders}
              title="Ports"
              subtitle="Add each port type and how many the laptop has"
              action={
                <button
                  type="button"
                  className="btn-secondary px-3 py-2"
                  onClick={() => setPorts((prev) => [...prev, { type: "", quantity: 0 }])}
                >
                  <FiPlus /> Add port
                </button>
              }
            >
              {ports.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-ink-muted">
                  No ports added yet. Click <span className="font-semibold text-ink">Add port</span> to start.
                </div>
              ) : (
                <div className="space-y-3">
                  {ports.map((port, index) => (
                    <div
                      key={index}
                      className="grid grid-cols-[1fr_110px_auto] items-end gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3"
                    >
                      <div>
                        <label htmlFor={`port-type-${index}`} className="label text-xs">
                          Port type
                        </label>
                        <select
                          id={`port-type-${index}`}
                          className="input"
                          value={port.type}
                          onChange={(e) => updatePort(index, { type: e.target.value })}
                        >
                          <option value="">Select port</option>
                          {PORT_TYPES.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt === "C_Type" ? "USB Type-C" : opt}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor={`port-quantity-${index}`} className="label text-xs">
                          Quantity
                        </label>
                        <input
                          id={`port-quantity-${index}`}
                          type="number"
                          min="0"
                          className="input"
                          value={port.quantity}
                          onChange={(e) => updatePort(index, { quantity: Number(e.target.value) })}
                        />
                      </div>
                      <button
                        type="button"
                        title="Remove port"
                        aria-label={`Remove port ${index + 1}`}
                        className="btn-danger px-3 py-2.5"
                        onClick={() => setPorts((prev) => prev.filter((_, i) => i !== index))}
                      >
                        <FiTrash2 aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Section>
          </div>

          {/* Side column: images */}
          <div className="space-y-6">
            <div className="xl:sticky xl:top-28">
              <Section icon={FiImage} title="Images" subtitle="First image is used as the cover">
                <input
                  type="file"
                  name="images"
                  accept="image/*"
                  multiple
                  onChange={handleFileChange}
                  className="peer sr-only"
                  id="image-upload"
                />
                <label
                  htmlFor="image-upload"
                  className="group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center transition hover:border-brand-300 hover:bg-brand-50/40 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 peer-focus-visible:ring-offset-2"
                >
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200 transition group-hover:scale-105">
                    <FiUploadCloud size={22} />
                  </span>
                  <p className="mt-3 text-sm font-semibold text-ink">
                    {images.length > 0
                      ? `${images.length} image${images.length > 1 ? "s" : ""} selected`
                      : "Click to upload images"}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {images.length > 0 ? "Click to choose again" : "PNG or JPG, select multiple at once"}
                  </p>
                </label>

                {previewUrls.length > 0 && (
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    {previewUrls.map((src, idx) => (
                      <div key={src} className="relative">
                        {/* Local blob: preview of a file that is not uploaded yet, so no Cloudinary srcSet */}
                        <img
                          src={src}
                          alt={`Selected image ${idx + 1}`}
                          width={96}
                          height={96}
                          decoding="async"
                          className="aspect-square w-full rounded-xl object-cover ring-1 ring-slate-200"
                        />
                        {idx === 0 && (
                          <span className="absolute left-1.5 top-1.5 rounded-md bg-ink/80 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            Cover
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Section>

              <div className="card mt-6 hidden p-5 xl:block">
                <button type="submit" disabled={isCreating} className="btn-primary w-full py-3">
                  <FiSave /> {isCreating ? "Creating…" : "Create product"}
                </button>
                <p className="mt-2 text-center text-xs text-ink-muted">Images upload when you create the product.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky submit bar (small / medium screens) */}
        <div className="sticky bottom-4 z-20 xl:hidden">
          <div className="card flex items-center justify-between gap-3 p-3 shadow-lift">
            <p className="hidden text-sm text-ink-muted sm:block">
              {images.length > 0 ? `${images.length} image(s) ready` : "Add at least one image"}
            </p>
            <button type="submit" disabled={isCreating} className="btn-primary w-full sm:w-auto">
              <FiSave /> {isCreating ? "Creating…" : "Create product"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default ProductList;
