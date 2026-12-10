"use client";

/** Pied des documents imprimés : invitation à suivre le cabinet sur ses réseaux, avec ses contacts. */
import { useDemo } from "@/context/DemoStoreContext";
import { clinicContacts } from "@/lib/clinicContacts";
import type { SocialLinks } from "@/lib/types";

const LABELS: [keyof SocialLinks, string][] = [
  ["facebook", "Facebook"],
  ["instagram", "Instagram"],
  ["tiktok", "TikTok"],
  ["youtube", "YouTube"],
  ["linkedin", "LinkedIn"],
  ["whatsapp", "WhatsApp"],
  ["website", "Site"],
];

/** Réseaux renseignés, sous forme « Libellé : valeur ». */
export function socialList(s?: SocialLinks) {
  return LABELS.filter(([k]) => typeof s?.[k] === "string" && (s[k] as string).trim()).map(([k, l]) => ({ key: k, label: l, value: (s![k] as string).trim().replace(/^https?:\/\/(www\.)?/, "") }));
}

export default function FollowUs({ className = "" }: { className?: string }) {
  const { db, establishment } = useDemo();
  const s = db.settings.social;
  const list = socialList(s);
  if (!s?.onDocuments || (!list.length && !s.invite?.trim())) return null;
  const cc = clinicContacts(db, establishment);
  return (
    <div className={`mt-4 rounded-lg border border-gray-300 px-3 py-2 text-center text-[10.5px] text-gray-700 ${className}`}>
      {s.invite?.trim() && <p className="font-semibold">{s.invite.trim()}</p>}
      {list.length > 0 && <p>{list.map((x) => `${x.label} : ${x.value}`).join("  ·  ")}</p>}
      <p className="text-gray-500">{[cc.phone, cc.email].filter(Boolean).join(" · ")}</p>
    </div>
  );
}
