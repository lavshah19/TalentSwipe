"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { FullPageSpinner } from "@/components/ui/FullPageSpinner";
import { paths } from "@/utils/path";
import { useCandidateProfile } from "../api/candidate.api";
import { EXPERIENCE_LEVEL_LABELS } from "../constant/profileOptions";
import { formatMonth } from "../utils/formatMonth";
import { BasicsForm } from "./BasicsForm";

// The confirmed profile as recruiters will see it, plus preferences and "upload a newer resume".
export function ProfileView() {
  const { data: profile } = useCandidateProfile();
  if (!profile) return <FullPageSpinner />;

  const facts = [
    profile.location,
    profile.experienceLevel && EXPERIENCE_LEVEL_LABELS[profile.experienceLevel],
    profile.yearsOfExperience !== null && `${profile.yearsOfExperience} yrs experience`,
  ].filter(Boolean);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6 md:py-10">
      <Card>
        <h1 className="text-2xl font-bold text-slate-900">{profile.headline ?? "Your profile"}</h1>
        {facts.length > 0 && <p className="mt-1 text-slate-500">{facts.join(" · ")}</p>}
        {profile.summary && <p className="mt-4 whitespace-pre-line text-slate-700">{profile.summary}</p>}
      </Card>

      <Card title="Skills">
        <ul className="flex flex-wrap gap-2">
          {profile.skills.map((s) => (
            <li key={s.id} className="rounded-full bg-violet-50 px-3 py-1 text-sm text-violet-800">
              {s.name}
            </li>
          ))}
        </ul>
      </Card>

      {profile.experiences.length > 0 && (
        <Card title="Work experience">
          <Timeline
            items={profile.experiences.map((e) => ({
              id: e.id,
              title: `${e.title} · ${e.company}`,
              meta: `${formatMonth(e.startDate)} – ${formatMonth(e.endDate, "Present")}${e.location ? ` · ${e.location}` : ""}`,
              body: e.description,
            }))}
          />
        </Card>
      )}

      {profile.educations.length > 0 && (
        <Card title="Education">
          <Timeline
            items={profile.educations.map((e) => ({
              id: e.id,
              title: e.institution,
              meta: [[e.degree, e.fieldOfStudy].filter(Boolean).join(", "), formatMonth(e.endDate)]
                .filter(Boolean)
                .join(" · "),
              body: e.grade && `Grade: ${e.grade}`,
            }))}
          />
        </Card>
      )}

      <Card title="Resume">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-slate-600">{profile.activeResume?.fileName ?? "No resume yet"}</p>
          <Link
            href={paths.candidate.onboarding.getHref()}
            className="flex h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 font-semibold text-slate-700 hover:bg-slate-50"
          >
            Upload a newer resume
          </Link>
        </div>
      </Card>

      <Card title="Preferences">
        <BasicsForm profile={profile} submitLabel="Save preferences" />
      </Card>
    </div>
  );
}

function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm">
      {title && <h2 className="mb-3 font-semibold text-slate-900">{title}</h2>}
      {children}
    </section>
  );
}

function Timeline({ items }: { items: { id: string; title: string; meta: string; body: string | null }[] }) {
  return (
    <ul className="flex flex-col gap-4">
      {items.map((i) => (
        <li key={i.id}>
          <p className="font-medium text-slate-900">{i.title}</p>
          {i.meta && <p className="text-sm text-slate-500">{i.meta}</p>}
          {i.body && <p className="mt-1 text-sm whitespace-pre-line text-slate-700">{i.body}</p>}
        </li>
      ))}
    </ul>
  );
}
