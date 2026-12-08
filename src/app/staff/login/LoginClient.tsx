"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { staffLogin } from "@/app/actions/auth";
import { AurelmontCrestMark } from "@/components/brand/AurelmontCrest";
import {
  BrandAlert,
  BrandButton,
  BrandInput,
  BrandSurface,
} from "@/components/ui/BrandPrimitives";
import { AURELMONT_BRAND } from "@/lib/brand";

export default function LoginClient() {
  const [state, formAction, isPending] = useActionState(staffLogin, null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="aurelmont-theme min-h-screen flex items-center justify-center bg-[#F7F4EE] text-[#1E1D1B] px-5 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-3">
          <Link href="/" className="inline-flex flex-col items-center gap-3">
            <AurelmontCrestMark size={52} />
            <div>
              <span className="font-serif text-2xl tracking-[0.14em] uppercase text-[#1E1D1B] block">
                {AURELMONT_BRAND.name}
              </span>
              <span className="text-[10px] uppercase tracking-[0.2em] text-[#745A36] font-medium block mt-0.5">
                Operations &amp; Management Portal
              </span>
            </div>
          </Link>
          <p className="text-xs text-[#5C574F]">
            Sign in with your staff credentials to access role-specific
            operations.
          </p>
        </div>

        <BrandSurface tone="stone" className="p-7 sm:p-8">
          <form action={formAction} className="space-y-4">
            {state?.error && (
              <BrandAlert tone="error" title="Authentication Failed">
                {state.error}
              </BrandAlert>
            )}

            <BrandInput
              id="username"
              name="username"
              type="text"
              label="Staff Username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. manager, receptionist, housekeeper"
            />

            <div className="relative">
              <BrandInput
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                label="Password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="pr-16"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 bottom-2.5 text-xs font-medium text-[#745A36] hover:text-[#1E1D1B] focus:outline-none"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            <BrandButton
              type="submit"
              variant="primary"
              size="lg"
              loading={isPending}
              className="w-full mt-2"
            >
              Access Operations Portal
            </BrandButton>
          </form>
        </BrandSurface>

        <div className="text-center">
          <Link
            href="/"
            className="text-xs text-[#5C574F] hover:text-[#14213D] underline underline-offset-4"
          >
            ← Return to Guest Portal
          </Link>
        </div>
      </div>
    </div>
  );
}
