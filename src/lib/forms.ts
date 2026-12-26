import { z } from "zod";

export const blankToNull = (value: unknown) => (typeof value === "string" && value.trim() === "" ? null : value);
export const optional = <T extends z.ZodType>(type: T) => z.preprocess(blankToNull, type.nullable().default(null));
export const text = (max: number) => z.string().trim().min(1, "Fill this in").max(max, `Keep this under ${max} characters`);

/** What a form gets back when it couldn't be saved. Keys are field paths, "form" is general. */
export type FormErrors = Record<string, string>;

export function errorsFrom(error: z.ZodError): FormErrors {
  const errors: FormErrors = {};
  for (const issue of error.issues) errors[issue.path.join(".") || "form"] ??= issue.message;
  return errors;
}

/** A problem found while saving that belongs next to a field. */
export class FormProblem extends Error {
  constructor(
    readonly field: string,
    message: string,
  ) {
    super(message);
  }
}
