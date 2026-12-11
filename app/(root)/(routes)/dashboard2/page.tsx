"use client";

// The full agreement chooser: all three services (Prenuptial, Postnuptial,
// Cohabitation) on today's service selector, with its ceremony-date check,
// Agreement Summary and payment step. Reached by typing /dashboard2; the
// normal flow (/dashboard/service-selector) still offers the prenup only.
import ServiceSelector from "../dashboard/service-selector/page";
import { ALL_SERVICES } from "@/lib/agreementTypes";

export default function Dashboard2Page() {
  return <ServiceSelector enabledServices={ALL_SERVICES} />;
}
