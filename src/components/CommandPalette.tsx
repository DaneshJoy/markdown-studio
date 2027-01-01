import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { APP_COMMANDS, commandShortcutLabel } from "../app/commands";
import { closeModal } from "../app/actions";
import { useAppStore } from "../app/store";

export function CommandPalette() {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const settings = useAppStore((state) => state.settings);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return APP_COMMANDS;
    return APP_COMMANDS.filter(
      (command) =>
        command.label.toLowerCase().includes(q) ||
        command.category.toLowerCase().includes(q) ||
        command.id.toLowerCase().includes(q),
    );
  }, [query]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const item = document.getElementById(`ms-palette-item-${index}`);
    item?.scrollIntoView({ block: "nearest" });
  }, [index, results.length]);

  const run = (commandId: string) => {
    const command = APP_COMMANDS.find((item) => item.id === commandId);
    closeModal();
    if (!command) return;
    window.setTimeout(() => {
      void command.run();
    }, 0);
  };

  const selected = results.length > 0 ? results[Math.min(index, results.length - 1)] : null;

  return (
    <div
      className="ms-modal-backdrop"
      data-position="top"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeModal();
      }}
    >
      <div className="ms-palette" role="dialog" aria-modal="true" aria-label="Command palette">
        <div className="ms-palette-input-row">
          <Search size={16} aria-hidden="true" />
          <input
            ref={inputRef}
            className="ms-palette-input"
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="ms-palette-list"
            aria-activedescendant={selected ? `ms-palette-item-${Math.min(index, results.length - 1)}` : undefined}
            placeholder="Type a command…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setIndex(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                if (results.length > 0) setIndex((value) => (value + 1) % results.length);
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                if (results.length > 0) setIndex((value) => (value - 1 + results.length) % results.length);
              } else if (event.key === "Enter") {
                event.preventDefault();
                if (selected) run(selected.id);
              } else if (event.key === "Escape") {
                event.preventDefault();
                closeModal();
              }
            }}
          />
        </div>
        <div className="ms-palette-list" id="ms-palette-list" role="listbox">
          {results.length === 0 ? (
            <div className="ms-palette-empty">No commands match “{query.trim()}”.</div>
          ) : (
            results.map((command, itemIndex) => {
              const shortcut = commandShortcutLabel(command.id, settings);
              const isSelected = itemIndex === Math.min(index, results.length - 1);
              return (
                <button
                  key={command.id}
                  id={`ms-palette-item-${itemIndex}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className="ms-palette-item"
                  data-selected={isSelected}
                  onMouseMove={() => {
                    if (itemIndex !== index) setIndex(itemIndex);
                  }}
                  onClick={() => run(command.id)}
                >
                  <span className="ms-palette-item-label">{command.label}</span>
                  <span className="ms-palette-item-cat">{command.category}</span>
                  <span className="ms-palette-item-hint">{shortcut ? <span className="ms-kbd">{shortcut}</span> : null}</span>
                </button>
              );
            })
          )}
        </div>
        <div className="ms-palette-footer">
          <span>
            <span className="ms-kbd">↑</span> <span className="ms-kbd">↓</span> Navigate
          </span>
          <span>
            <span className="ms-kbd">Enter</span> Run
          </span>
          <span>
            <span className="ms-kbd">Esc</span> Close
          </span>
        </div>
      </div>
    </div>
  );
}
