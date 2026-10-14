import { describe, expect, it } from "vitest";
import { csvResponse, toCsv } from "@/lib/csv";

const BOM = "﻿";

describe("toCsv", () => {
  it("writes a BOM, semicolon separators, quoted cells and CRLF line endings", () => {
    const csv = toCsv(["Nom", "Âge"], [["Durand", 50]]);
    expect(csv).toBe(`${BOM}"Nom";"Âge"\r\n"Durand";"50"\r\n`);
  });

  it("renders null and undefined as empty cells", () => {
    expect(toCsv(["a", "b"], [[null, undefined]])).toBe(`${BOM}"a";"b"\r\n"";""\r\n`);
  });

  it("escapes double quotes and keeps separators and line breaks inside the cell", () => {
    const csv = toCsv(["Commentaire"], [['Très "bien"; merci\nà tous']]);
    expect(csv).toBe(`${BOM}"Commentaire"\r\n"Très ""bien""; merci\nà tous"\r\n`);
  });

  it("neutralises cells that a spreadsheet would run as a formula", () => {
    const csv = toCsv(["x"], [["=1+1"], ["+33 6"], ["-2"], ["@SUM(A1)"], ["\tcmd"], ["ok=1"]]);
    const cells = csv.slice(BOM.length).trimEnd().split("\r\n").slice(1);
    expect(cells).toEqual([`"'=1+1"`, `"'+33 6"`, `"'-2"`, `"'@SUM(A1)"`, `"'\tcmd"`, `"ok=1"`]);
  });
});

describe("csvResponse", () => {
  it("serves an attachment that is never cached", () => {
    const response = csvResponse("export.csv", "x");
    expect(response.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="export.csv"');
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});
