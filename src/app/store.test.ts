import { afterEach, describe, expect, it } from "vitest";
import {
  createDocRecord,
  getActiveDoc,
  getActiveId,
  getDoc,
  isRecoveryId,
  newDocId,
  nextUntitledName,
  updateDoc,
  useAppStore,
} from "./store";
import { dirtyOf, type DocumentRecord } from "./types";

const INITIAL_STATE = {
  docs: [] as DocumentRecord[],
  activeId: null as string | null,
};

afterEach(() => {
  useAppStore.setState(INITIAL_STATE);
});

describe("dirtyOf", () => {
  it("treats empty untitled documents as clean and non-empty untitled documents as dirty", () => {
    expect(dirtyOf({ content: "", savedContent: null })).toBe(false);
    expect(dirtyOf({ content: "x", savedContent: null })).toBe(true);
  });

  it("compares content against the last saved content", () => {
    expect(dirtyOf({ content: "hello", savedContent: "hello" })).toBe(false);
    expect(dirtyOf({ content: "hello!", savedContent: "hello" })).toBe(true);
    expect(dirtyOf({ content: "", savedContent: "" })).toBe(false);
    expect(dirtyOf({ content: " ", savedContent: "" })).toBe(true);
  });
});

describe("isRecoveryId", () => {
  it("accepts safe identifiers up to 80 characters", () => {
    expect(isRecoveryId("doc-abc_1")).toBe(true);
    expect(isRecoveryId("a".repeat(80))).toBe(true);
  });

  it("rejects unsafe, empty and non-string values", () => {
    expect(isRecoveryId("")).toBe(false);
    expect(isRecoveryId("a".repeat(81))).toBe(false);
    expect(isRecoveryId("doc 1")).toBe(false);
    expect(isRecoveryId("../escape")).toBe(false);
    expect(isRecoveryId("doc/1")).toBe(false);
    expect(isRecoveryId(null)).toBe(false);
    expect(isRecoveryId(42)).toBe(false);
  });
});

describe("nextUntitledName", () => {
  it("increments case-insensitively within the open documents", () => {
    const doc = (fileName: string) => createDocRecord({ fileName, content: "" });
    expect(nextUntitledName([])).toBe("Untitled.md");
    expect(nextUntitledName([doc("Untitled.md")])).toBe("Untitled 2.md");
    expect(nextUntitledName([doc("untitled.md"), doc("Untitled 2.md")])).toBe("Untitled 3.md");
    expect(nextUntitledName([doc("notes.md")])).toBe("Untitled.md");
  });
});

describe("createDocRecord", () => {
  it("fills sensible defaults for new documents", () => {
    const record = createDocRecord({ fileName: "Untitled.md", content: "" });
    expect(record.id).toMatch(/^doc-/);
    expect(record.filePath).toBeNull();
    expect(record.savedContent).toBeNull();
    expect(record.hasBom).toBe(false);
    expect(record.lineEnding).toBe("lf");
    expect(record.mode).toBe("wysiwyg");
    expect(record.mtimeMs).toBeNull();
    expect(record.size).toBeNull();
    expect(record.lastSavedAt).toBeNull();
    expect(record.missingOnDisk).toBe(false);
    expect(record.conflict).toBeNull();
    expect(record.snapshotAt).toBeNull();
    expect(record.recovered).toBe(false);
    expect(record.cursorLine).toBe(1);
    expect(record.cursorDir).toBe("rtl");
    expect(record.active).toEqual({});
  });

  it("preserves explicit values, including an empty savedContent", () => {
    const record = createDocRecord({
      id: "doc-fixed",
      fileName: "note.md",
      filePath: "C:/Docs/note.md",
      content: "draft",
      savedContent: "",
      hasBom: true,
      lineEnding: "crlf",
      mode: "split",
      cursorLine: 9,
    });
    expect(record.id).toBe("doc-fixed");
    expect(record.filePath).toBe("C:/Docs/note.md");
    expect(record.savedContent).toBe("");
    expect(record.hasBom).toBe(true);
    expect(record.lineEnding).toBe("crlf");
    expect(record.mode).toBe("split");
    expect(record.cursorLine).toBe(9);
  });

  it("generates unique ids", () => {
    const ids = new Set(Array.from({ length: 50 }, () => newDocId()));
    expect(ids.size).toBe(50);
    for (const id of ids) expect(isRecoveryId(id)).toBe(true);
  });
});

describe("store document helpers", () => {
  it("reads, patches immutably and reports missing documents", () => {
    const first = createDocRecord({ id: "doc-a", fileName: "a.md", content: "one" });
    const second = createDocRecord({ id: "doc-b", fileName: "b.md", content: "two" });
    useAppStore.setState({ docs: [first, second], activeId: "doc-b" });

    expect(getActiveId()).toBe("doc-b");
    expect(getActiveDoc()?.fileName).toBe("b.md");
    expect(getDoc("nope")).toBeNull();
    expect(getDoc(null)).toBeNull();

    const updated = updateDoc("doc-a", { content: "changed" });
    expect(updated?.content).toBe("changed");
    expect(updated).not.toBe(first);
    expect(first.content).toBe("one");
    expect(getDoc("doc-a")?.content).toBe("changed");
    expect(getDoc("doc-b")).toBe(second);

    const consumed = updateDoc("doc-b", (doc) => ({ cursorLine: doc.cursorLine + 4 }));
    expect(consumed?.cursorLine).toBe(5);
    expect(getDoc("missing")).toBeNull();
    expect(updateDoc("missing", { content: "x" })).toBeNull();
  });
});
