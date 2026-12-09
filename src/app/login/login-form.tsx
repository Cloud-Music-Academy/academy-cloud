"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/form";
import { signIn, signUp } from "./actions";

export function LoginForm() {
  const [mode, setMode] = useState<"in" | "up">("in");
  return (
    <div>
      <ActionForm key={mode} action={mode === "in" ? signIn : signUp} className="space-y-4">
        <label className="block">
          <span className="label">Email</span>
          <input className="input" type="email" name="email" autoComplete="email" required />
        </label>
        <label className="block">
          <span className="label">Password</span>
          <input
            className="input"
            type="password"
            name="password"
            minLength={8}
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            required
          />
        </label>
        <SubmitButton className="btn btn-primary w-full" pendingText="Please wait…">
          {mode === "in" ? "Sign in" : "Create account"}
        </SubmitButton>
      </ActionForm>
      <p className="mt-4 text-center text-sm text-zinc-500">
        {mode === "in" ? "New academy?" : "Already have an account?"}{" "}
        <button type="button" className="link" onClick={() => setMode(mode === "in" ? "up" : "in")}>
          {mode === "in" ? "Create an account" : "Sign in"}
        </button>
      </p>
    </div>
  );
}
