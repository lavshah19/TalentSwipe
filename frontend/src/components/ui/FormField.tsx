import { useId, type ComponentProps, type ReactNode } from "react";

interface FieldA11y {
  id: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
}

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
}

// Shared look for inputs, selects and textareas: red when invalid, violet focus ring.
const controlClass = (error?: string) =>
  `w-full rounded-lg border bg-white px-3 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-4 ${
    error
      ? "border-rose-400 focus:border-rose-500 focus:ring-rose-100"
      : "border-slate-300 focus:border-violet-500 focus:ring-violet-100"
  }`;

// Label + control + error/hint, wired for screen readers.
function Field({ label, error, hint, children }: FieldProps & { children: (a11y: FieldA11y) => ReactNode }) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": message ? messageId : undefined,
      })}
      {message && (
        <p id={messageId} className={`text-sm ${error ? "text-rose-600" : "text-slate-500"}`}>
          {message}
        </p>
      )}
    </div>
  );
}

// Spread react-hook-form's register() into these: React 19 passes `ref` through as a normal prop.
export function FormField({ label, error, hint, className, ...props }: FieldProps & ComponentProps<"input">) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(a11y) => <input {...a11y} className={`h-11 ${controlClass(error)} ${className ?? ""}`} {...props} />}
    </Field>
  );
}

export function SelectField({ label, error, hint, className, ...props }: FieldProps & ComponentProps<"select">) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(a11y) => <select {...a11y} className={`h-11 ${controlClass(error)} ${className ?? ""}`} {...props} />}
    </Field>
  );
}

export function TextAreaField({ label, error, hint, className, ...props }: FieldProps & ComponentProps<"textarea">) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(a11y) => <textarea rows={4} {...a11y} className={`py-2 ${controlClass(error)} ${className ?? ""}`} {...props} />}
    </Field>
  );
}
