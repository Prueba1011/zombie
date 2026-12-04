// Move a finished file into place: the target is replaced only when the new file is complete.
import fs from "node:fs";
import path from "node:path";

/**
 * publish(tempFile, finalPath): create the folder, rename; across drives (EXDEV) copy to a hidden
 * sibling `.part` file first and rename that over the target, removing it on any failure.
 */
export function publish(tempFile, finalPath, tag = "job") {
  fs.mkdirSync(path.dirname(finalPath), { recursive: true });
  try {
    fs.renameSync(tempFile, finalPath);
    return;
  } catch (error) {
    if (error.code !== "EXDEV") throw error;
  }
  const part = path.join(path.dirname(finalPath), `.${path.basename(finalPath)}.${tag}.part`);
  try {
    fs.copyFileSync(tempFile, part);
    fs.renameSync(part, finalPath);
    fs.rmSync(tempFile, { force: true });
  } catch (error) {
    fs.rmSync(part, { force: true });
    throw error;
  }
}
