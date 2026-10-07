import { execFileSync } from "node:child_process";

/** Every e2e run starts from the demo dataset (same reset as before a live demo). */
export default function globalSetup() {
  execFileSync("npm", ["run", "demo:reset"], {
    stdio: "ignore",
    shell: process.platform === "win32",
  });
}
