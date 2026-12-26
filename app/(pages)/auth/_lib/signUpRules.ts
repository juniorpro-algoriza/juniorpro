// Plain module (no "use server"): the sign-up form checks these rules before
// sending, and the signUp server action checks them again.
import z from "zod";

export const PASSWORD_HINT =
  "At least 8 characters, with an uppercase letter, a lowercase letter, a digit and a symbol.";

/** The API's password rule. A weak password is stopped before the request. */
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .regex(/[A-Z]/, "Password needs an uppercase letter.")
  .regex(/[a-z]/, "Password needs a lowercase letter.")
  .regex(/\d/, "Password needs a digit.")
  .regex(/[^A-Za-z0-9]/, "Password needs a symbol.");

export const signUpSchema = z
  .object({
    firstName: z
      .string()
      .trim()
      .min(3, "First name must be at least 3 characters."),
    lastName: z
      .string()
      .trim()
      .min(3, "Last name must be at least 3 characters."),
    email: z.string().trim().email("Enter a valid email address."),
    password: passwordSchema,
    passwordConfirm: z.string(),
    signInAs: z.enum(["contributor", "junior"]),
    invitationId: z.string().optional(),
    contributorEmail: z
      .string()
      .trim()
      .email("Enter a valid contributor email.")
      .or(z.literal(""))
      .optional(),
  })
  .refine((data) => data.password === data.passwordConfirm, {
    message: "Passwords don't match.",
    path: ["passwordConfirm"],
  });

export type SignUpData = z.infer<typeof signUpSchema>;

/** Text shown when the API refuses an unknown or already used invitation. */
export const INVALID_INVITATION_MESSAGE = "This invitation is no longer valid.";

export const formDataToRecord = (
  formData: FormData
): Record<string, string> => {
  const raw: Record<string, string> = {};
  formData.forEach((value, key) => {
    if (typeof value === "string") raw[key] = value;
  });
  return raw;
};

/** First rule the values break, or null when they can be sent. */
export const findSignUpError = (raw: Record<string, string>): string | null => {
  const parsed = signUpSchema.safeParse(raw);
  return parsed.success
    ? null
    : (parsed.error.issues[0]?.message ?? "Invalid inputs");
};
