import { Suspense } from "react";
import LoginForm from "./LoginForm";

export default function LoginPage() {
  return (
    <div className="login-wrap">
      <div className="card login-card">
        <h1>SkillSwap Admin</h1>
        <p className="lead">
          Sign in with your admin account. Only accounts listed in the
          admin allowlist can use this dashboard.
        </p>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
