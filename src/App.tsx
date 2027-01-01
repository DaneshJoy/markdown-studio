import logo from "./assets/logo.png";
import { handleBrowserDragOver, handleBrowserDrop, useAppRuntime } from "./app/runtime";
import { useAppStore } from "./app/store";
import { AboutModal } from "./components/AboutModal";
import { CommandPalette } from "./components/CommandPalette";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { EditorArea } from "./components/Editor/EditorArea";
import { MenuBar } from "./components/MenuBar";
import { NoticeToast } from "./components/NoticeToast";
import { RecoveryModal } from "./components/RecoveryModal";
import { SettingsModal } from "./components/SettingsModal";
import { ShortcutsModal } from "./components/ShortcutsModal";
import { Sidebar } from "./components/Sidebar";
import { StatusBar } from "./components/StatusBar";
import { TabBar } from "./components/TabBar";
import { Toolbar } from "./components/Toolbar";

export default function App() {
  useAppRuntime();
  const ready = useAppStore((state) => state.ready);
  const modal = useAppStore((state) => state.modal);
  const sidebarVisible = useAppStore((state) => state.settings.sidebarVisible);
  const dialogOpen = useAppStore((state) => state.dialog !== null);

  if (!ready) {
    return (
      <div className="app ms-app">
        <div className="ms-splash" role="status" aria-live="polite">
          <img src={logo} alt="" draggable={false} />
          <span>Loading Markdown Studio…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="app ms-app" onDragOver={handleBrowserDragOver} onDrop={handleBrowserDrop}>
      <MenuBar />
      <Toolbar />
      <div className="ms-workspace">
        {sidebarVisible ? <Sidebar /> : null}
        <main className="ms-main">
          <TabBar />
          <EditorArea />
        </main>
      </div>
      <StatusBar />
      <NoticeToast />
      {modal?.kind === "settings" ? <SettingsModal section={modal.section} /> : null}
      {modal?.kind === "command-palette" ? <CommandPalette /> : null}
      {modal?.kind === "shortcuts" ? <ShortcutsModal /> : null}
      {modal?.kind === "about" ? <AboutModal /> : null}
      {modal?.kind === "recovery" ? <RecoveryModal /> : null}
      {dialogOpen ? <ConfirmDialog /> : null}
    </div>
  );
}
