/**
 * One made-up admin for a dev copy of the HRIS, so someone can log in. The real
 * seed (seed.ts) holds real people's records and must not run on dev.
 *
 *   HRIS_DEV_EMAIL=... HRIS_DEV_PASSWORD=... npx tsx src/seedDev.ts
 *
 * Refuses to run on a database that already has people, so it cannot add an
 * admin to the live one.
 */
import { prisma } from "./db.js";
import { MIN_PASSWORD_LENGTH } from "./auth.js";
import { DEFAULT_POLICY } from "./policy.js";
import { syncRolePermissions } from "./rbac.js";
import { hashPassword, id, nowIso } from "./util.js";

async function main() {
  const email = process.env.HRIS_DEV_EMAIL?.trim().toLowerCase();
  const password = process.env.HRIS_DEV_PASSWORD ?? "";
  if (!email || password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Set HRIS_DEV_EMAIL, and HRIS_DEV_PASSWORD to at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if ((await prisma.person.count()) > 0) {
    console.log("This database already has people; nothing to do.");
    return;
  }

  await syncRolePermissions();
  const roles = await prisma.role.findMany({ where: { key: { in: ["system_admin", "director"] } }, select: { id: true } });
  if (roles.length !== 2) throw new Error("The admin and director roles are missing.");

  const personId = id("p");
  await prisma.$transaction([
    prisma.person.create({
      data: {
        id: personId,
        full_name: "Dev Admin",
        email,
        password_hash: hashPassword(password),
        is_director: 1,
        created_at: nowIso(),
      },
    }),
    prisma.personRole.createMany({ data: roles.map((r) => ({ person_id: personId, role_id: r.id })) }),
    prisma.policyVersion.create({
      data: {
        id: id("pol"),
        version: 1,
        label: "Default policy",
        body_json: JSON.stringify(DEFAULT_POLICY),
        active: 1,
        mutable_notes: "",
        created_by: personId,
        created_at: nowIso(),
      },
    }),
  ]);
  console.log("Created the dev admin.");
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
