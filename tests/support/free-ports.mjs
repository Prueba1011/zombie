// Stops what an earlier run of this project left on its test ports, so that every run starts its own servers.
// Only the owners of the listed ports are stopped (the ports are unique to this project), with their child processes.
import { execFileSync } from "node:child_process";

const ports = process.argv.slice(2).map(Number).filter(Boolean);
if (process.platform === "win32" && ports.length > 0) {
  const script = `
    Get-NetTCPConnection -State Listen -LocalPort ${ports.join(",")} -ErrorAction SilentlyContinue |
      Select-Object -ExpandProperty OwningProcess -Unique |
      ForEach-Object { taskkill /PID $_ /T /F | Out-Null }`;
  try {
    execFileSync("powershell.exe", ["-NoProfile", "-Command", script], { stdio: "ignore" });
  } catch {
    // Nothing was listening, or the process had already gone.
  }
}
