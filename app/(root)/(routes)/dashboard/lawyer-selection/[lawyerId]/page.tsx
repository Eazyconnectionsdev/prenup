"use client";

import { useParams } from "next/navigation";
import LawyerProfileView from "@/components/ila/LawyerProfileView";

export default function LawyerProfilePage() {
  const { lawyerId } = useParams<{ lawyerId: string }>();
  return <LawyerProfileView lawyerId={lawyerId} />;
}
