import { ReportDoc } from './types';

export function generateHtml(data: ReportDoc): string {
  // Safe helper to defend against nulls/undefined
  const safeStr = (str: string) => str ? str.replace(/[\u{1F600}-\u{1F6FF}]/gu, '') : '';
  const safeArr = (arr: string[] = []) => arr.map(s => safeStr(s));

  return `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Relatório GMB - ${safeStr(data.businessName)}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700&display=swap');
    
    body {
      margin: 0;
      padding: 0;
      font-family: 'Inter', sans-serif;
      background: white;
      color: #1e293b; /* slate-900 */
      -webkit-print-color-adjust: exact;
    }

    /* A4 Constraints */
    @page {
      size: A4;
      margin: 0;
    }
    
    .page {
      width: 210mm;
      height: 296mm;
      padding: 12mm 15mm;
      box-sizing: border-box;
      position: relative;
      page-break-after: always;
      overflow: hidden; /* Strict fit */
    }

    .page:last-child {
      page-break-after: auto;
    }

    /* Layout Utils */
    h1, h2, h3, p { margin: 0; }
    
    .header {
      padding-bottom: 20px;
      border-bottom: 1px solid #e2e8f0;
      margin-bottom: 30px;
    }

    .logo {
      height: 25px;
      margin-bottom: 20px;
      display: block;
    }

    .title {
      font-size: 24px;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 4px;
      letter-spacing: -0.5px;
    }

    .subtitle {
      font-size: 16px;
      font-weight: 500;
      color: #64748b;
    }

    /* Score Block */
    .score-container {
      display: flex;
      justify-content: space-between;
      margin-bottom: 40px;
      align-items: flex-start;
    }

    .main-score {
      flex-shrink: 0;
    }
    
    .score-label {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 2px;
      color: #94a3b8;
      display: block;
      margin-bottom: 0px;
    }

    .score-val {
      font-size: 64px;
      font-weight: 700;
      line-height: 1;
      color: #0f172a;
      letter-spacing: -2px;
    }
    
    .score-total {
      font-size: 24px;
      color: #cbd5e1;
      font-weight: 400;
    }

    .subscores-grid {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      column-gap: 30px;
      row-gap: 15px;
      flex-grow: 1;
      margin-left: 50px;
      padding-top: 15px;
    }

    .subscore-item {
      display: flex;
      flex-direction: column;
    }

    .subscore-header {
      display: flex;
      justify-content: space-between;
      margin-bottom: 4px;
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #64748b;
    }

    .bar-bg {
      width: 100%;
      height: 4px;
      background: #f1f5f9;
      border-radius: 2px;
    }

    .bar-fill {
      height: 100%;
      background: #1e293b;
      border-radius: 2px;
    }

    /* Sections */
    .section {
      margin-bottom: 35px;
      page-break-inside: avoid;
    }

    .section-title {
      font-size: 14px;
      font-weight: 700;
      text-transform: uppercase;
      color: #0f172a;
      border-bottom: 2px solid #f1f5f9;
      padding-bottom: 8px;
      margin-bottom: 15px;
      letter-spacing: 0.5px;
    }

    .content-p {
      font-size: 11px;
      line-height: 1.6;
      color: #334155;
      text-align: justify;
    }

    .bullet-list {
      list-style: none;
      padding: 0;
      margin: 0;
    }

    .bullet-item {
      position: relative;
      padding-left: 12px;
      margin-bottom: 6px;
      font-size: 11px;
      line-height: 1.5;
      color: #334155;
    }

    .bullet-item::before {
      content: "•";
      position: absolute;
      left: 0;
      color: #94a3b8;
      font-weight: bold;
    }

    /* Diagnosis Grid */
    .diagnosis-grid {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 20px;
    }
    
    .diag-col h4 {
      font-size: 11px;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 8px;
    }

    /* Action Plan */
    .action-list {
      counter-reset: action-counter;
      list-style: none;
      padding: 0;
    }

    .action-item {
      position: relative;
      padding-left: 20px;
      margin-bottom: 12px;
      counter-increment: action-counter;
    }

    .action-item::before {
      content: counter(action-counter) ".";
      position: absolute;
      left: 0;
      font-size: 11px;
      font-weight: 700;
      color: #0f172a;
    }

    .action-title {
      font-size: 12px;
      font-weight: 600;
      color: #0f172a;
      display: block;
      margin-bottom: 2px;
    }

    .action-meta {
      font-size: 9px;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    /* Signature */
    .signature {
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #e2e8f0;
    }

    .sig-name { font-size: 12px; font-weight: 700; color: #0f172a; }
    .sig-role { font-size: 11px; color: #64748b; margin-bottom: 2px; }
    .sig-brand { font-size: 11px; font-weight: 700; color: #0f172a; }
    .sig-contact { font-size: 10px; color: #94a3b8; margin-top: 8px; }

  </style>
</head>
<body>

  <!-- Page 1 -->
  <div class="page">
    <div class="header">
      <img src="https://ik.imagekit.io/rgqefde41/Gemini_Generated_Image_xxxfi3xxxfi3xxxf.png?updatedAt=1769132289581" class="logo" alt="Nexo">
      <div class="title">Relatório de Google Business Profile</div>
      <div class="subtitle">${safeStr(data.businessName)}</div>
    </div>

    <!-- Score -->
    <div class="score-container">
      <div class="main-score">
        <span class="score-label">Pontuação Geral</span>
        <span class="score-val">${data.scores.overall}</span>
        <span class="score-total">/100</span>
      </div>
      <div class="subscores-grid">
        ${Object.entries(data.scores).filter(([k]) => k !== 'overall').map(([k, v]) => {
           // Parse "15/20" -> 75%
           const num = parseInt(typeof v === 'string' ? v.split('/')[0] : '0'); 
           const pct = (num / 20) * 100;
           return `
           <div class="subscore-item">
             <div class="subscore-header">
               <span>${k}</span>
               <span style="color:#0f172a">${v}</span>
             </div>
             <div class="bar-bg"><div class="bar-fill" style="width: ${pct}%"></div></div>
           </div>
           `;
        }).join('')}
      </div>
    </div>

    <!-- Executive Summary -->
    <div class="section">
      <div class="section-title">Resumo Executivo</div>
      <p class="content-p">${safeStr(data.executiveSummary)}</p>
    </div>

    <!-- How Google Works -->
    <div class="section">
      <div class="section-title">Como o Google Avalia Perfis Locais</div>
      <ul class="bullet-list">
        ${safeArr(data.howGoogleWorks).map(item => `<li class="bullet-item">${item}</li>`).join('')}
      </ul>
    </div>

    <!-- Missed Opportunities -->
    <div class="section">
      <div class="section-title">Oportunidades Perdidas</div>
      <ul class="bullet-list">
        ${safeArr(data.missedOpportunities).map(item => `<li class="bullet-item">${item}</li>`).join('')}
      </ul>
    </div>

    <!-- Diagnosis -->
    <div class="section">
      <div class="section-title">Diagnóstico Essencial</div>
      <div class="diagnosis-grid">
        <div class="diag-col">
          <h4>REPUTAÇÃO</h4>
          <ul class="bullet-list">
            ${safeArr(data.diagnosis.reputacao).map(item => `<li class="bullet-item">${item}</li>`).join('')}
          </ul>
        </div>
        <div class="diag-col">
          <h4>ESTRUTURA</h4>
          <ul class="bullet-list">
            ${safeArr(data.diagnosis.estrutura).map(item => `<li class="bullet-item">${item}</li>`).join('')}
          </ul>
        </div>
        <div class="diag-col">
          <h4>VISUAL</h4>
          <ul class="bullet-list">
            ${safeArr(data.diagnosis.visual).map(item => `<li class="bullet-item">${item}</li>`).join('')}
          </ul>
        </div>
      </div>
    </div>
  </div>

  <!-- Page 2 -->
  <div class="page">
    <div class="header">
      <div class="subtitle" style="text-align:right">${safeStr(data.businessName)} · Página 2</div>
    </div>

    <!-- Action Plan -->
    <div class="section">
      <div class="section-title">Plano Mínimo de Ação</div>
      <ul class="action-list">
        ${data.actionPlan.slice(0, 4).map(action => `
          <li class="action-item">
            <span class="action-title">${safeStr(action.title)}</span>
            <span class="action-meta">prioridade: ${safeStr(action.priority)}</span>
          </li>
        `).join('')}
      </ul>
    </div>

    <!-- Winner Patterns -->
    <div class="section">
      <div class="section-title">Padrão Observado em Perfis de Elite</div>
      <ul class="bullet-list">
        ${safeArr(data.winnerPatterns).map(item => `<li class="bullet-item">${item}</li>`).join('')}
      </ul>
    </div>

    <!-- Next Step -->
    <div class="section">
      <div class="section-title">Próximo Passo</div>
      <p class="content-p">${safeStr(data.nextStep)}</p>
    </div>

    <!-- Signature -->
    <div class="signature">
      <div class="sig-name">Alexander Braun</div>
      <div class="sig-role">Especialista em Google Business Profile</div>
      <div class="sig-brand">Nexo</div>
      <div class="sig-contact">
        WhatsApp: [Placeholder] | Site: [Placeholder]
      </div>
    </div>
  </div>

</body>
</html>
  `;
}
