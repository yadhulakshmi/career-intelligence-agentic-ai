import { useState } from "react";
import { Link } from "react-router";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import { Button } from "@mui/material";
import { Brand } from "../Brand";
import type { Account } from "../account";
import { request, message } from "../api/client";
export function Password({
  label,
  auto = "current-password",
  ...props
}: React.ComponentProps<"input"> & { label: string; auto?: string }) {
  const [visible, set] = useState(false);
  return (
    <label>
      {label}
      <span className="password">
        <input
          {...props}
          aria-label={label}
          autoComplete={auto}
          type={visible ? "text" : "password"}
          required
          minLength={12}
          maxLength={128}
        />
        <button
          type="button"
          aria-label={(visible ? "Hide " : "Show ") + label}
          onClick={() => set(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </span>
    </label>
  );
}
export default function Auth({
  register: signup,
  done,
}: {
  register: boolean;
  done: (user: Account) => void;
}) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<{ email: string; password: string }>();
  const title = signup ? "Create your account" : "Welcome back";
  return (
    <main className="auth">
      <aside>
        <Brand />
        <div>
          <small>YOUR CAREER WORKSPACE</small>
          <h2>Start with what you know.</h2>
          <p>Review résumé evidence, curate your skills and set a direction.</p>
        </div>
        <span>Local prototype · Use fictional data</span>
      </aside>
      <form
        noValidate
        onSubmit={handleSubmit(async (data) => {
          try {
            done(
              await request(
                signup ? "/auth/register" : "/auth/login",
                "POST",
                data,
              ),
            );
          } catch (e) {
            setError("root", { message: message(e) });
          }
        })}
      >
        <div className="auth-brand">
          <Brand />
        </div>
        <h1>{title}</h1>
        <p>
          {signup
            ? "Start with a personal career profile."
            : "Sign in to continue your career plan."}
        </p>
        <label>
          Email
          <input
            autoComplete="email"
            type="email"
            {...register("email", {
              validate: (x) =>
                z.email().safeParse(x).success || "Enter a valid email.",
            })}
          />
        </label>
        {errors.email && <span role="alert">{errors.email.message}</span>}
        <Password
          label="Password"
          auto={signup ? "new-password" : "current-password"}
          {...register("password", {
            validate: (x) =>
              (x.length >= 12 && x.length <= 128) || "Use 12–128 characters.",
          })}
        />
        {signup && (
          <sub>Use a long, unique passphrase of 12–128 characters.</sub>
        )}
        {errors.password && <span role="alert">{errors.password.message}</span>}
        {errors.root && <span role="alert">{errors.root.message}</span>}
        <Button
          variant="contained"
          type="submit"
          disabled={isSubmitting}
          endIcon={<ArrowRight />}
        >
          {isSubmitting ? "Please wait…" : signup ? "Create account" : "Log in"}
        </Button>
        <Link to={signup ? "/login" : "/register"}>
          {signup ? "Already registered? Log in" : "New here? Create account"}
        </Link>
        <a href="/">Back to home</a>
      </form>
    </main>
  );
}
