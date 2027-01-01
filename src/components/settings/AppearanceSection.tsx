import { Check } from "lucide-react";
import { setTheme, updateSettings } from "../../app/actions";
import { useAppStore } from "../../app/store";
import { THEMES, type BuiltinThemeId } from "../../themes";
import { FieldRow, RangeField } from "./controls";

const SWATCHES: Record<BuiltinThemeId, { bg: string; fg: string; accent: string; line: string }> = {
  "github-light": { bg: "#ffffff", fg: "#1f2328", accent: "#0969da", line: "#d0d7de" },
  "github-dark": { bg: "#0d1117", fg: "#e6edf3", accent: "#4493f8", line: "#30363d" },
  night: { bg: "#0f1420", fg: "#dfe5f2", accent: "#7aa2f7", line: "#2a3247" },
  newsprint: { bg: "#f7f2e4", fg: "#2b2a27", accent: "#9a5b13", line: "#d6cbb2" },
  academic: { bg: "#fbf7ee", fg: "#2c2520", accent: "#8c2f39", line: "#ddd0bb" },
};

export function AppearanceSection() {
  const settings = useAppStore((state) => state.settings);
  const customThemes = useAppStore((state) => state.customThemes);
  const useThemeWidth = settings.contentWidthRem === null;

  return (
    <>
      <section className="ms-settings-section">
        <h3 className="ms-settings-heading">Document theme</h3>
        <div className="ms-theme-grid" role="group" aria-label="Document theme">
          {THEMES.map((theme) => {
            const swatch = SWATCHES[theme.id];
            const active = settings.themeId === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                className="ms-theme-card"
                aria-pressed={active}
                onClick={() => setTheme(theme.id)}
              >
                <span
                  className="ms-theme-swatch"
                  style={{ background: swatch.bg, borderColor: swatch.line }}
                  aria-hidden="true"
                >
                  <span className="ms-theme-swatch-title" style={{ background: swatch.fg }} />
                  <span className="ms-theme-swatch-line" style={{ background: swatch.line }} />
                  <span className="ms-theme-swatch-line" data-short="true" style={{ background: swatch.line }} />
                  <span className="ms-theme-swatch-link" style={{ background: swatch.accent }} />
                </span>
                <span className="ms-theme-card-name">
                  <span className="ms-theme-card-name-text">{theme.label}</span>
                  <span className="ms-theme-card-check">{active ? <Check size={13} aria-hidden="true" /> : null}</span>
                </span>
                <span className="ms-theme-card-desc">{theme.description}</span>
                <span className="ms-theme-badge">{theme.scheme === "dark" ? "Dark" : "Light"}</span>
              </button>
            );
          })}
          {customThemes.map((theme) => {
            const id = `custom:${theme.fileName}`;
            const active = settings.themeId === id;
            return (
              <button
                key={id}
                type="button"
                className="ms-theme-card"
                aria-pressed={active}
                onClick={() => setTheme(id)}
              >
                <span
                  className="ms-theme-swatch"
                  style={{ background: "var(--ms-doc-bg)", borderColor: "var(--ms-border)" }}
                  aria-hidden="true"
                >
                  <span className="ms-theme-swatch-title" style={{ background: "var(--ms-doc-heading-fg)" }} />
                  <span className="ms-theme-swatch-line" style={{ background: "var(--ms-border)" }} />
                  <span className="ms-theme-swatch-line" data-short="true" style={{ background: "var(--ms-border)" }} />
                  <span className="ms-theme-swatch-link" style={{ background: "var(--ms-doc-link)" }} />
                </span>
                <span className="ms-theme-card-name">
                  <span className="ms-theme-card-name-text">{theme.fileName.replace(/\.css$/i, "")}</span>
                  <span className="ms-theme-card-check">{active ? <Check size={13} aria-hidden="true" /> : null}</span>
                </span>
                <span className="ms-theme-card-desc">Custom Typora-compatible CSS theme.</span>
                <span className="ms-theme-badge">Custom</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="ms-settings-section">
        <h3 className="ms-settings-heading">Application appearance</h3>
        <FieldRow label="Interface colors" description="Follow the document theme's light or dark polarity, or force one for the window chrome.">
          <select
            className="ms-select"
            aria-label="Interface colors"
            value={settings.uiAppearance}
            onChange={(event) => updateSettings({ uiAppearance: event.target.value as "theme" | "light" | "dark" })}
          >
            <option value="theme">Match document theme</option>
            <option value="light">Always light</option>
            <option value="dark">Always dark</option>
          </select>
        </FieldRow>
        <FieldRow label="Reading width" description="Width of the document column. Theme default uses each theme's own comfortable measure.">
          <label className="ms-field-control" style={{ gap: "0.5rem" }}>
            <input
              type="checkbox"
              className="ms-checkbox"
              checked={useThemeWidth}
              onChange={(event) => updateSettings({ contentWidthRem: event.target.checked ? null : (settings.contentWidthRem ?? 50) })}
            />
            <span className="ms-value">Theme default</span>
          </label>
        </FieldRow>
        <FieldRow label="Custom width" description="Used when “Theme default” is unchecked.">
          <RangeField
            label="Custom reading width in rem"
            value={settings.contentWidthRem ?? 50}
            min={32}
            max={80}
            step={0.5}
            display={`${settings.contentWidthRem ?? 50}rem`}
            disabled={useThemeWidth}
            onChange={(value) => updateSettings({ contentWidthRem: value })}
          />
        </FieldRow>
      </section>
    </>
  );
}
