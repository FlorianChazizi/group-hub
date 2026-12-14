"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { startSession, endSession, requireUser, today } from "@/lib/auth";
import { APP_COLORS } from "@/lib/testing";
import { sendToUser } from "@/lib/push";

/*
 * Form actions return `string` = an error message to show, or nothing = success.
 * The <ActionForm> component turns that into a toast.
 */
type FormResult = Promise<string | void>;

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const fail = (msg: string, mode: "login" | "signup" = "login"): never =>
  redirect(`/login?${mode === "signup" ? "mode=signup&" : ""}error=${encodeURIComponent(msg)}`);

// Every page shows testing data, so refresh them all after a change.
function refreshAll() {
  revalidatePath("/feed");
  revalidatePath("/me");
  revalidatePath("/members");
  revalidatePath("/profile");
}

/** "play.google.com/x" → "https://play.google.com/x"; null if not a valid link. */
function cleanUrl(raw: string) {
  let url = raw.trim();
  if (url && !/^https?:\/\//i.test(url)) url = "https://" + url;
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

const cleanColor = (c: string) => (APP_COLORS.includes(c) ? c : null);
// keep only the first visible character (one emoji, even multi-part ones like 👩‍💻)
const cleanEmoji = (e: string) => [...new Intl.Segmenter().segment(e)].slice(0, 1).map((s) => s.segment).join("") || null;

// ---------- auth ----------
export async function signup(form: FormData) {
  const name = text(form, "name").slice(0, 60);
  const email = text(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  const code = text(form, "code");

  if (code !== process.env.INVITE_CODE) fail("Wrong invite code", "signup");
  if (!name || !email.includes("@") || password.length < 6)
    fail("Fill every field, password needs 6+ characters", "signup");
  if (await db.user.findUnique({ where: { email } })) fail("Email already registered", "signup");

  const user = await db.user.create({
    data: { name, email, passwordHash: await bcrypt.hash(password, 10) },
  });
  await startSession(user.id);
  redirect("/feed");
}

export async function login(form: FormData) {
  const email = text(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");

  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash)))
    return fail("Wrong email or password");

  await startSession(user.id);
  redirect("/feed");
}

export async function logout() {
  await endSession();
  redirect("/login");
}

// ---------- profile ----------
export async function updateProfile(form: FormData): FormResult {
  const user = await requireUser();
  const name = text(form, "name").slice(0, 60);
  const playEmail = text(form, "playEmail").toLowerCase();
  if (!name) return "Name can't be empty";
  if (playEmail && !playEmail.includes("@")) return "That Play Store email doesn't look right";

  await db.user.update({
    where: { id: user.id },
    data: { name, playEmail: playEmail || null },
  });
  refreshAll();
}

export async function changePassword(form: FormData): FormResult {
  const user = await requireUser();
  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  if (next.length < 6) return "New password needs 6+ characters";

  const row = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await bcrypt.compare(current, row.passwordHash))) return "Current password is wrong";

  await db.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(next, 10) } });
}

// ---------- app testing ----------
/** Set "I used this app today" on or off. Idempotent, so fast double-taps are harmless. */
export async function setTested(projectId: string, tested: boolean) {
  const user = await requireUser();
  const project = await db.project.findUnique({ where: { id: projectId } });
  if (!project || project.userId === user.id) return; // not your own app

  const where = { projectId_userId_day: { projectId, userId: user.id, day: today() } };
  if (tested) {
    await db.appTest.upsert({ where, create: where.projectId_userId_day, update: {} });
  } else {
    await db.appTest.deleteMany({ where: where.projectId_userId_day });
  }
  refreshAll();
}

export async function sendFeedback(form: FormData): FormResult {
  const user = await requireUser();
  const projectId = text(form, "projectId");
  const content = text(form, "content").slice(0, 500);
  if (!content) return "Write something first";

  const project = await db.project.findUnique({ where: { id: projectId } });
  if (!project) return "App not found";
  if (project.userId === user.id) return "That's your own app";

  await db.feedback.create({ data: { projectId, userId: user.id, content, day: today() } });
  refreshAll();
}

// ---------- your apps ----------
export async function addProject(form: FormData): FormResult {
  const user = await requireUser();
  const name = text(form, "name").slice(0, 80);
  const url = cleanUrl(text(form, "url"));
  if (!name) return "Give your app a name";
  if (!url) return "That link doesn't look right";

  await db.project.create({
    data: {
      name,
      url,
      userId: user.id,
      color: cleanColor(text(form, "color")),
      emoji: cleanEmoji(text(form, "emoji")),
    },
  });
  refreshAll();
}

export async function updateProject(form: FormData): FormResult {
  const user = await requireUser();
  const id = text(form, "id");
  const name = text(form, "name").slice(0, 80);
  const url = cleanUrl(text(form, "url"));
  if (!name) return "Give your app a name";
  if (!url) return "That link doesn't look right";

  // updateMany + userId = you can only edit your own
  await db.project.updateMany({
    where: { id, userId: user.id },
    data: {
      name,
      url,
      color: cleanColor(text(form, "color")),
      emoji: cleanEmoji(text(form, "emoji")),
    },
  });
  refreshAll();
}

export async function setFocus(form: FormData): FormResult {
  const user = await requireUser();
  const focus = text(form, "focus").slice(0, 140);
  await db.project.updateMany({
    where: { id: text(form, "id"), userId: user.id },
    data: { focus: focus || null },
  });
  refreshAll();
}

export async function deleteProject(form: FormData): FormResult {
  const user = await requireUser();
  await db.project.deleteMany({ where: { id: text(form, "id"), userId: user.id } });
  refreshAll();
}

// ---------- push notifications ----------
export async function savePushSub(sub: { endpoint: string; keys: { p256dh: string; auth: string } }) {
  const user = await requireUser();
  await db.pushSub.upsert({
    where: { endpoint: sub.endpoint },
    create: { endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, userId: user.id },
    update: { p256dh: sub.keys.p256dh, auth: sub.keys.auth, userId: user.id },
  });
}

export async function removePushSub(endpoint: string) {
  const user = await requireUser();
  await db.pushSub.deleteMany({ where: { endpoint, userId: user.id } });
}

export async function sendTestPush() {
  const user = await requireUser();
  const sent = await sendToUser(user.id, {
    title: "Group Hub",
    body: "Notifications work! You'll get a daily reminder when apps are waiting.",
    url: "/feed",
  });
  return sent;
}
