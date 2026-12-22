import { FALLBACK_CHOICES, SPEC_FIELDS } from "./productFields";

/** One specification input: a select for fixed choices, otherwise text with suggestions. */
const SpecInput = ({ id, field, value, onChange, enums = {} }) => {
  const def = SPEC_FIELDS[field];
  if (def.choices) {
    const options = enums[def.choices] || FALLBACK_CHOICES[def.choices] || [];
    return (
      <select id={id} name={field} className="input" value={value} onChange={onChange}>
        <option value="">Not specified</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    );
  }
  return (
    <input
      id={id}
      name={field}
      type="text"
      className="input"
      value={value}
      onChange={onChange}
      placeholder={def.placeholder}
      list={def.list ? `suggest-${def.list}` : undefined}
      autoComplete="off"
    />
  );
};

const LISTS = [...new Set(Object.values(SPEC_FIELDS).map((f) => f.list).filter(Boolean))];

/** The <datalist> suggestions used by the text spec inputs. Render once per form. */
export const SpecSuggestions = ({ enums = {} }) =>
  LISTS.map((list) => (
    <datalist key={list} id={`suggest-${list}`}>
      {(enums[list] || []).map((value) => (
        <option key={value} value={value} />
      ))}
    </datalist>
  ));

export default SpecInput;
