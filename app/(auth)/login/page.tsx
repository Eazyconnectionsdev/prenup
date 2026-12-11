"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/store/store";
import { GoogleAuth, LoginUser, resendOtp } from "@/store/asyncThunk/authThunk";
import { toast } from "react-toastify";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import AuthInput from "@/components/auth/AuthInput";
import AuthHeader from "@/components/auth/AuthHeader";
import FormAlert from "@/components/auth/FormAlert";
import { loginSchema, type LoginFormValues } from "@/lib/validations/auth";
import { getErrorMessage } from "@/lib/getErrorMessage";
import { resetLoading, setUserProfileData } from "@/store/slices/authSlice";
import GoogleAuthButton, { googleSignInEnabled } from "@/components/auth/GoogleAuthButton";


// Said once per page load, however often the effect below is run.
let sessionNoticeShown = false;

// Where to go after signing in, if the middleware sent us here from a page
// (e.g. an emailed partner invitation). Same-site paths only.
function callbackTarget(): string | null {
  const raw = new URLSearchParams(window.location.search).get("callbackUrl");
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) {
    return null;
  }
  if (raw === "/login" || raw.startsWith("/login?")) return null;
  return raw;
}

// Each role's home after signing in.
function homeFor(role?: string): string {
  if (role === "case_manager") return "/cm";
  if (role === "admin") return "/admin";
  if (role === "lawyer") return "/lawyer";
  return "/dashboard";
}

export default function LoginPageStatic() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleNoAccount, setGoogleNoAccount] = useState(false);

  useEffect(() => {
    dispatch(resetLoading());
    setIsSubmitting(false);
  }, [dispatch]);

  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    clearErrors,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    // Re-validate as the user types so the red message clears itself.
    mode: "onTouched",
    defaultValues: { email: "", password: "" },
  });

  // Arriving here because the session was dropped, rather than by choice.
  // Read off the address bar rather than through useSearchParams, which would
  // need a Suspense boundary around the whole form.
  useEffect(() => {
    if (sessionNoticeShown) return;

    const params = new URLSearchParams(window.location.search);
    if (!params.has("sessionExpired")) return;

    sessionNoticeShown = true;

    // On the next tick, and without a cleanup to cancel it: the container
    // that draws toasts mounts along with this page and drops anything
    // raised before it is registered, and in development the effect is run
    // twice, which would otherwise take the notice back before it appeared.
    window.setTimeout(
      () => toast.info("Your session has ended. Please sign in again."),
      0,
    );

    // Drop the flag, so a refresh does not say it a second time.
    params.delete("sessionExpired");
    const rest = params.toString();
    window.history.replaceState(null, "", rest ? `/login?${rest}` : "/login");
  }, []);

  const onSubmit = async (values: LoginFormValues) => {
    clearErrors("root");
    setIsSubmitting(true);
    try {
      const result: any = await dispatch(LoginUser(values)).unwrap();
      toast.success("Signed in successfully");
      window.location.assign(callbackTarget() || homeFor(result?.user?.role));
    } catch (error) {
      setIsSubmitting(false);
      const message = getErrorMessage(
        error,
        "Unable to sign in. Please try again.",
      );

      // Unverified accounts are sent to the OTP screen with a fresh code.
      if (/not verified/i.test(message)) {
        dispatch(
          setUserProfileData({ email: values.email.trim().toLowerCase() }),
        );
        dispatch(resendOtp(values.email.trim().toLowerCase()));
        toast.info("Please verify your email. We've sent you a new code.");
        router.push("/email-verification");
        return;
      }

      // Attach the server's complaint to the field it is about; anything
      // else becomes a form-level banner.
      if (/credential|password/i.test(message)) {
        setError("password", { type: "server", message });
        setFocus("password");
        return;
      }
      if (/email/i.test(message)) {
        setError("email", { type: "server", message });
        setFocus("email");
        return;
      }
      setError("root", { type: "server", message });
    }
  };

  // "Sign in with Google": Google's popup returned an ID token.
  const onGoogle = async (credential: string) => {
    clearErrors("root");
    setGoogleNoAccount(false);
    setGoogleBusy(true);
    try {
      const result: any = await dispatch(GoogleAuth({ credential, mode: "signin" })).unwrap();
      toast.success("Signed in successfully");
      window.location.assign(callbackTarget() || homeFor(result?.user?.role));
    } catch (error) {
      setGoogleBusy(false);
      const message = getErrorMessage(error, "Google sign-in failed. Please try again.");
      if (/no account uses this google email/i.test(message)) setGoogleNoAccount(true);
      setError("root", { type: "server", message });
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <AuthHeader />

      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-8">
        <div className="w-full max-w-[420px]">
          <h3 className="text-[24px] sm:text-[28px] text-[#495060] font-medium text-center mb-5">
            Welcome Back!
          </h3>

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            {googleSignInEnabled && (
              <>
                <div className="mt-4">
                  <GoogleAuthButton text="signin_with" onCredential={onGoogle} busy={googleBusy} />
                </div>

                {/* Divider */}
                <div className="flex items-center px-3 my-6">
                  <span className="flex-1 border-b border-[#b8bcc0]" />
                  <span className="mx-5 text-[10px] text-gray-500">Or sign in with your email</span>
                  <span className="flex-1 border-b border-[#b8bcc0]" />
                </div>
              </>
            )}

            <FormAlert message={errors.root?.message} />
            {googleNoAccount && (
              <p className="mt-2 text-[12px] text-[#495060]">
                New here?{" "}
                <Link className="text-[#6a69ff] font-medium" href="/register">
                  Create an account
                </Link>{" "}
                and choose &quot;Sign up with Google&quot;.
              </p>
            )}

            {/* Email */}
            <div className="mt-4">
              <AuthInput
                label="Email"
                type="email"
                autoComplete="email"
                placeholder="Enter your Work email"
                error={errors.email}
                {...register("email")}
              />
            </div>

            {/* Password */}
            <div className="mt-4">
              <AuthInput
                label="Password"
                password
                autoComplete="current-password"
                placeholder="Password"
                error={errors.password}
                {...register("password")}
              />
            </div>

            {/* Forgot password */}
            <div className="flex justify-end my-4">
              <Link
                href="/forgot-password"
                className="text-[12px] text-[#6a69ff] hover:underline"
              >
                Forgot Password?
              </Link>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full px-6 py-2 mt-4 disabled:bg-[#6a69ff]/50 bg-[#6a69ff] text-white text-[14px] rounded transition-colors hover:bg-[#5958e6]"
            >
              {isSubmitting ? <span>Please wait...</span> : "Sign In"}
            </button>

            {/* Sign up link */}
            <div className="mt-5 text-[12px] text-[#495060]">
              Need an account?{" "}
              <Link className="text-[#6a69ff]" href="/register">
                Create an account for free
              </Link>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
