// Make an existing member an admin (or back to a normal user).
//
//   npm run make-admin -- you@example.com
//   npm run make-admin -- you@example.com --remove
//
// The person must have signed up first. Uses DATABASE_URL from .env.
import { PrismaClient } from "@prisma/client";

const [email, flag] = process.argv.slice(2);
if (!email) {
  console.error("Usage: npm run make-admin -- <email> [--remove]");
  process.exit(1);
}

const db = new PrismaClient();
const role = flag === "--remove" ? "USER" : "ADMIN";

try {
  const user = await db.user.update({
    where: { email: email.trim().toLowerCase() },
    data: { role },
    select: { name: true, email: true, role: true },
  });
  console.log(`✔ ${user.name} <${user.email}> is now ${user.role}`);
} catch {
  console.error(`✖ No member with the email "${email}". Sign up in the app first, then run this again.`);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
