"use client";

import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, type Auth } from "firebase/auth";

export interface PublicFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

let cachedAuth: Auth | null = null;
let initPromise: Promise<Auth> | null = null;

export async function getClientAuth(): Promise<Auth> {
  if (cachedAuth) return cachedAuth;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const res = await fetch("/api/auth/config", { cache: "no-store" });
    const data = await res.json();
    if (!res.ok || !data?.config?.apiKey) {
      throw new Error(
        data?.error || "Configuração do Firebase Auth indisponível."
      );
    }
    const rawConfig: PublicFirebaseConfig = data.config;
    const isHttpsProd =
      typeof window !== "undefined" &&
      window.location.protocol === "https:" &&
      !window.location.hostname.includes("localhost");
    const config: PublicFirebaseConfig = {
      ...rawConfig,
      authDomain: isHttpsProd ? window.location.host : rawConfig.authDomain,
    };
    const app: FirebaseApp =
      getApps().length > 0 ? getApp() : initializeApp(config);
    cachedAuth = getAuth(app);
    return cachedAuth;
  })();

  return initPromise;
}

export function createGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return provider;
}

export function createGoogleDriveProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.addScope("https://www.googleapis.com/auth/drive.file");
  provider.setCustomParameters({ prompt: "consent" });
  return provider;
}
