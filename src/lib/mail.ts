import "server-only";
import { createTransport } from "nodemailer";
import { required, setting } from "./config";

export type Mail = { subject: string; html: string; text: string };

export const mailIsSetUp = () => Boolean(setting("GMAIL_APP_PASSWORD") && setting("ADMIN_EMAIL"));

/** The only way this app sends email. There is deliberately no way to choose who receives it. */
export async function emailOwner(mail: Mail): Promise<void> {
  const owner = required("ADMIN_EMAIL");
  const user = setting("GMAIL_USER") ?? owner;
  const gmail = createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    // Google shows app passwords in groups of four; the spaces aren't part of it.
    auth: { user, pass: required("GMAIL_APP_PASSWORD").replace(/\s/g, "") },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  try {
    await gmail.sendMail({ from: { name: "Occasions", address: user }, to: owner, ...mail });
  } finally {
    gmail.close();
  }
}
