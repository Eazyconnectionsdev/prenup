import OnboardingGate from "@/components/onboarding/OnboardingGate";
import Sidebar from "@/components/Layout/Sidebar";
import TopBar from "@/components/Layout/TopBar";
import EditingPartnerBanner from "@/components/Layout/EditingPartnerBanner";
import ReadOnlyReviewBanner from "@/components/Layout/ReadOnlyReviewBanner";

export default function MainLayouyt({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Sidebar>
      {/* <OnboardingGate /> */}
      <TopBar />
      <EditingPartnerBanner />
      <ReadOnlyReviewBanner />
      <div className="h-full">{children}</div>
    </Sidebar>
  );
}
