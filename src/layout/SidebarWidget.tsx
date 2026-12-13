import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { roleLabel } from "@/lib/permissions";
import { useTranslations } from "next-intl";

export default function SidebarWidget() {
  const t = useTranslations("sidebar.demoWidget");
  const { user } = useDemo();

  return (
    <div className="mt-auto rounded-2xl border border-white/10 bg-white/5 px-4 py-4">
      <h3 className="text-sm font-semibold text-white">{t("title")}</h3>
      <p className="mt-1 text-theme-xs text-cream-100/65">{t("text")}</p>
      {user && <p className="mt-2 text-theme-xs font-medium text-accent-300">Profil : {roleLabel(user.roleId)}</p>}
      <Link href="/administration/demo" className="mt-3 flex items-center justify-center rounded-full bg-accent-400 p-2.5 text-theme-sm font-medium text-brand-800 hover:bg-accent-300">
        {t("cta")}
      </Link>
    </div>
  );
}
