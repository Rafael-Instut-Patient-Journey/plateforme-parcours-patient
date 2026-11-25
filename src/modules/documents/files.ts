/** Accepted documents: PDF and photos or scans (PNG, JPEG), 5 MB at most. */
export const MAX_DOCUMENT_SIZE = 5 * 1024 * 1024;

export const ACCEPTED_TYPES = {
  "application/pdf": "PDF",
  "image/png": "PNG",
  "image/jpeg": "JPEG",
} as const;

export type AcceptedType = keyof typeof ACCEPTED_TYPES;

/** The `accept` attribute of the file input. */
export const ACCEPT_ATTRIBUTE = ".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg";

const startsWith = (bytes: Uint8Array, signature: number[]) =>
  signature.every((byte, index) => bytes[index] === byte);

/**
 * The real type of a file, read from its first bytes. The declared type and
 * the extension are never trusted: a renamed script is refused.
 */
export function detectFileType(bytes: Uint8Array): AcceptedType | null {
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf"; // %PDF-
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  return null;
}

const EXTENSIONS: Record<AcceptedType, string> = {
  "application/pdf": ".pdf",
  "image/png": ".png",
  "image/jpeg": ".jpg",
};

/**
 * A file name safe to store and to send back in a header: no path, no control
 * or quote characters, 120 characters at most, with the extension of its
 * real type.
 */
export function safeFileName(name: string, type: AcceptedType): string {
  const base = (name.split(/[\\/]/).pop() ?? "")
    .replace(/\.[^.]*$/, "")
    .replace(/[\u0000-\u001f\u007f"<>|:*?;]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 110);
  return `${base || "document"}${EXTENSIONS[type]}`;
}

/** "1,2 Mo", "350 Ko". */
export function formatFileSize(bytes: number): string {
  const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
  if (bytes >= 1024 * 1024) return `${number.format(bytes / (1024 * 1024))} Mo`;
  return `${number.format(Math.max(1, Math.round(bytes / 1024)))} Ko`;
}

/** Content-Disposition with an ASCII fallback and the UTF-8 name (RFC 6266). */
export function contentDisposition(fileName: string, disposition: "inline" | "attachment") {
  const ascii = fileName
    .normalize("NFD")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/["\\]/g, "");
  return `${disposition}; filename="${ascii || "document"}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}
