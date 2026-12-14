import { readdirSync } from "node:fs";
import { join } from "node:path";

const migrationsDirectory = join(process.cwd(), "supabase", "migrations");
const migrationFiles = readdirSync(migrationsDirectory)
  .filter((file) => file.endsWith(".sql"))
  .sort();

const versions = new Map();
for (const file of migrationFiles) {
  const match = /^(\d{14})_/.exec(file);
  if (!match) {
    console.error(`Invalid migration filename (expected 14-digit version prefix): ${file}`);
    process.exitCode = 1;
    continue;
  }

  const files = versions.get(match[1]) ?? [];
  files.push(file);
  versions.set(match[1], files);
}

// This historical collision is deliberately allowlisted until the remote
// Supabase migration history is inspected. Do not apply either migration to a
// linked project until the collision has been reconciled with that history.
const knownUnresolvedCollisions = new Map([
  [
    "202612130022",
    [
      "202612130022_member_directory_read_access.sql",
      "202612130022_stripe_connect_accounts.sql",
    ],
  ],
]);

for (const [version, files] of versions) {
  if (files.length < 2) continue;

  const allowed = knownUnresolvedCollisions.get(version);
  const actual = [...files].sort();
  if (allowed && JSON.stringify(actual) === JSON.stringify([...allowed].sort())) {
    console.warn(
      `::warning::Known unresolved Supabase migration collision ${version}: ${actual.join(", ")}. Reconcile against remote migration history before applying migrations.`,
    );
    continue;
  }

  console.error(`Duplicate Supabase migration version ${version}: ${actual.join(", ")}`);
  process.exitCode = 1;
}

if (process.exitCode) {
  console.error("Supabase migration version validation failed.");
} else {
  console.log("Supabase migration version validation passed (known collision is explicitly quarantined).");
}
