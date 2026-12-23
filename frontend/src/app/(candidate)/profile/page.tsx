import type { Metadata } from "next";
import { ProfileView } from "@/modules/candidate/components/ProfileView";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return <ProfileView />;
}
