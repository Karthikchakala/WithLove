import { contactLinks, describeCard } from "@/features/events/describe";
import { formatDate } from "@/lib/dates";
import type { Mail } from "@/lib/mail";
import type { DueCard } from "./data";

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const what = (card: DueCard) =>
  card.kind === "birthday" || card.kind === "anniversary" ? `${card.personName}'s ${card.kind}` : `${card.title} for ${card.personName}`;

const button = (href: string, label: string, solid: boolean) =>
  `<a href="${escape(href)}" style="display:inline-block;margin:0 8px 8px 0;padding:11px 20px;border-radius:999px;font-weight:600;text-decoration:none;${
    solid ? "background:#c2185b;color:#ffffff" : "background:#ffffff;color:#34203f;border:1px solid #e6cfd0"}">${escape(label)}</a>`;

/** Plain tables and inline styles, because that is all email apps agree on. */
export function reminderEmail(cards: readonly DueCard[], daysBefore: 0 | 1, site: string): Mail {
  const when = daysBefore ? "Tomorrow" : "Today";
  const others = cards.length - 1;
  const subject = `${when}: ${what(cards[0]!)}${others ? ` and ${others} more` : ""}`;

  const parts = cards.map((card) => {
    const link = `${site}/c/${card.token}`;
    const edit = `${site}/admin/cards/${card.id}`;
    const ready = card.status !== "unfinished";
    const note = ready
      ? daysBefore ? "The page is ready. Forward the link tonight or tomorrow." : "The page is ready. Forward the link when you like."
      : "The page isn't finished, so its link doesn't work yet.";
    const contact = [card.phone, card.instagram && `@${card.instagram}`, card.email].filter(Boolean).join(" · ");
    const buttons = ready
      ? [...contactLinks(card, link).map((app, i) => button(app.href, app.name, i === 0)), button(edit, "Open in dashboard", false)]
      : [button(edit, "Finish the page", true)];
    return {
      html: `<tr><td style="padding:22px 24px;border-top:1px solid #eadcd8">
        <div style="font-size:19px;font-weight:700">${escape(card.personName)}</div>
        <div style="color:#6d5b6e">${escape(describeCard(card))}, ${formatDate(card.occursOn!)}</div>
        <p style="margin:12px 0">${note}</p>
        ${ready ? `<p style="margin:12px 0;word-break:break-all"><a href="${escape(link)}" style="color:#c2185b">${escape(link)}</a></p>` : ""}
        <p style="margin:12px 0 16px;color:#6d5b6e">${escape(contact)}</p>
        ${buttons.join("")}
      </td></tr>`,
      text: [`${card.personName}: ${describeCard(card)}, ${formatDate(card.occursOn!)}`, note, ready ? link : `Finish it: ${edit}`, contact].join("\n"),
    };
  });

  return page(subject, when, parts);
}

/** Tells the owner the first time a page is opened. */
export function openedEmail(card: Pick<DueCard, "id" | "kind" | "title" | "turning" | "personName">, site: string, now = new Date()): Mail {
  const edit = `${site}/admin/cards/${card.id}`;
  const at = now.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
  return page(`${card.personName} opened their page`, "Opened", [{
    html: `<tr><td style="padding:22px 24px;border-top:1px solid #eadcd8">
        <div style="font-size:19px;font-weight:700">${escape(card.personName)}</div>
        <div style="color:#6d5b6e">${escape(describeCard(card))}</div>
        <p style="margin:12px 0 16px">Their page was opened for the first time on ${at}.</p>
        ${button(edit, "Open in dashboard", true)}
      </td></tr>`,
    text: `${card.personName}: ${describeCard(card)}\nTheir page was opened for the first time on ${at}.\n${edit}`,
  }]);
}

function page(subject: string, heading: string, parts: { html: string; text: string }[]): Mail {
  return {
    subject,
    text: `${heading}\n\n${parts.map((p) => p.text).join("\n\n")}\n\nOnly you receive this email.`,
    html: `<!doctype html><html lang="en"><body style="margin:0;background:#fdf8f3;color:#34203f;font:16px/1.5 -apple-system,'Segoe UI',Roboto,Arial,sans-serif">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #eadcd8;border-radius:16px;border-collapse:separate;text-align:left">
          <tr><td style="padding:24px 24px 18px;font:400 30px/1.2 Georgia,serif">${heading}</td></tr>
          ${parts.map((p) => p.html).join("")}
        </table>
        <p style="color:#6d5b6e;font-size:14px">Only you receive this email. Your friends are never contacted.</p>
      </td></tr></table></body></html>`,
  };
}
