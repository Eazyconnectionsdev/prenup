// The earlier agreement-selection flow (three services on one screen, pick a
// sub-option, then pay), kept reachable at /dashboard2 by typing the URL.
// Nothing links here and the main /dashboard is unchanged. It is the same page
// as /onboarding, which end users cannot open directly; Stripe returns here
// after payment.
export { default } from "../../../(auth)/onboarding/page";
