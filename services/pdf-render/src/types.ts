export interface ReportDoc {
  reportId: string;
  businessName: string;
  placeId: string;
  generatedAt: string; // ISO
  scores: {
    overall: number; // 0-100
    completude: string; // e.g., "15/20"
    confianca: string; // e.g., "12/20"
    conversao: string; // e.g., "18/20"
    midia: string; // e.g., "10/20"
    seoLocal: string; // e.g., "15/20"
  };
  executiveSummary: string; // Max 320 chars. Concise overview.
  howGoogleWorks: string[]; // EXACTLY 3 items. Core pillars (Relevance, Distance, Prominence).
  missedOpportunities: string[]; // EXACTLY 3 items. Max 90 chars each.
  diagnosis: {
    reputacao: string[]; // EXACTLY 3 items. Max 100 chars each.
    estrutura: string[]; // EXACTLY 3 items. Max 100 chars each.
    visual: string[];    // EXACTLY 3 items. Max 100 chars each.
  };
  actionPlan: Array<{
    title: string;
    priority: "alta" | "media" | "baixa";
  }>; // Max 4 items.
  winnerPatterns: string[]; // EXACTLY 4 items. Benchmarks.
  nextStep: string; // Short paragraph.
  whatsappTeaser: string;
  meta: {
    language: "pt-BR";
    brand: "Nexo";
    noEmojis: true;
    maxPages: 2;
  };
  // Internal State
  pdfStatus?: "not_generated" | "generating" | "ready" | "error";
  pdfUrl?: string;
  pdfPath?: string;
  pdfError?: string;
}
