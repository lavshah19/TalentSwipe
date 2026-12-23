"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { FullPageSpinner } from "@/components/ui/FullPageSpinner";
import { RequireAuth } from "@/modules/auth/components/Guards";
import { useRoleHome } from "@/modules/auth/hooks/useRoleHome";

// Login and register land here; it forwards everyone to their role's home.
export default function HomePage() {
  const home = useRoleHome();
  const router = useRouter();

  useEffect(() => {
    if (home) router.replace(home);
  }, [home, router]);

  return (
    <RequireAuth>
      <FullPageSpinner />
    </RequireAuth>
  );
}
