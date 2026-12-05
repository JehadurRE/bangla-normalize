import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

execSync("tsc -p tsconfig.esm.json", { stdio: "inherit" });
execSync("tsc -p tsconfig.cjs.json", { stdio: "inherit" });
mkdirSync("dist/cjs", { recursive: true });
writeFileSync("dist/cjs/package.json", JSON.stringify({ type: "commonjs" }) + "\n");
