import { marked } from "marked";
import DOMPurify from "dompurify";

marked.setOptions({
  gfm: true,
  breaks: true,
});

/**
 * Parses Markdown into sanitized HTML for .studio-prose containers.
 */
export function renderMarkdown(source = "") {
  if (!source || !source.trim()) return "";
  const rawHtml = marked.parse(source);
  return DOMPurify.sanitize(rawHtml, {
    ADD_ATTR: ["target", "rel"],
  });
}
