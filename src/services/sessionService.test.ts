import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearRecovery,
  deleteRecovery,
  loadRecovery,
  loadSession,
  sanitizeSessionFile,
  saveSession,
  writeRecovery,
  type SessionDoc,
  type SessionFile,
} from "./sessionService";
import type { RecoverySnapshot } from "../app/types";

const SESSION_KEY = "markdown-studio.session";
const RECOVERY_KEY = "markdown-studio.recovery";

function createStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
    clear: () => data.clear(),
    key: (index: number) => [...data.keys()][index] ?? null,
    get length() {
      return data.size;
    },
  };
}

let storage: ReturnType<typeof createStorage>;

beforeEach(() => {
  storage = createStorage();
  vi.stubGlobal("window", { localStorage: storage });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function snapshot(partial: Partial<RecoverySnapshot> & { id: string }): RecoverySnapshot {
  return {
    version: 1,
    filePath: null,
    fileName: "Untitled.md",
    content: "draft",
    savedContent: null,
    hasBom: false,
    lineEnding: "lf",
    mode: "wysiwyg",
    mtimeMs: null,
    size: null,
    updatedAt: 1000,
    savedAt: 1000,
    ...partial,
  };
}

describe("sanitizeSessionFile", () => {
  it("rejects non-objects and payloads without a docs array", () => {
    expect(sanitizeSessionFile(null)).toBeNull();
    expect(sanitizeSessionFile("bad")).toBeNull();
    expect(sanitizeSessionFile({ version: 1 })).toBeNull();
    expect(sanitizeSessionFile({ docs: "nope" })).toBeNull();
  });

  it("drops invalid and duplicate documents and repairs defaults", () => {
    const result = sanitizeSessionFile({
      cleanExit: "yes",
      activeId: "missing",
      docs: [
        { id: "doc-ok", content: "hello", filePath: "C:\\Docs\\note.md", cursorLine: 4.6, mode: "split", lineEnding: "crlf" },
        { id: "doc-ok", content: "duplicate" },
        { id: "bad id!", content: "x" },
        { id: "doc-nocontent" },
        "not a doc",
        { id: "doc-minimal", content: "", fileName: "Draft.md", cursorLine: 0, mode: "weird", lineEnding: "mac" },
      ],
    });
    expect(result).not.toBeNull();
    expect(result!.cleanExit).toBe(true);
    expect(typeof result!.savedAt).toBe("number");
    expect(result!.activeId).toBe("doc-ok");
    expect(result!.docs.map((doc) => doc.id)).toEqual(["doc-ok", "doc-minimal"]);

    const first = result!.docs[0]!;
    expect(first.fileName).toBe("note.md");
    expect(first.cursorLine).toBe(5);
    expect(first.mode).toBe("split");
    expect(first.lineEnding).toBe("crlf");
    expect(first.savedContent).toBeNull();
    expect(first.hasBom).toBe(false);

    const minimal = result!.docs[1]!;
    expect(minimal.cursorLine).toBe(1);
    expect(minimal.mode).toBe("wysiwyg");
    expect(minimal.lineEnding).toBe("lf");
    expect(minimal.filePath).toBeNull();
    expect(typeof minimal.updatedAt).toBe("number");
  });

  it("keeps a valid activeId and falls back to the first document otherwise", () => {
    const valid = sanitizeSessionFile({ activeId: "doc-b", docs: [{ id: "doc-a", content: "" }, { id: "doc-b", content: "" }] });
    expect(valid!.activeId).toBe("doc-b");
    const fallback = sanitizeSessionFile({ activeId: "doc-zzz", docs: [{ id: "doc-a", content: "" }] });
    expect(fallback!.activeId).toBe("doc-a");
    const empty = sanitizeSessionFile({ activeId: "doc-a", docs: [] });
    expect(empty!.activeId).toBeNull();
    expect(empty!.docs).toEqual([]);
  });
});

describe("session persistence (browser storage)", () => {
  it("round-trips a saved session", async () => {
    const doc: SessionDoc = {
      id: "doc-1",
      filePath: "C:/Docs/note.md",
      fileName: "note.md",
      content: "سلام\rworld",
      savedContent: "hello",
      hasBom: true,
      lineEnding: "crlf",
      mode: "source",
      mtimeMs: 123456,
      size: 42,
      lastSavedAt: 999,
      cursorLine: 7,
      updatedAt: 1000,
    };
    const session: SessionFile = { version: 1, cleanExit: false, savedAt: 2000, activeId: "doc-1", docs: [doc] };
    await saveSession(session);
    const loaded = await loadSession();
    expect(loaded).toEqual(session);
  });

  it("returns null for missing or corrupt session data", async () => {
    expect(await loadSession()).toBeNull();
    storage.setItem(SESSION_KEY, "{broken");
    expect(await loadSession()).toBeNull();
  });
});

describe("recovery snapshots (browser storage)", () => {
  it("writes, lists newest-first, deletes and clears snapshots", async () => {
    await writeRecovery(snapshot({ id: "doc-old", content: "older", updatedAt: 100 }));
    await writeRecovery(snapshot({ id: "doc-new", content: "newer", updatedAt: 300 }));
    await writeRecovery(snapshot({ id: "doc-mid", content: "middle", updatedAt: 200 }));

    const listed = await loadRecovery();
    expect(listed.map((entry) => entry.id)).toEqual(["doc-new", "doc-mid", "doc-old"]);
    expect(listed[0]?.content).toBe("newer");
    expect(listed[0]?.version).toBe(1);
    expect(listed[0]?.savedAt).toBe(1000);

    await deleteRecovery("doc-mid");
    expect((await loadRecovery()).map((entry) => entry.id)).toEqual(["doc-new", "doc-old"]);

    await clearRecovery();
    expect(await loadRecovery()).toEqual([]);
    expect(storage.getItem(RECOVERY_KEY)).toBeNull();
  });

  it("rejects invalid ids and ignores invalid deletes", async () => {
    await expect(writeRecovery(snapshot({ id: "bad id" }))).rejects.toThrow("Invalid recovery entry id.");
    await expect(deleteRecovery("bad id")).resolves.toBeUndefined();
    expect(await loadRecovery()).toEqual([]);
  });

  it("skips damaged payloads and repairs ids from the storage key", async () => {
    const good = JSON.stringify({ id: "bad id", fileName: "Notes.md", content: "recovered", updatedAt: 50 });
    const valid = JSON.stringify(snapshot({ id: "doc-valid", content: "ok", updatedAt: 60 }));
    storage.setItem(RECOVERY_KEY, JSON.stringify({ "entry-key": good, "doc-valid": valid, "bad key": valid, "doc-damaged": "{nope" }));

    const listed = await loadRecovery();
    expect(listed.map((entry) => entry.id)).toEqual(["doc-valid", "entry-key"]);
    const repaired = listed.find((entry) => entry.id === "entry-key")!;
    expect(repaired.fileName).toBe("Notes.md");
    expect(repaired.content).toBe("recovered");
    expect(repaired.savedAt).toBe(50);
  });
});
