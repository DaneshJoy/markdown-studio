import { describe, expect, it } from "vitest";
import {
  dirname,
  extname,
  fileNameFromPath,
  isAbsolutePath,
  joinPath,
  normalizePath,
  relativePath,
  resolveDocumentAssetPath,
  resolvePath,
  samePath,
  sanitizeAssetFileName,
  toMarkdownRelative,
} from "./paths";

describe("fileNameFromPath", () => {
  it("handles Windows and POSIX separators", () => {
    expect(fileNameFromPath("C:\\Users\\Saeed\\Docs\\notes.md")).toBe("notes.md");
    expect(fileNameFromPath("/home/user/docs/notes.md")).toBe("notes.md");
    expect(fileNameFromPath("notes.md")).toBe("notes.md");
    expect(fileNameFromPath("C:\\Users\\Saeed\\Docs\\")).toBe("Docs");
  });
});

describe("dirname / extname", () => {
  it("returns the parent directory for both path styles", () => {
    expect(dirname("C:\\Docs\\notes.md")).toBe("C:/Docs");
    expect(dirname("/home/user/notes.md")).toBe("/home/user");
    expect(dirname("notes.md")).toBe(".");
    expect(dirname("/notes.md")).toBe("/");
  });

  it("extracts lowercase extensions", () => {
    expect(extname("notes.md")).toBe(".md");
    expect(extname("C:\\Docs\\Report.MARKDOWN")).toBe(".markdown");
    expect(extname(".gitignore")).toBe("");
    expect(extname("no-extension")).toBe("");
  });
});

describe("isAbsolutePath", () => {
  it("recognises drive paths, UNC paths and POSIX root paths", () => {
    expect(isAbsolutePath("C:\\Docs\\a.md")).toBe(true);
    expect(isAbsolutePath("C:/Docs/a.md")).toBe(true);
    expect(isAbsolutePath("\\\\server\\share\\a.md")).toBe(true);
    expect(isAbsolutePath("/home/user/a.md")).toBe(true);
    expect(isAbsolutePath("./a.md")).toBe(false);
    expect(isAbsolutePath("docs/a.md")).toBe(false);
  });
});

describe("joinPath / normalizePath", () => {
  it("joins segments with forward slashes and collapses separators", () => {
    expect(joinPath("C:\\Docs", "assets", "diagram.png")).toBe("C:/Docs/assets/diagram.png");
    expect(joinPath("/home/user/", "/images/", "a.png")).toBe("/home/user/images/a.png");
    expect(joinPath("")).toBe("");
  });

  it("resolves . and .. segments without escaping the root", () => {
    expect(normalizePath("C:\\Docs\\sub\\..\\notes.md")).toBe("C:/Docs/notes.md");
    expect(normalizePath("/a/b/../../c")).toBe("/c");
    expect(normalizePath("a/./b/../c.md")).toBe("a/c.md");
    expect(normalizePath("../../up.md")).toBe("../../up.md");
    expect(normalizePath("//server/share/docs")).toBe("//server/share/docs");
  });
});

describe("resolvePath / relativePath / toMarkdownRelative", () => {
  it("resolves relative paths against the document directory", () => {
    expect(resolvePath("C:/Docs", "assets/pic.png")).toBe("C:/Docs/assets/pic.png");
    expect(resolvePath("C:/Docs", "../images/pic.png")).toBe("C:/images/pic.png");
    expect(resolvePath("C:/Docs", "D:/other/pic.png")).toBe("D:/other/pic.png");
  });

  it("computes portable relative references", () => {
    expect(relativePath("C:/Docs/notes", "C:/Docs/assets/pic.png")).toBe("../assets/pic.png");
    expect(relativePath("C:/Docs", "C:/Docs/pic.png")).toBe("pic.png");
    expect(relativePath("C:/Docs", "D:/Assets/pic.png")).toBeNull();
    expect(toMarkdownRelative("C:/Docs", "C:/Docs/assets/pic.png")).toBe("./assets/pic.png");
    expect(toMarkdownRelative("C:/Docs", "C:/Images/pic.png")).toBe("../Images/pic.png");
  });
});

describe("resolveDocumentAssetPath", () => {
  const doc = "C:\\Docs\\article.md";

  it("resolves relative, absolute and file:// image sources", () => {
    expect(resolveDocumentAssetPath(doc, "assets/pic.png")).toBe("C:/Docs/assets/pic.png");
    expect(resolveDocumentAssetPath(doc, "./pic%20one.png")).toBe("C:/Docs/pic one.png");
    expect(resolveDocumentAssetPath(doc, "../shared/pic.png")).toBe("C:/shared/pic.png");
    expect(resolveDocumentAssetPath(doc, "D:\\Images\\pic.png")).toBe("D:/Images/pic.png");
    expect(resolveDocumentAssetPath(doc, "file:///C:/Docs/pic.png")).toBe("C:/Docs/pic.png");
    expect(resolveDocumentAssetPath(doc, "file:///C:/Docs/my%20pic.png")).toBe("C:/Docs/my pic.png");
  });

  it("ignores remote, data, blob and anchor sources", () => {
    expect(resolveDocumentAssetPath(doc, "https://example.com/pic.png")).toBeNull();
    expect(resolveDocumentAssetPath(doc, "//cdn.example.com/pic.png")).toBeNull();
    expect(resolveDocumentAssetPath(doc, "data:image/png;base64,AAAA")).toBeNull();
    expect(resolveDocumentAssetPath(doc, "blob:https://example.com/123")).toBeNull();
    expect(resolveDocumentAssetPath(doc, "#figure-1")).toBeNull();
    expect(resolveDocumentAssetPath(doc, "")).toBeNull();
  });

  it("returns null for relative sources when the document has no path yet", () => {
    expect(resolveDocumentAssetPath(null, "assets/pic.png")).toBeNull();
    expect(resolveDocumentAssetPath(null, "C:/Images/pic.png")).toBe("C:/Images/pic.png");
  });
});

describe("sanitizeAssetFileName", () => {
  it("keeps safe characters and preserves the extension", () => {
    expect(sanitizeAssetFileName("diagram (final).PNG")).toBe("diagram-final-.PNG");
    expect(sanitizeAssetFileName("سلام.png")).toBe("png.png");
    expect(sanitizeAssetFileName("photo")).toBe("photo.png");
    expect(sanitizeAssetFileName("///")).toBe("image.png");
  });
});

describe("samePath", () => {
  it("compares Windows paths case-insensitively and POSIX paths exactly", () => {
    expect(samePath("C:\\Docs\\Notes.md", "c:/docs/notes.md")).toBe(true);
    expect(samePath("C:\\Docs\\a.md", "C:\\Docs\\b.md")).toBe(false);
    expect(samePath("/home/User/a.md", "/home/user/a.md")).toBe(false);
    expect(samePath("/home/user/./a.md", "/home/user/a.md")).toBe(true);
    expect(samePath("\\\\Server\\Share\\a.md", "//server/share/A.md")).toBe(true);
  });
});
