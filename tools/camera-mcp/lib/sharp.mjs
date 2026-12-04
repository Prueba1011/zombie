// One configured sharp for the whole pipeline. The cache is off so no file stays open after it is read
// (an open file blocks the rename and the removal of temporary files on Windows).
import sharp from "sharp";

sharp.cache(false);

export default sharp;
