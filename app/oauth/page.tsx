"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  accountt,
  getOrCreateGoogleUser,
} from "../lib/appwrite";

import { useGlobalContext } from "../context/globalprovider";

export default function OAuthPage() {
  const router = useRouter();

  const { setUser, setIsLogged } = useGlobalContext();

  useEffect(() => {
    const handleOAuth = async () => {
      try {
        // Confirm Appwrite authentication
        await accountt.get();

        // Retrieve or create database user
        const user = await getOrCreateGoogleUser();

        if (!user) {
          throw new Error("Unable to retrieve or create user");
        }

        // Update global context
        setUser(user);
        setIsLogged(true);

        // Navigate to dashboard
        router.replace("/dashboard");

      } catch (error) {
        console.error("Google authentication error:", error);
        router.replace("/?error=google-auth");
      }
    };

    handleOAuth();
  }, [router, setUser, setIsLogged]);

  return (
    <div className="min-h-screen bg-[#080B09] flex items-center justify-center">
      <p className="text-white">
        Completing Google sign-in...
      </p>
    </div>
  );
}