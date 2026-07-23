import { LoginForm } from "@/components/LoginForm";

export default function LoginPage() {
  return (
    <div
      className="flex flex-1 items-center justify-center p-6"
      style={{ background: "var(--bg)" }}
    >
      <LoginForm />
    </div>
  );
}
