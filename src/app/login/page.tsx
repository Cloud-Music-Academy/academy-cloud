import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="text-3xl">🎹</div>
          <h1 className="mt-2 text-xl font-semibold">MusicAcademy Cloud</h1>
          <p className="mt-1 text-sm text-zinc-500">Students, classes and fees — in one place.</p>
        </div>
        <div className="card">
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
