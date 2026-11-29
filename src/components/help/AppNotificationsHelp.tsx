"use client";

import { IosInstallSteps } from "@/components/pwa/PwaMenuItems";
import { Link } from "@/i18n/navigation";
import type { ReactNode } from "react";

/** Aide : installer Cliva comme une application et recevoir les notifications. */
export default function AppNotificationsHelp() {
  return (
    <section aria-labelledby="help-app-notifs" className="rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva sm:p-5 dark:border-gray-800 dark:bg-white/3">
      <h3 id="help-app-notifs" className="mb-3 text-base font-semibold text-gray-800 dark:text-white/90">Application et notifications</h3>
      <div className="divide-y divide-gray-100 dark:divide-gray-800">
        <Item title="Installer Cliva sur un téléphone ou un ordinateur">
          <p><strong>Android, Chrome ou Edge sur PC :</strong> menu profil (en haut à droite) → <strong>Installer l&apos;application</strong>. Cliva s&apos;ouvre ensuite depuis son icône, en plein écran.</p>
          <p><strong>iPhone / iPad :</strong> l&apos;installation se fait depuis Safari :</p>
          <IosInstallSteps />
        </Item>
        <Item title="Notifications dans l'application (fenêtre et son)">
          <p>À chaque nouvelle notification, une fenêtre s&apos;affiche en haut à droite avec un son court. Dans <Link href="/profil#notifications" className="font-medium text-brand-600 hover:underline dark:text-brand-400">Mon profil → Notifications</Link>, chacun choisit : son oui/non, volume, et les types reçus (rendez-vous, avals, stock, prophylaxie, tâches, autres).</p>
        </Item>
        <Item title="Notifications push (Cliva fermée)">
          <p>Menu profil → <strong>Activer les notifications push</strong>, sur chaque appareil (téléphone, ordinateur). Vous recevez alors, même application fermée : demandes de rendez-vous, avals demandés ou décidés, alertes de stock et de péremption, rappels de prophylaxie du jour, tâches assignées — uniquement ce que votre rôle a le droit de voir et les types que vous avez gardés.</p>
          <p><strong>Le son d&apos;une notification push suit les réglages du téléphone</strong> (ou de l&apos;ordinateur) : mode silencieux, « Ne pas déranger », sonnerie des notifications du navigateur ou de l&apos;application Cliva. Le réglage de volume de Cliva ne s&apos;applique qu&apos;à la fenêtre affichée quand l&apos;application est ouverte.</p>
          <p>Sur iPhone, le push fonctionne uniquement depuis Cliva installée sur l&apos;écran d&apos;accueil (iOS 16.4 ou plus récent).</p>
          <p>Pour arrêter : menu profil → <strong>Désactiver les notifications push</strong> (sur cet appareil seulement).</p>
        </Item>
      </div>
    </section>
  );
}

function Item({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group py-2">
      <summary className="cursor-pointer list-none py-1 text-sm font-medium text-gray-800 marker:hidden dark:text-white/90">
        <span className="me-2 inline-block transition group-open:rotate-90 rtl:-scale-x-100" aria-hidden>›</span>
        {title}
      </summary>
      <div className="space-y-2 ps-5 pt-1 text-theme-sm text-gray-600 dark:text-gray-400">{children}</div>
    </details>
  );
}
