import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { AppMobileNavigation } from "@/components/navigation/app-mobile-navigation";

export default function SiteLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader />
      <div className="flex-1">{children}</div>
      <SiteFooter />
      <AppMobileNavigation />
    </div>
  );
}
