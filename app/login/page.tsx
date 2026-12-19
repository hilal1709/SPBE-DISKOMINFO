import { Suspense } from "react";
import { periodOptions } from "@/lib/probis/periods";
import LoginForm from "./login-form";

export default function Login() {
  return <Suspense fallback={null}><LoginPage /></Suspense>;
}

async function LoginPage() {
  return <LoginForm periods={await periodOptions()} demo={process.env.NODE_ENV !== "production" && !process.env.DATABASE_URL} />;
}
