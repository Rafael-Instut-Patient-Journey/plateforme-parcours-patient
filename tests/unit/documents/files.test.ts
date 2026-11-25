import { describe, expect, it } from "vitest";
import {
  MAX_DOCUMENT_SIZE,
  contentDisposition,
  detectFileType,
  formatFileSize,
  safeFileName,
} from "@/modules/documents/files";

const bytes = (...values: number[]) => new Uint8Array([...values, 0, 0, 0, 0]);
const text = (value: string) => new TextEncoder().encode(value);

describe("document type detection (content, never the name)", () => {
  it("recognises PDF, PNG and JPEG signatures", () => {
    expect(detectFileType(text("%PDF-1.7\n..."))).toBe("application/pdf");
    expect(detectFileType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe("image/png");
    expect(detectFileType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
  });

  it("refuses anything else, whatever it is called", () => {
    expect(detectFileType(text("<html><script>alert(1)</script>"))).toBeNull();
    expect(detectFileType(text("PK\u0003\u0004 docx"))).toBeNull();
    expect(detectFileType(text("%PD"))).toBeNull();
    expect(detectFileType(new Uint8Array())).toBeNull();
  });

  it("caps the size at 5 MB", () => {
    expect(MAX_DOCUMENT_SIZE).toBe(5 * 1024 * 1024);
  });
});

describe("stored file names", () => {
  it("drops paths and dangerous characters, and uses the real extension", () => {
    expect(safeFileName("C:\\Users\\x\\bilan sanguin.PDF", "application/pdf")).toBe(
      "bilan sanguin.pdf",
    );
    expect(safeFileName('../../etc/"passwd";.html', "image/png")).toBe("passwd.png");
    expect(safeFileName("photo.exe", "image/jpeg")).toBe("photo.jpg");
    expect(safeFileName("", "application/pdf")).toBe("document.pdf");
  });

  it("keeps accented names readable but safe in a header", () => {
    expect(safeFileName("Compte rendu – Dr Lefèvre.pdf", "application/pdf")).toBe(
      "Compte rendu – Dr Lefèvre.pdf",
    );
    const header = contentDisposition("Compte rendu – Dr Lefèvre.pdf", "inline");
    expect(header).toContain('filename="Compte rendu  Dr Lefevre.pdf"');
    expect(header).toContain("filename*=UTF-8''Compte%20rendu%20%E2%80%93%20Dr%20Lef%C3%A8vre.pdf");
    expect(header.startsWith("inline;")).toBe(true);
  });

  it("formats sizes in French", () => {
    expect(formatFileSize(350 * 1024)).toBe("350 Ko");
    expect(formatFileSize(1.25 * 1024 * 1024)).toBe("1,3 Mo");
    expect(formatFileSize(10)).toBe("1 Ko");
  });
});
