// Creates .env.local with a random first-admin password (never overwrites).
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

if (existsSync(".env.local")) {
  console.log(".env.local already exists - nothing changed.");
} else {
  const password = "Ao-" + randomBytes(9).toString("base64url") + "7";
  const env = readFileSync(".env.example", "utf8").replace(/^ADMIN_PASSWORD=.*$/m, `ADMIN_PASSWORD=${password}`);
  writeFileSync(".env.local", env);
  console.log("\nCreated .env.local\n");
  console.log("  Admin sign-in : http://localhost:3000/admin/login");
  console.log("  Mobile number : 9000000000");
  console.log(`  Password      : ${password}\n`);
  console.log("Change this password in Admin > Settings after your first sign-in.\n");
}
