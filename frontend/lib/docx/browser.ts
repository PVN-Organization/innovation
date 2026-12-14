import { renderInitiativeDocx } from "./renderInitiativeDocx";
import type { DocxData } from "./renderInitiativeDocx";

const TEMPLATE_URL = "/templates/mau_sang_kien.docx";
const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export async function buildInitiativeDocxBlob(data: DocxData): Promise<Blob> {
  const response = await fetch(TEMPLATE_URL);
  if (!response.ok) throw new Error(`Không tải được biểu mẫu (${response.status})`);
  const bytes = renderInitiativeDocx(await response.arrayBuffer(), data);
  return new Blob([bytes], { type: DOCX_MIME });
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
