// Read the Batch_Prompt out of the prompt file: the first fenced block under "## Batch <n>".
import fs from "node:fs";
import { PlainError } from "./config.mjs";

export function readBatchPrompt(config, batch) {
  const heading = `## Batch ${batch}`;
  const file = config.paths.promptFile;
  const problem = () => new PlainError(`The prompt file ${file} has no fenced block under the heading "${heading}".`);
  let text;
  try {
    text = fs.readFileSync(config.abs.promptFile, "utf8");
  } catch {
    throw problem();
  }
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const start = lines.findIndex((line) => new RegExp(`^## Batch ${batch}(?!\\d)`).test(line));
  if (start < 0) throw problem();
  let open = -1;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (lines[i].startsWith("## ")) break;
    if (lines[i].trimEnd() === "```") {
      open = i;
      break;
    }
  }
  if (open < 0) throw problem();
  const body = [];
  for (let i = open + 1; i < lines.length; i += 1) {
    if (lines[i].trimEnd() === "```") return body.join("\n");
    body.push(lines[i]);
  }
  throw problem();
}

/** The closing paragraph that limits a run to the named frames. */
export function closingParagraph(names) {
  return `Only these files must be regenerated, by editing the existing file of the same name in the current folder, and every other file must stay as it is: ${names
    .map((name) => `${name}.png`)
    .join(", ")}.`;
}
