import { useId } from "react";
import { FiSave, FiTrash2 } from "react-icons/fi";

const CategoryForm = ({
  value,
  setValue,
  handleSubmit,
  buttonText = "Submit",
  handleDelete,
}) => {
  // Unique per instance, so the label stays linked even if the form is rendered more than once
  const inputId = useId();

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor={inputId} className="label">
          Category name
        </label>
        <input
          id={inputId}
          type="text"
          className="input"
          placeholder="e.g. Business laptops"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </div>

      <div className="flex items-center justify-between gap-3">
        <button type="submit" className="btn-primary">
          <FiSave /> {buttonText}
        </button>

        {handleDelete && (
          <button type="button" onClick={handleDelete} className="btn-danger">
            <FiTrash2 /> Delete
          </button>
        )}
      </div>
    </form>
  );
};

export default CategoryForm;
