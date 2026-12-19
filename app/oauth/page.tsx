// app/oauth/page.tsx
"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { accountt, getOrCreateGoogleUser } from "../lib/appwrite";
import { useGlobalContext } from "../context/globalprovider";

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
        currentAccount = await accountt.get();
      } catch (error: any) {
        console.error("OAuth session check failed:", error?.code, error?.message);
        router.replace("/?error=google-session");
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