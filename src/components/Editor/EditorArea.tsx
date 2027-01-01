import { useMemo } from "react";
import { DocumentEditor } from "./DocumentEditor";
import { EmptyState } from "./EmptyState";
import { useAppStore } from "../../app/store";
import { resolveActiveTheme } from "../../app/themeRuntime";
import type { ThemeScheme } from "../../themes";

export function EditorArea() {
  const docs = useAppStore((state) => state.docs);
  const activeId = useAppStore((state) => state.activeId);
  const settings = useAppStore((state) => state.settings);
  const customThemes = useAppStore((state) => state.customThemes);
  const scheme: ThemeScheme = useMemo(() => resolveActiveTheme(settings, customThemes).scheme, [settings.themeId, customThemes]);

  return (
    <div className="ms-editor-area">
      {docs.length === 0 ? (
        <EmptyState />
      ) : (
        docs.map((doc) => <DocumentEditor key={doc.id} doc={doc} isActive={doc.id === activeId} scheme={scheme} />)
      )}
    </div>
  );
}
