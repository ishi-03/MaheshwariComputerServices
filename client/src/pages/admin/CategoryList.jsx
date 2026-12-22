import { useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import {
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
  useDeleteCategoryMutation,
  useFetchCategoriesQuery,
} from "../../redux/api/categoryApiSlice.js";
import Modal from "../../components/Modal.jsx";
import Loader from "../../components/Loader.jsx";
import useDocumentTitle from "../../hooks/useDocumentTitle.js";
import {
  FiTag,
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiFolder,
  FiSearch,
  FiGrid,
  FiList,
  FiSave,
} from "react-icons/fi";

const VIEW_MODES = [
  ["grid", FiGrid, "Grid view"],
  ["list", FiList, "List view"],
];

const CategoryList = () => {
  useDocumentTitle("Categories");

  const { data: categories, isLoading, error } = useFetchCategoriesQuery();
  const createInputRef = useRef(null);
  const [name, setName] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [updatingName, setUpdatingName] = useState("");
  const [modalVisible, setModalVisible] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState("grid"); // grid or list

  const [createCategory] = useCreateCategoryMutation();
  const [updateCategory] = useUpdateCategoryMutation();
  const [deleteCategory] = useDeleteCategoryMutation();

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Category name is required");
      return;
    }
    try {
      const result = await createCategory({ name: name.trim() }).unwrap();
      setName("");
      toast.success(`${result.name} category created successfully!`);
    } catch {
      toast.error("Failed to create category. Please try again.");
    }
  };

  const handleUpdateCategory = async (e) => {
    e.preventDefault();
    if (!updatingName.trim()) {
      toast.error("Category name is required");
      return;
    }
    try {
      const result = await updateCategory({
        categoryId: selectedCategory._id,
        updatedCategory: { name: updatingName.trim() },
      }).unwrap();
      toast.success(`${result.name} updated successfully!`);
      setSelectedCategory(null);
      setUpdatingName("");
      setModalVisible(false);
    } catch {
      toast.error("Failed to update category. Please try again.");
    }
  };

  const handleDeleteCategory = async (target = selectedCategory) => {
    if (!target?._id) return;

    if (window.confirm(`Are you sure you want to delete "${target.name}" category?`)) {
      try {
        const categoryName = target.name;
        await deleteCategory(target._id).unwrap();
        toast.success(`${categoryName} deleted successfully!`);
        setSelectedCategory(null);
        setModalVisible(false);
      } catch {
        toast.error("Failed to delete category. Please try again.");
      }
    }
  };

  const openEditModal = (category) => {
    setModalVisible(true);
    setSelectedCategory(category);
    setUpdatingName(category.name);
  };

  const closeModal = () => {
    setModalVisible(false);
    setSelectedCategory(null);
    setUpdatingName("");
  };

  // Filter categories based on search term (not re-run while typing in the create/edit inputs)
  const filteredCategories = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return categories?.filter((category) => category.name.toLowerCase().includes(q)) || [];
  }, [categories, searchTerm]);

  const quickDelete = (e, category) => {
    e.stopPropagation();
    handleDeleteCategory(category);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Catalogue</p>
          <h1 className="section-title mt-1">Categories</h1>
          <p className="mt-1 text-sm text-ink-muted">Organise products into groups shoppers can browse.</p>
        </div>
        <div className="card flex items-center gap-3 px-4 py-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-600">
            <FiTag />
          </span>
          <div>
            <p className="text-lg font-bold leading-none text-ink">{categories?.length || 0}</p>
            <p className="text-xs text-ink-muted">Categories</p>
          </div>
        </div>
      </div>

      {/* Create */}
      <div className="card p-5">
        <h2 className="flex items-center gap-2 font-semibold text-ink">
          <FiPlus className="text-brand-600" /> Add a new category
        </h2>
        <form onSubmit={handleCreateCategory} className="mt-3 flex flex-col gap-3 sm:flex-row">
          <input
            ref={createInputRef}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter category name..."
            aria-label="New category name"
            className="input flex-1"
          />
          <button type="submit" className="btn-primary sm:w-auto">
            <FiPlus /> Create
          </button>
        </form>
      </div>

      {/* Directory */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="relative min-w-[220px] flex-1">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="text"
              placeholder="Search categories..."
              aria-label="Search categories"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input pl-10"
            />
          </div>
          <div className="flex rounded-xl bg-slate-100 p-1">
            {VIEW_MODES.map(([mode, Icon, title]) => (
              <button
                key={mode}
                type="button"
                title={title}
                aria-label={title}
                aria-pressed={viewMode === mode}
                onClick={() => setViewMode(mode)}
                className={`rounded-lg px-3 py-1.5 transition ${
                  viewMode === mode ? "bg-white text-ink shadow-sm" : "text-ink-muted hover:text-ink"
                }`}
              >
                <Icon aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <Loader label="Loading categories…" />
        ) : error ? (
          <p className="p-8 text-center text-brand-700">Failed to load categories.</p>
        ) : filteredCategories.length === 0 ? (
          <div className="p-12 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
              <FiFolder size={24} />
            </span>
            <p className="mt-4 font-semibold text-ink">{searchTerm ? "No categories found" : "No categories yet"}</p>
            <p className="mt-1 text-sm text-ink-muted">
              {searchTerm ? "Try adjusting your search terms." : "Create your first category to get started."}
            </p>
            {!searchTerm && (
              <button onClick={() => createInputRef.current?.focus()} className="btn-primary mt-5">
                <FiPlus /> Add category
              </button>
            )}
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredCategories.map((category) => (
              <div
                key={category._id}
                onClick={() => openEditModal(category)}
                className="group flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-brand-200 hover:shadow-card"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 transition group-hover:bg-brand-100">
                  <FiTag />
                </span>
                <h3 className="min-w-0 flex-1 truncate font-semibold text-ink" title={category.name}>
                  {category.name}
                </h3>
                <div className="flex gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                  {/* Click bubbles to the card, which opens the edit modal */}
                  <button type="button" className="btn-ghost px-2 py-1.5" title="Edit" aria-label={`Edit ${category.name}`}>
                    <FiEdit2 size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="btn-ghost px-2 py-1.5 hover:text-brand-600"
                    title="Delete"
                    aria-label={`Delete ${category.name}`}
                    onClick={(e) => quickDelete(e, category)}
                  >
                    <FiTrash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filteredCategories.map((category) => (
              <li
                key={category._id}
                onClick={() => openEditModal(category)}
                className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 transition hover:bg-slate-50/70"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                    <FiTag size={15} />
                  </span>
                  <span className="truncate font-medium text-ink">{category.name}</span>
                </div>
                <div className="flex gap-1">
                  <button type="button" className="btn-ghost px-2.5 py-2" title="Edit" aria-label={`Edit ${category.name}`}>
                    <FiEdit2 aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="btn-ghost px-2.5 py-2 hover:text-brand-600"
                    title="Delete"
                    aria-label={`Delete ${category.name}`}
                    onClick={(e) => quickDelete(e, category)}
                  >
                    <FiTrash2 aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Edit modal */}
      <Modal isOpen={modalVisible} onClose={closeModal}>
        <div className="p-6">
          <div className="mb-5 flex items-center gap-3 pr-8">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
              <FiEdit2 />
            </span>
            <div>
              <h2 className="text-lg font-bold text-ink">Edit category</h2>
              <p className="text-xs text-ink-muted">Rename or remove this category.</p>
            </div>
          </div>

          <form onSubmit={handleUpdateCategory} className="space-y-4">
            <div>
              <label htmlFor="edit-category-name" className="label">
                Category name
              </label>
              <input
                id="edit-category-name"
                type="text"
                value={updatingName}
                onChange={(e) => setUpdatingName(e.target.value)}
                className="input"
                placeholder="Enter category name..."
              />
            </div>

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-between">
              <button type="button" onClick={() => handleDeleteCategory()} className="btn-danger">
                <FiTrash2 /> Delete
              </button>
              <div className="flex gap-2">
                <button type="button" onClick={closeModal} className="btn-secondary flex-1">
                  Cancel
                </button>
                <button type="submit" className="btn-primary flex-1">
                  <FiSave /> Save
                </button>
              </div>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
};

export default CategoryList;
