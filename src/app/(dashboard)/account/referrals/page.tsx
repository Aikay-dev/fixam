import type { Metadata } from "next";
import { MemberReferralsPage } from "@/components/referrals/member-page";

export const metadata: Metadata = {
  title: "My referrals",
  robots: { index: false, follow: false },
};

export default async function Page(props: PageProps<"/account/referrals">) {
  const { page } = await props.searchParams;
  return <MemberReferralsPage page={page} path="/account/referrals" />;
}
