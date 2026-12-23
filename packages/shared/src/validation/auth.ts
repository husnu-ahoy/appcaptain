import { z } from "zod";

/**
 * Password rules, one by one, so a form can tick them off while the person types.
 * \p{Lu}, not [A-Z]: "Şifre", "Ömer" and "İzmir" start with a capital letter too.
 */
export const PASSWORD_RULES = [
  { id: "length", label: "En az 8 karakter", missing: "en az 8 karakter", test: (value: string) => value.length >= 8 },
  { id: "upper", label: "Bir büyük harf", missing: "bir büyük harf", test: (value: string) => /\p{Lu}/u.test(value) },
  { id: "digit", label: "Bir rakam", missing: "bir rakam", test: (value: string) => /[0-9]/.test(value) },
] as const;

/** Names everything that is missing in one message, not one rule per attempt. */
export const passwordSchema = z.string().superRefine((value, ctx) => {
  const missing = PASSWORD_RULES.filter((rule) => !rule.test(value)).map((rule) => rule.missing);
  if (missing.length === 0) return;
  const last = missing.pop();
  const list = missing.length > 0 ? `${missing.join(", ")} ve ${last}` : last;
  ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Şifrende eksik olan: ${list}.` });
});

export const captainSignupSchema = z.object({
  email: z.string().trim().email("Geçerli bir e-posta gir"),
  password: passwordSchema,
  fullName: z.string().trim().min(2, "Ad soyad en az 2 karakter").max(120),
});

export const signupFormSchema = captainSignupSchema
  .extend({
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Şifreler eşleşmiyor",
    path: ["confirmPassword"],
  });

export type SignupInput = z.infer<typeof captainSignupSchema>;
export type SignupFormInput = z.infer<typeof signupFormSchema>;

export const captainLoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
  rememberMe: z.boolean().optional(),
});

export type CaptainLoginInput = z.infer<typeof captainLoginSchema>;

/** "Google ile devam et": Supabase'in Google girişinden sonra verdiği erişim anahtarı. */
export const captainGoogleSchema = z.object({
  accessToken: z.string().min(20).max(8192),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
});

export const logoutSchema = refreshTokenSchema;
