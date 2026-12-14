/**
 * Browser-side equivalent of backend/app/services/docx_service.py.
 * Uses the same template file (copied to public/templates/), unmodified:
 * - `{{ var }}` tags are rendered by docxtemplater (it merges tags split across runs);
 * - the `__AUTHOR_*__` placeholder row becomes a docxtemplater loop that repeats the row.
 * No "@/" imports so this module can be exercised directly with Node.
 */
import Docxtemplater from "docxtemplater";
import PizZip from "pizzip";

export type DocxAuthor = {
  vaiTro: string;
  hoTen: string;
  chucVu: string;
  donVi: string;
  email: string;
};

export type DocxData = {
  ten: string;
  linhVuc: string;
  thoiGian: string;
  lyDo: string;
  mucTieu: string;
  thucTrang: string;
  giaiPhap: string;
  cachThuc: string;
  hieuQua: string;
  tinhMoi: string;
  nhanRong: string;
  authors: DocxAuthor[];
  date: Date;
};

const DOCUMENT_XML = "word/document.xml";

// Role is the first cell of the author row and email the last, so the loop spans the row.
const AUTHOR_PLACEHOLDERS: [string, string][] = [
  ["__AUTHOR_ROLE__", "{{#authors}}{{vaiTro}}"],
  ["__AUTHOR_NAME__", "{{hoTen}}"],
  ["__AUTHOR_TITLE__", "{{chucVu}}"],
  ["__AUTHOR_UNIT__", "{{donVi}}"],
  ["__AUTHOR_EMAIL__", "{{email}}{{/authors}}"],
];

const EMPTY_AUTHOR: DocxAuthor = { vaiTro: "", hoTen: "", chucVu: "", donVi: "", email: "" };

// The template writes `{{ ten }}` with spaces; look tags up by their trimmed name.
function trimmingParser(tag: string) {
  const name = tag.trim();
  return {
    get(scope: Record<string, unknown>) {
      return name === "." ? scope : scope[name];
    },
  };
}

function toLoopTemplate(documentXml: string): string {
  let xml = documentXml;
  for (const [placeholder, tags] of AUTHOR_PLACEHOLDERS) {
    if (!xml.includes(placeholder)) {
      throw new Error(`DOCX template is missing ${placeholder}`);
    }
    xml = xml.replace(placeholder, tags);
  }
  return xml;
}

export function renderInitiativeDocx(template: ArrayBuffer, data: DocxData): ArrayBuffer {
  const zip = new PizZip(template);
  const documentFile = zip.file(DOCUMENT_XML);
  if (!documentFile) throw new Error("DOCX template has no word/document.xml");
  zip.file(DOCUMENT_XML, toLoopTemplate(documentFile.asText()));

  const doc = new Docxtemplater(zip, {
    delimiters: { start: "{{", end: "}}" },
    paragraphLoop: true,
    linebreaks: true,
    nullGetter: () => "",
    parser: trimmingParser,
  });

  const pad = (n: number) => String(n).padStart(2, "0");
  const { authors, date, ...fields } = data;
  doc.render({
    ...fields,
    authors: authors.length > 0 ? authors : [EMPTY_AUTHOR],
    dd: pad(date.getDate()),
    mm: pad(date.getMonth() + 1),
    yyyy: String(date.getFullYear()),
  });

  return doc.getZip().generate({ type: "arraybuffer" });
}
