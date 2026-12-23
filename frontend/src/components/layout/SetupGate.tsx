"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { FullPageSpinner } from "@/components/ui/FullPageSpinner";
import { ServerUnreachable } from "@/components/ui/ServerUnreachable";

interface SetupGateProps {
  // undefined while loading (or not applicable: then it just keeps waiting, hidden)
  done: boolean | undefined;
  error: Error | null;
  onRetry: () => void;
  // the only page reachable until setup is done
  setupPath: string;
  // where the setup page sends you once done; leave out to keep the setup page reachable
  // (candidates reuse onboarding to upload a newer resume)
  donePath?: string;
  children: ReactNode;
}

// "Finish setting up first": recruiters need a company, candidates a confirmed profile.
// Renders the page `hidden` until it's in the right place (same reason as RequireAuth).
export function SetupGate({ done, error, onRetry, setupPath, donePath, children }: SetupGateProps) {
  const router = useRouter();
  const onSetup = usePathname() === setupPath;
  const target = done === false && !onSetup ? setupPath : done && onSetup ? donePath : undefined;

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  if (error) return <ServerUnreachable onRetry={onRetry} />;
  const ready = done !== undefined && !target;
  return (
    <>
      {!ready && <FullPageSpinner />}
      <div hidden={!ready} className="contents">
        {children}
      </div>
    </>
  );
}
