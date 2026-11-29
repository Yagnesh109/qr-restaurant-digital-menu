if (typeof process.loadEnvFile === "function") {
  try {
    process.loadEnvFile();
  } catch {}
}

import { ensureSeeded } from "./seed";

async function main() {
  console.log("Database target:", process.env.DATABASE_URL ? "Postgres (Supabase)" : "SQLite");
  console.log("Seeding database...");
  await ensureSeeded();
  console.log("Seeding completed successfully!");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seeding failed:", err);
    process.exit(1);
  });
