"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

function refresh() {
  revalidatePath("/admin");
  revalidatePath("/feed");
  revalidatePath("/me");
  revalidatePath("/members");
}

/** Make someone ADMIN or back to USER. You can't change your own role (no locking yourself out). */
export async function setRole(form: FormData): Promise<string | void> {
  const admin = await requireAdmin();
  const userId = String(form.get("userId") ?? "");
  const role = form.get("role") === "ADMIN" ? "ADMIN" : "USER";
  if (userId === admin.id) return "You can't change your own role";

  await db.user.update({ where: { id: userId }, data: { role } });
  refresh();
}

/** Remove a member. Their apps, tests, feedback and devices go with them (cascade). */
export async function deleteUser(form: FormData): Promise<string | void> {
  const admin = await requireAdmin();
  const userId = String(form.get("userId") ?? "");
  if (userId === admin.id) return "You can't remove yourself";

  await db.user.deleteMany({ where: { id: userId } });
  refresh();
}
