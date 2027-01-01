import { useState } from "react";
import type { ReactNode } from "react";
import {
  FileCode,
  FolderCog,
  Keyboard,
  Palette,
  Settings,
  SlidersHorizontal,
  Type,
  X,
} from "lucide-react";
import { closeModal } from "../app/actions";
import type { SettingsSection as SectionId } from "../app/types";
import { AppearanceSection } from "./settings/AppearanceSection";
import { TypographySection } from "./settings/TypographySection";
import { EditorSection } from "./settings/EditorSection";
import { FilesSection } from "./settings/FilesSection";
import { ThemesSection } from "./settings/ThemesSection";
import { ShortcutsSection } from "./settings/ShortcutsSection";

const SECTIONS: Array<{ id: SectionId; label: string; icon: ReactNode }> = [
  { id: "appearance", label: "Appearance", icon: <Palette size={15} aria-hidden="true" /> },
  { id: "typography", label: "Typography", icon: <Type size={15} aria-hidden="true" /> },
  { id: "editor", label: "Editor", icon: <SlidersHorizontal size={15} aria-hidden="true" /> },
  { id: "files", label: "Files", icon: <FolderCog size={15} aria-hidden="true" /> },
  { id: "themes", label: "Custom Themes", icon: <FileCode size={15} aria-hidden="true" /> },
  { id: "shortcuts", label: "Shortcuts", icon: <Keyboard size={15} aria-hidden="true" /> },
];

interface SettingsModalProps {
  section: SectionId;
}

export function SettingsModal({ section: initialSection }: SettingsModalProps) {
  const [section, setSection] = useState<SectionId>(initialSection);

  return (
    <div
      className="ms-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeModal();
      }}
    >
      <div className="ms-modal" data-size="xl" role="dialog" aria-modal="true" aria-label="Settings">
        <div className="ms-modal-header">
          <h2 className="ms-modal-title">
            <Settings size={18} aria-hidden="true" />
            Settings
          </h2>
          <button type="button" className="ms-modal-close" aria-label="Close settings" onClick={() => closeModal()}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="ms-modal-body" data-flush="true">
          <div className="ms-settings">
            <nav className="ms-settings-nav" aria-label="Settings sections">
              {SECTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="ms-settings-nav-btn"
                  aria-current={section === item.id ? "true" : undefined}
                  onClick={() => setSection(item.id)}
                >
                  {item.icon}
                  {item.label}
                </button>
              ))}
            </nav>
            <div className="ms-settings-content">
              {section === "appearance" ? <AppearanceSection /> : null}
              {section === "typography" ? <TypographySection /> : null}
              {section === "editor" ? <EditorSection /> : null}
              {section === "files" ? <FilesSection /> : null}
              {section === "themes" ? <ThemesSection /> : null}
              {section === "shortcuts" ? <ShortcutsSection /> : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
