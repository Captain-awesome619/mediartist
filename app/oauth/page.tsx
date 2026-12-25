"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { accountt, getOrCreateGoogleUser } from "../lib/appwrite";
import { useGlobalContext } from "../context/globalprovider";

async function getAccountWithRetry(retries = 2, delayMs = 300) {
  let lastError: any;
  for (let i = 0; i <= retries; i++) {
    try {
      return await accountt.get();
    } catch (err) {
      lastError = err;
      if (i < retries) {
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  }
  throw lastError;
}

export default function OAuthPage() {
  const router = useRouter();
  const { setUser, setIsLogged } = useGlobalContext();
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    const handleOAuth = async () => {
      let currentAccount;
      try {
        currentAccount = await getAccountWithRetry();
      } catch (error: any) {
        console.error("OAuth session check failed:", error?.code, error?.message);
        router.replace(`/?error=google-session&code=${error?.code ?? "unknown"}`);
        return;
      }

      try {
        const user = await getOrCreateGoogleUser(currentAccount);
        setUser(user);
        setIsLogged(true);
        router.replace("/dashboard");
      } catch (error: any) {
        console.error("Google user creation failed:", error?.code, error?.message);
        router.replace(`/?error=google-profile&code=${error?.code ?? "unknown"}`);
      }
    };

    handleOAuth();
  }, [router, setUser, setIsLogged]);

  return (
    <div className="min-h-screen bg-[#080B09] flex items-center justify-center">
      <p className="text-white">Completing Google sign-in...</p>
    </div>
  );
}