import { redirect } from "next/navigation";

export default function Home() {
  redirect("/feed"); // feed sends you to /login if not signed in
}
