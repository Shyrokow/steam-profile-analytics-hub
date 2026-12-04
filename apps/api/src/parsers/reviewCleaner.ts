export function cleanHtml(str?: string | null): string {
  return String(str ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/&trade;/g, "™")
    .replace(/&reg;/g, "®")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeReview(raw?: string | null): string | null {
  if (!raw) return null;
  let s = String(raw)
    .replace(
      /\[(?:\/)?(?:b|i|u|h1|h2|h3|spoiler|strike|quote|code|list|\*|url(?:=[^\]]+)?|noparse|table|tr|td|th)\]/gi,
      " ",
    )
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (s.length < 25) return null;
  if (/[☐☑█▓░▄▀⣿⣶]/.test(s)) return null;

  const letters = (s.match(/[A-Za-zА-Яа-яЁёІіЇїЄє]/g) ?? []).length;
  if (letters / Math.max(s.length, 1) < 0.48) return null;

  if (s.length > 320) {
    const cut = s.slice(0, 315);
    const lastSent = Math.max(
      cut.lastIndexOf(". "),
      cut.lastIndexOf("! "),
      cut.lastIndexOf("? "),
    );
    if (lastSent >= 110) {
      s = cut.slice(0, lastSent + 1).trim();
    } else {
      const lastSp = cut.lastIndexOf(" ");
      s = (lastSp > 80 ? cut.slice(0, lastSp) : cut).replace(/[ ,;:-]+$/, "") + "…";
    }
  }

  return s;
}
