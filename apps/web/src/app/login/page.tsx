import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="flex flex-col items-center gap-6 p-8">
      <h1 className="text-xl font-semibold">Photo app: sign in</h1>
      <LoginForm />
    </main>
  );
}
