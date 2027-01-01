import { FolderOpen } from "lucide-react";
import { clearRecentFiles, updateSettings } from "../../app/actions";
import { useAppStore } from "../../app/store";
import { pickDirectory } from "../../services/fileService";
import { isTauri } from "../../services/settingsService";
import type { ImageStrategy } from "../../settings/settings";
import { FieldRow } from "./controls";

export function FilesSection() {
  const settings = useAppStore((state) => state.settings);

  const browseDefaultLocation = async () => {
    const picked = await pickDirectory();
    if (picked) updateSettings({ defaultSaveLocation: picked });
  };

  return (
    <>
      <section className="ms-settings-section">
        <h3 className="ms-settings-heading">Saving</h3>
        <FieldRow label="Default save location" description="Suggested folder when saving a new document. Leave empty to use the last used location.">
          <div className="ms-field-stack" style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            <input
              type="text"
              className="ms-input"
              aria-label="Default save location"
              placeholder="System default folder"
              value={settings.defaultSaveLocation}
              onChange={(event) => updateSettings({ defaultSaveLocation: event.target.value })}
            />
            <button type="button" className="ms-btn" data-size="sm" disabled={!isTauri()} onClick={() => void browseDefaultLocation()}>
              <FolderOpen size={14} aria-hidden="true" />
              Browse…
            </button>
          </div>
        </FieldRow>
        <FieldRow label="Recent files shown" description="Maximum number of entries in Open Recent (0–30).">
          <input
            type="number"
            className="ms-input"
            style={{ maxWidth: "7rem" }}
            aria-label="Recent files limit"
            min={0}
            max={30}
            value={settings.recentLimit}
            onChange={(event) => updateSettings({ recentLimit: Number(event.target.value) || 0 })}
          />
        </FieldRow>
        <FieldRow label="Clear recent files" description={`${settings.recentFiles.length} stored ${settings.recentFiles.length === 1 ? "entry" : "entries"}.`}>
          <button type="button" className="ms-btn" data-size="sm" disabled={settings.recentFiles.length === 0} onClick={() => clearRecentFiles()}>
            Clear Recent
          </button>
        </FieldRow>
      </section>

      <section className="ms-settings-section">
        <h3 className="ms-settings-heading">Images</h3>
        <FieldRow
          label="Images inserted from disk"
          description="Relative references are never rewritten to absolute paths. Save the document first so images can be stored next to it."
        >
          <select
            className="ms-select"
            aria-label="Image handling strategy"
            value={settings.imageStrategy}
            onChange={(event) => updateSettings({ imageStrategy: event.target.value as ImageStrategy })}
          >
            <option value="assets">Copy into assets folder</option>
            <option value="relative">Link original using a relative path</option>
          </select>
        </FieldRow>
        <FieldRow label="Assets folder" description="Folder next to the document where copied images are stored (relative, or an absolute path).">
          <input
            type="text"
            className="ms-input"
            aria-label="Assets folder"
            placeholder="assets"
            disabled={settings.imageStrategy !== "assets"}
            value={settings.assetsDir}
            onChange={(event) => updateSettings({ assetsDir: event.target.value })}
          />
        </FieldRow>
        <p className="ms-note">
          “Link original” keeps the image where it is using a portable relative path (e.g. <code>./diagram.png</code> or{" "}
          <code>../images/diagram.png</code>). “Copy into assets folder” duplicates the file into the folder above and inserts a
          relative reference so the document folder stays self-contained.
        </p>
      </section>
    </>
  );
}
