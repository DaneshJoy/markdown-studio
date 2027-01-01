import { updateSettings } from "../../app/actions";
import { useAppStore } from "../../app/store";
import { BUNDLED_FONTS } from "../../settings/settings";
import { FieldRow, FontSelect, RangeField } from "./controls";

export function TypographySection() {
  const settings = useAppStore((state) => state.settings);
  const systemFonts = useAppStore((state) => state.systemFonts);

  return (
    <>
      <section className="ms-settings-section">
        <h3 className="ms-settings-heading">Fonts</h3>
        <FieldRow label="Persian font" description="Used for Persian and Arabic-script text, including headings.">
          <FontSelect
            label="Persian font"
            value={settings.persianFont}
            bundled={BUNDLED_FONTS.persian}
            systemFonts={systemFonts}
            onChange={(value) => updateSettings({ persianFont: value })}
          />
        </FieldRow>
        <FieldRow label="English font" description="Used for Latin text and headings.">
          <FontSelect
            label="English font"
            value={settings.englishFont}
            bundled={BUNDLED_FONTS.english}
            systemFonts={systemFonts}
            onChange={(value) => updateSettings({ englishFont: value })}
          />
        </FieldRow>
        <FieldRow label="Code font" description="Used for inline code, fenced code blocks and the source editor.">
          <FontSelect
            label="Code font"
            value={settings.codeFont}
            bundled={BUNDLED_FONTS.code}
            systemFonts={systemFonts}
            onChange={(value) => updateSettings({ codeFont: value })}
          />
        </FieldRow>
        {systemFonts.length === 0 ? (
          <p className="ms-note">Installed system fonts are listed in the desktop app. Bundled fonts (Vazirmatn, Inter, JetBrains Mono) are always available and work fully offline.</p>
        ) : null}
        <div className="ms-font-preview" lang="fa" dir="rtl">
          نمونهٔ متن فارسی: نوشتن، ویرایش و خواندن اسناد مارک‌داون بدون دردسر.
        </div>
        <div className="ms-font-preview" lang="en" dir="ltr">
          The quick brown fox jumps over the lazy dog. 0123456789
        </div>
        <div className="ms-font-preview" data-kind="code" dir="ltr">
          {"const answer = 42; // monospace preview"}
        </div>
      </section>

      <section className="ms-settings-section">
        <h3 className="ms-settings-heading">Size &amp; spacing</h3>
        <FieldRow label="Base font size" description="Applied to both Persian and English text before the per-language scales.">
          <RangeField
            label="Base font size in pixels"
            value={settings.fontSizePx}
            min={12}
            max={24}
            step={1}
            display={`${settings.fontSizePx}px`}
            onChange={(value) => updateSettings({ fontSizePx: value })}
          />
        </FieldRow>
        <FieldRow label="Line height" description="Vertical rhythm of paragraphs and lists.">
          <RangeField
            label="Line height"
            value={settings.lineHeight}
            min={1.3}
            max={2.2}
            step={0.05}
            display={settings.lineHeight.toFixed(2)}
            onChange={(value) => updateSettings({ lineHeight: Math.round(value * 100) / 100 })}
          />
        </FieldRow>
        <FieldRow label="Persian scale" description="Relative size of Persian text. Persian glyphs often read better slightly larger than Latin ones.">
          <RangeField
            label="Persian font scale"
            value={settings.persianFontScale}
            min={0.8}
            max={1.3}
            step={0.01}
            display={`${Math.round(settings.persianFontScale * 100)}%`}
            onChange={(value) => updateSettings({ persianFontScale: value })}
          />
        </FieldRow>
        <FieldRow label="English scale" description="Relative size of Latin text.">
          <RangeField
            label="English font scale"
            value={settings.englishFontScale}
            min={0.8}
            max={1.3}
            step={0.01}
            display={`${Math.round(settings.englishFontScale * 100)}%`}
            onChange={(value) => updateSettings({ englishFontScale: value })}
          />
        </FieldRow>
        <FieldRow label="Code scale" description="Relative size of code and monospace text.">
          <RangeField
            label="Code font scale"
            value={settings.codeFontScale}
            min={0.75}
            max={1.2}
            step={0.01}
            display={`${Math.round(settings.codeFontScale * 100)}%`}
            onChange={(value) => updateSettings({ codeFontScale: value })}
          />
        </FieldRow>
      </section>
    </>
  );
}
