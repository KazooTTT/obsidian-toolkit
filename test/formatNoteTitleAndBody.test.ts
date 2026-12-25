import { describe, expect, it } from "vitest";
import {
  formatNoteTitleAndBody,
  stripLeadingFrontmatter,
} from "../src/copy-note/formatNoteTitleAndBody";

describe("stripLeadingFrontmatter", () => {
  it("removes a leading YAML frontmatter block", () => {
    expect(stripLeadingFrontmatter("---\ntitle: Demo\n---\n\nBody")).toBe("\nBody");
  });

  it("keeps content unchanged when frontmatter is missing or unclosed", () => {
    expect(stripLeadingFrontmatter("# Hello\n\nBody")).toBe("# Hello\n\nBody");
    expect(stripLeadingFrontmatter("---\ntitle: Demo\nBody")).toBe("---\ntitle: Demo\nBody");
  });

  it("strips CRLF frontmatter without rewriting the remaining body", () => {
    expect(stripLeadingFrontmatter("---\r\ntitle: Demo\r\n---\r\n\r\nBody\r\n")).toBe("\r\nBody\r\n");
  });
});

describe("formatNoteTitleAndBody", () => {
  it("combines the title and body as a Markdown document", () => {
    expect(formatNoteTitleAndBody("Meeting notes", "Discussed the roadmap.\nNext steps.")).toBe(
      "# Meeting notes\n\nDiscussed the roadmap.\nNext steps.",
    );
  });

  it("strips frontmatter and leading blank lines before combining", () => {
    expect(formatNoteTitleAndBody("Demo", "---\ntitle: Ignored\ntags:\n  - a\n---\n\n\nHello\nWorld")).toBe(
      "# Demo\n\nHello\nWorld",
    );
  });

  it("returns only the title heading when the body is empty", () => {
    expect(formatNoteTitleAndBody("Empty note", "")).toBe("# Empty note");
    expect(formatNoteTitleAndBody("Empty note", "---\ntitle: Empty note\n---\n\n")).toBe("# Empty note");
    expect(formatNoteTitleAndBody("Empty note", "   \n\n")).toBe("# Empty note");
  });

  it("does not duplicate the title when the body already starts with a matching H1", () => {
    expect(formatNoteTitleAndBody("Demo", "# Demo\n\nBody text")).toBe("# Demo\n\nBody text");
    expect(formatNoteTitleAndBody("Demo", "---\ntitle: Demo\n---\n\n# Demo\n\nBody text")).toBe(
      "# Demo\n\nBody text",
    );
  });

  it("still prefixes the title when the body starts with a different H1 or an H2", () => {
    expect(formatNoteTitleAndBody("Demo", "# Other title\n\nBody")).toBe(
      "# Demo\n\n# Other title\n\nBody",
    );
    expect(formatNoteTitleAndBody("Demo", "## Section\n\nBody")).toBe("# Demo\n\n## Section\n\nBody");
  });

  it("preserves internal formatting, blank lines, and CRLF line endings", () => {
    const body = "Intro\r\n\r\n- item 1\r\n- item 2\r\n\r\n```js\r\nconsole.log(1)\r\n```\r\n";
    expect(formatNoteTitleAndBody("CRLF note", body)).toBe(`# CRLF note\r\n\r\n${body}`);
  });

  it("keeps a matching H1 body unchanged when the note uses CRLF", () => {
    const body = "# CRLF note\r\n\r\nBody\r\n";
    expect(formatNoteTitleAndBody("CRLF note", `---\r\ntitle: x\r\n---\r\n\r\n${body}`)).toBe(body);
  });
});
