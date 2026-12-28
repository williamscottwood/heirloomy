// The words of the two invitation emails. Only the names change, so these
// can't be used to send someone a message of the sender's own.

const SITE_URL = "https://www.heirloomy.com";

export type InviteEmail = { subject: string; text: string; html: string };

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function build(email: { subject: string; paragraphs: string[]; button: string; link: string; stopLink: string }): InviteEmail {
  const { subject, paragraphs, button, link, stopLink } = email;
  const footer = "You got this because someone typed your address into Heirloomy, a place to keep the stories behind family heirlooms.";
  const stop = "Don't email me again";
  const p = (text: string) => `<p style="margin:0 0 18px">${escapeHtml(text)}</p>`;
  return {
    subject,
    text: [...paragraphs, `${button}:\n${link}`, `--\n${footer}\n${stop}: ${stopLink}`].join("\n\n"),
    html: `<!doctype html><html lang="en"><body style="margin:0;padding:24px;background:#ffffff;color:#14213d;font-family:Arial,sans-serif;font-size:18px;line-height:1.5"><div style="max-width:560px;margin:0 auto">${paragraphs
      .map(p)
      .join("")}<p style="margin:0 0 28px"><a href="${escapeHtml(link)}" style="display:inline-block;padding:14px 24px;border-radius:12px;background:#0b6e66;color:#ffffff;font-weight:bold;text-decoration:none">${escapeHtml(
      button,
    )}</a></p><p style="margin:0;border-top:1px solid #d5dde5;padding-top:16px;font-size:15px;color:#4a5872">${escapeHtml(
      footer,
    )} <a href="${escapeHtml(stopLink)}" style="color:#0b6e66">${stop}</a></p></div></body></html>`,
  };
}

const stopLink = (token: string) => `${SITE_URL}/stop-emails/${token}`;

/** "Let them know": one heirloom. Never says what it is or what the wish says. */
export function heirloomEmail(names: { from: string; to: string }, token: string, stopToken: string): InviteEmail {
  return build({
    subject: `${names.from} would like to share an heirloom with you`,
    paragraphs: [
      `Dear ${names.to},`,
      `${names.from} has saved the story of a family heirloom on Heirloomy, and would like you to see it.`,
      "Open the link below, then sign in or create a free account. The link is just for you: it works for one person, for 30 days.",
    ],
    button: "See the heirloom",
    link: `${SITE_URL}/heirloom/${token}`,
    stopLink: stopLink(stopToken),
  });
}

/** "Share with family": the whole album. */
export function albumEmail(names: { from: string; to: string | null }, token: string, stopToken: string): InviteEmail {
  return build({
    subject: `${names.from} shared a family album with you`,
    paragraphs: [
      names.to ? `Dear ${names.to},` : "Hello,",
      `${names.from} has been saving the stories behind the family's heirlooms on Heirloomy, and would like you to see them.`,
      "Open the link below, then sign in or create a free account. The link is just for you: it works for one person, for 14 days from when it was made.",
    ],
    button: "See the album",
    link: `${SITE_URL}/join/${token}`,
    stopLink: stopLink(stopToken),
  });
}
