import type { Metadata } from "next";
import { OnboardingFlow } from "@/modules/candidate/components/OnboardingFlow";

export const metadata: Metadata = { title: "Set up your profile" };

export default function OnboardingPage() {
  return <OnboardingFlow />;
}
