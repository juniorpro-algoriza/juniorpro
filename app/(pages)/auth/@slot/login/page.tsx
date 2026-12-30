"use client";
import { LoginForm, SignUpLink } from "../../_components";

const LoginSlot = () => {
  return (
    <div className="space-y-6 w-full">
      <LoginForm />
      <SignUpLink />
    </div>
  );
};

export default LoginSlot;
