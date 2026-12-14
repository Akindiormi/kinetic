import { readdirSync } from "node:fs";
import { join } from "node:path";

const migrationsDirectory = join(process.cwd(), "supabase", "migrations");
const migrationFiles = readdirSync(migrationsDirectory)
  .filter((file) => file.endsWith(".sql"))
  .sort();

const versions = new Map();
for (const file of migrationFiles) {
  const match = /^(\d{12})_/.exec(file);
  if (!match) {
    console.error(`Invalid migration filename (expected 12-digit version prefix): ${file}`);
    process.exitCode = 1;
    continue;
  }

  const files = versions.get(match[1]) ?? [];
  files.push(file);
  versions.set(match[1], files);
}

for (const [version, files] of versions) {
  if (files.length < 2) continue;
  console.error(`Duplicate Supabase migration version ${version}: ${[...files].sort().join(", ")}`);
  process.exitCode = 1;
}

if (process.exitCode) {
  console.error("Supabase migration version validation failed.");
} else {
  console.log("Supabase migration version validation passed.");
}
