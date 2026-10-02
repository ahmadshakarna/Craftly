import { useSignIn } from "@clerk/expo";
import { useEffect, useRef, useState } from "react";
import { normalizeDigits } from "@/domain/local-digits";
import { authCopy } from "./copy";

/** Own the SMS lifecycle separately from layout. Phone sign-in requires an existing account. */
export function usePhoneSignIn(
  copy: (typeof authCopy)["en"] | (typeof authCopy)["ar"],
) {
  const { signIn, fetchStatus } = useSignIn();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [verificationStep, setVerificationStep] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const loading = busy || fetchStatus === "fetching";

  // This countdown is UX only; Clerk enforces rate limiting on the server.
  useEffect(() => {
    if (!resendSeconds) return;
    const timer = setTimeout(
      () => setResendSeconds((seconds) => Math.max(0, seconds - 1)),
      1000,
    );
    return () => clearTimeout(timer);
  }, [resendSeconds]);

  async function sendCode(resend = false) {
    if (loading || lock.current || (resend && resendSeconds > 0)) return;
    const normalized = normalizeDigits(phone).replace(/[\s()-]/g, "");
    if (!/^\+[1-9]\d{7,14}$/.test(normalized)) {
      setError(copy.phoneError);
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      if (!resend) {
        const result = await signIn.create({ identifier: normalized });
        if (result.error) {
          setError(copy.loginError);
          return;
        }
      }
      const result = await signIn.phoneCode.sendCode({
        phoneNumber: normalized,
      });
      if (result.error) {
        setError(copy.sendError);
        return;
      }
      setPhone(normalized);
      setCode("");
      setVerificationStep(true);
      setResendSeconds(60);
    } catch {
      setError(copy.genericError);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function verifyCode() {
    if (loading || lock.current) return;
    if (!/^\d{6}$/.test(code)) {
      setError(copy.codeError);
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await signIn.phoneCode.verifyCode({ code });
      if (result.error) {
        setError(copy.verifyError);
        return;
      }
      if (signIn.status !== "complete") {
        setError(copy.incomplete);
        return;
      }
      const finalized = await signIn.finalize();
      if (finalized?.error) {
        setError(copy.genericError);
        return;
      }
      // Protected navigation chooses onboarding or home after the session updates.
    } catch {
      setError(copy.genericError);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  /** Discard the old OTP when the user changes their identifier. */
  function reset() {
    if (loading || lock.current) return;
    signIn.reset();
    setVerificationStep(false);
    setCode("");
    setError("");
    setResendSeconds(0);
  }
  return {
    phone,
    setPhone,
    code,
    setCode,
    verificationStep,
    error,
    loading,
    resendSeconds,
    sendCode,
    verifyCode,
    reset,
  };
}
