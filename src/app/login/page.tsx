import type { Metadata } from "next";
import { LoginForm } from "@/components/LoginForm";
import { AuthFrame } from "@/components/AuthFrame";
import Link from "next/link";

export const metadata: Metadata = { title: "Sign in" };
export default function Login() {
  return (
    <AuthFrame title="Farmer sign in" sub="Enter your mobile number and password.">
      <LoginForm endpoint="auth/login" next="/home" forgot />
      <p className="mt-4 text-center text-sm">
        New to Aqua Origin?{" "}
        <Link href="/register" className="font-bold text-sea">Create account</Link>
      </p>
    </AuthFrame>
  );
}
