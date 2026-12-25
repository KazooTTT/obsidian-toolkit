const FRONTMATTER_PATTERN = /^---[ \t]*\r?\n(?:[\s\S]*?\r?\n)?---[ \t]*(?:\r?\n|$)/;
const LEADING_BLANK_LINES_PATTERN = /^(?:[ \t]*\r?\n)+/;
const H1_PATTERN = /^#[ \t]+(.+?)\s*$/;

export function stripLeadingFrontmatter(markdown: string): string {
  const match = markdown.match(FRONTMATTER_PATTERN);
  if (!match) return markdown;
  return markdown.slice(match[0].length);
}

export function formatNoteTitleAndBody(title: string, rawContent: string): string {
  const body = trimLeadingBlankLines(stripLeadingFrontmatter(rawContent));
  if (body.trim() === "") return `# ${title}`;

  if (bodyStartsWithMatchingH1(body, title)) return body;

  const eol = detectLineEnding(rawContent);
  return `# ${title}${eol}${eol}${body}`;
}

function trimLeadingBlankLines(markdown: string): string {
  return markdown.replace(LEADING_BLANK_LINES_PATTERN, "");
}

function detectLineEnding(markdown: string): "\r\n" | "\n" {
  return markdown.includes("\r\n") ? "\r\n" : "\n";
}

function bodyStartsWithMatchingH1(body: string, title: string): boolean {
  const firstLine = body.match(/^[^\r\n]*/)?.[0] ?? "";
  const heading = firstLine.match(H1_PATTERN)?.[1]?.trim();
  return heading === title;
}
