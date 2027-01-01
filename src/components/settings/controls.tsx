import type { ReactNode } from "react";

interface FieldRowProps {
  label: string;
  description?: string;
  children: ReactNode;
}

export function FieldRow({ label, description, children }: FieldRowProps) {
  return (
    <div className="ms-field-row">
      <div className="ms-field-info">
        <span className="ms-field-label">{label}</span>
        {description ? <span className="ms-field-desc">{description}</span> : null}
      </div>
      <div className="ms-field-control">{children}</div>
    </div>
  );
}

interface RangeFieldProps {
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  disabled?: boolean;
  label: string;
  onChange: (value: number) => void;
}

export function RangeField({ value, min, max, step, display, disabled, label, onChange }: RangeFieldProps) {
  return (
    <>
      <input
        type="range"
        className="ms-range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <span className="ms-value">{display}</span>
    </>
  );
}

interface FontSelectProps {
  value: string;
  bundled: readonly string[];
  systemFonts: string[];
  label: string;
  onChange: (value: string) => void;
}

export function FontSelect({ value, bundled, systemFonts, label, onChange }: FontSelectProps) {
  const bundledSet = new Set(bundled);
  const system = systemFonts.filter((font) => !bundledSet.has(font)).slice(0, 200);
  const valueInSystem = system.includes(value);
  return (
    <select className="ms-select" aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      <optgroup label="Bundled">
        {bundled.map((font) => (
          <option key={font} value={font}>
            {font.replace(/ Variable$/, "")}
          </option>
        ))}
      </optgroup>
      {value && !bundledSet.has(value) && !valueInSystem ? (
        <optgroup label="Current">
          <option value={value}>{value}</option>
        </optgroup>
      ) : null}
      {system.length > 0 ? (
        <optgroup label="Installed on this system">
          {system.map((font) => (
            <option key={font} value={font}>
              {font}
            </option>
          ))}
        </optgroup>
      ) : null}
    </select>
  );
}
