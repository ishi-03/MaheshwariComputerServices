import { FiCheck } from "react-icons/fi";

const ProgressSteps = ({ step1, step2, step3 }) => {
  const steps = [
    { label: "Login", done: !!step1 },
    { label: "Shipping", done: !!(step1 && step2) },
    { label: "Summary", done: !!(step1 && step2 && step3) },
  ];

  return (
    <ol aria-label="Checkout progress" className="mx-auto flex w-full max-w-xl items-center">
      {steps.map((s, i) => (
        <li
          key={s.label}
          aria-current={s.done && !steps[i + 1]?.done ? "step" : undefined}
          className={`flex items-center ${i < steps.length - 1 ? "flex-1" : ""}`}
        >
          <div className="flex flex-col items-center gap-1.5">
            <span
              className={`grid h-9 w-9 place-items-center rounded-full text-sm font-semibold transition ${
                s.done
                  ? "bg-brand-600 text-white shadow-glow"
                  : "bg-white text-ink-muted ring-1 ring-slate-200"
              }`}
            >
              {s.done ? <FiCheck /> : i + 1}
            </span>
            <span className={`text-xs font-medium ${s.done ? "text-ink" : "text-ink-muted"}`}>{s.label}</span>
          </div>
          {i < steps.length - 1 && (
            <div
              className={`mx-2 mb-5 h-0.5 flex-1 rounded-full ${
                steps[i + 1].done ? "bg-brand-600" : "bg-slate-200"
              }`}
            />
          )}
        </li>
      ))}
    </ol>
  );
};

export default ProgressSteps;
