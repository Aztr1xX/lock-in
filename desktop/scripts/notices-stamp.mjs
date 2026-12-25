// Tells whether public/notices.json was made for the packages the app has now.
import { createHash } from "node:crypto";
export const stampOf = (read) => createHash("sha256").update(["Cargo.lock", "package-lock.json"].map((f) => read(f, "utf8").replace(/\r\n/g, "\n")).join("\n")).digest("hex").slice(0, 16);
