import { execSync } from "node:child_process";
import { resolve } from "node:path";
import { existsSync } from "node:fs";

const specPath = resolve(process.cwd(), "../kybern-api/api/openapi.yaml");
const outputPath = resolve(process.cwd(), "src/lib/api/schema.ts");

if (!existsSync(specPath)) {
  console.error(`❌ OpenAPI specification file not found at ${specPath}`);
  process.exit(1);
}

console.log(`⚡ Generating API types from ${specPath} -> ${outputPath}...`);
try {
  execSync(`pnpm exec openapi-typescript "${specPath}" -o "${outputPath}"`, {
    stdio: "inherit",
  });
  console.log("✅ OpenAPI types successfully generated.");
} catch (error) {
  console.error("❌ Failed to generate API types:", error);
  process.exit(1);
}
