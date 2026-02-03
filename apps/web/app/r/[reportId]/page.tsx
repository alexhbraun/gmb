'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Loader2, ExternalLink, Share2, MessageCircle, Download } from 'lucide-react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface ReportData {
  reportId: string;
  normalizedPlace: any;
  overallScore: number;
  subscores: any;
  whatsappTeaser: string;
  reportMarkdown: string;
  createdAt: string;
}

export default function ReportPage() {
  const params = useParams();
  const reportId = params.reportId as string;
  
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);

  useEffect(() => {
    if (!reportId) return;

    const fetchReport = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL ? 
          process.env.NEXT_PUBLIC_API_URL.replace('/generate', '/report') : 
          'http://127.0.0.1:5001/gmb-audit-generator/us-central1/report';

        const res = await fetch(`${apiUrl}?id=${reportId}`);
        if (!res.ok) throw new Error('Relatório não encontrado');
        
        const json = await res.json();
        setData(json);
        document.title = `Relatório GMB - ${json.normalizedPlace.name}`;
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchReport();
  }, [reportId]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPdf = async () => {
    if (!reportId) return;
    setPdfLoading(true);
    try {
      // Logic to determine API URL
      const baseApi = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:5001/gmb-audit-generator/us-central1/generate';
      const pdfApiUrl = baseApi.includes('127.0.0.1') 
        ? 'http://127.0.0.1:5001/gmb-audit-generator/us-central1/getReportPdf'
        : baseApi.replace('/generate', '/getReportPdf');

      let attempts = 0;
      const maxAttempts = 20; // Wait up to 60s
      
      const checkStatus = async () => {
        const res = await fetch(`${pdfApiUrl}?id=${reportId}`);
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            // Show details if available (it contains the real backend error)
            throw new Error(err.details || err.error || `Erro Servidor: ${res.status}`);
        }
        return await res.json();
      };

      // Polling Loop
      while (attempts < maxAttempts) {
        const json = await checkStatus();
        
        if (json.pdfUrl) {
          window.open(json.pdfUrl, '_blank');
          setPdfLoading(false);
          return;
        }
        
        if (json.status === 'error') {
          throw new Error(json.error || 'Erro na geração do PDF');
        }

        // If 'generating' or unknown, wait and retry
        attempts++;
        await new Promise(r => setTimeout(r, 3000));
      }
      
      throw new Error('Tempo limite excedido. Tente novamente em alguns minutos.');

    } catch (err: any) {
      console.error(err);
      alert(`Erro: ${err.message}`);
      setPdfLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4">
        <div className="text-red-600 font-medium">Erro ao carregar relatório: {error}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white pb-24 font-sans text-slate-900 selection:bg-slate-100">
      {/* Editorial Header - Strictly aligned to spec */}
      <header className="bg-white pt-12 pb-8 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
        <div className="flex flex-col items-start w-full border-b border-slate-200 pb-8">
          <img 
            src="https://ik.imagekit.io/rgqefde41/Gemini_Generated_Image_xxxfi3xxxfi3xxxf.png" 
            alt="Nexo" 
            className="h-8 w-auto mb-8 object-contain"
          />
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 mb-2">Análise do Google Business Profile</h1>
          <p className="text-2xl text-slate-500 font-medium">{data.normalizedPlace.name}</p>
        </div>
      </header>

      <main className="max-w-4xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        
        {/* Block 1: Pontuação Geral - Visual destacado e limpo */}
        <div className="mb-20 pt-8">
          <div className="flex flex-col items-start gap-12">
            <div className="shrink-0 pt-2">
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400 block mb-2">Pontuação Geral</span>
              <div className="flex items-baseline gap-3">
                <span className="text-8xl font-bold text-slate-900 tracking-tighter">{data.overallScore}</span>
                <span className="text-3xl text-slate-300 font-light">/ 100</span>
              </div>
            </div>
            
            <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8 border-t border-slate-100 pt-8">
              {Object.entries(data.subscores).map(([key, val]: [string, any]) => (
                <div key={key} className="flex flex-col gap-2">
                  <span className="text-[10px] uppercase text-slate-400 font-bold tracking-widest">{key}</span>
                  <div className="flex items-end gap-2">
                    <span className="text-xl font-bold text-slate-900 leading-none">{val}</span>
                    <span className="text-xs text-slate-300 font-medium mb-0.5">/20</span>
                  </div>
                  <div className="h-1 w-full bg-slate-100 mt-2">
                    <div 
                      className="h-full bg-slate-800"
                      style={{ width: `${(val / 20) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* WhatsApp & Actions - Discrete print-only view */}
        <div className="mb-12 print:hidden bg-slate-50 rounded-2xl p-6 border border-slate-100">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex-1">
              <h3 className="text-xs font-bold text-slate-900 flex items-center gap-2 mb-2 uppercase tracking-widest">
                <MessageCircle className="w-4 h-4 text-blue-600" /> Abordagem WhatsApp
              </h3>
              <p className="text-[11px] text-slate-500 mb-3 italic">Texto sugerido para despertar interesse imediato.</p>
              <div className="relative group">
                <p className="text-sm text-slate-700 font-medium leading-relaxed">
                  "{data.whatsappTeaser}"
                </p>
                <div className="mt-4 flex gap-4">
                  <button 
                    onClick={() => copyToClipboard(data.whatsappTeaser)}
                    className="text-[10px] font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 uppercase tracking-wider"
                  >
                    {copied ? 'Copiado!' : 'Copiar Texto'}
                  </button>
                  <button
                    onClick={handleDownloadPdf}
                    disabled={pdfLoading}
                    className="inline-flex items-center px-3 py-1.5 shadow-sm text-xs font-bold rounded-md text-white bg-blue-600 hover:bg-blue-700 transition-all hover:scale-[1.02] active:scale-[0.98] uppercase tracking-wider disabled:opacity-70 disabled:cursor-wait"
                  >
                    {pdfLoading ? (
                      <>
                        <Loader2 className="w-3 h-3 mr-1.5 animate-spin" /> Gerando PDF...
                      </>
                    ) : (
                      <>
                        <Download className="w-3 h-3 mr-1.5" /> Salvar PDF Oficial
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => copyToClipboard(window.location.href)}
                    className="text-[10px] font-bold text-slate-500 hover:text-slate-700 flex items-center gap-1 uppercase tracking-wider"
                  >
                    <Share2 className="w-3 h-3" /> Link
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Editorial Report Content - Strict No-Emoji Rendering */}
        <div className="prose prose-slate max-w-none prose-headings:font-bold prose-headings:text-slate-900 prose-p:text-slate-600 prose-p:leading-relaxed prose-li:text-slate-600">
          <Markdown 
            remarkPlugins={[remarkGfm]}
            components={{
              h2: ({node, ...props}) => {
                // Section Headers: Clean, separated spacing
                return <h2 {...props} className="text-2xl font-bold mt-20 mb-8 pb-4 border-b border-slate-200 first:mt-0" />
              },
              h3: ({node, ...props}) => (
                // Diagnosis Subtitles: Bold, distinct
                <h3 {...props} className="text-lg font-bold mt-12 mb-4 text-slate-800" />
              ),
              p: ({node, children, ...props}) => {
                const getRawText = (nodes: any): string => {
                  return React.Children.toArray(nodes)
                    .map((child: any) => {
                      if (typeof child === 'string') return child;
                      if (child?.props?.children) return getRawText(child.props.children);
                      return '';
                    })
                    .join('');
                };

                const text = getRawText(children);
                
                // Priority Tags - Simple text, no bold blocks
                if (text.includes('[PRIORIDADE:')) {
                  const regex = /\[PRIORIDADE:IMPACTO_(.*?)\|ESFORCO_(.*?)\]/g;
                  const match = regex.exec(text);
                  if (match) {
                    const impact = match[1];
                    const effort = match[2];
                    
                    return (
                      <span className="block text-xs font-medium text-slate-500 mt-1 mb-6">
                        impacto: {impact.toLowerCase()} · esforço: {effort.toLowerCase()}
                      </span>
                    );
                  }
                }

                // Standard Paragraphs - Clean reading
                return <p {...props} className="text-[15px] leading-[1.8] mb-6 text-slate-600">{children}</p>;
              },
              ul: ({node, ...props}) => <ul {...props} className="space-y-3 mb-12 list-none pl-0" />,
              ol: ({node, ...props}) => <ol {...props} className="space-y-4 mb-12 list-decimal pl-5 text-slate-900 font-medium" />,
              li: ({node, children, ...props}) => (
                <li {...props} className="pl-0 text-[15px] text-slate-600 leading-relaxed border-l-2 border-slate-100 pl-4 py-1">
                  {children}
                </li>
              ),
              img: ({node, ...props}) => {
                // Professional Signature Block
                const isSignature = props.alt?.includes('Alexander Braun') || props.alt?.includes('headshot-circle');
                if (isSignature) {
                  return (
                    <div className="mt-24 pt-12 border-t border-slate-200">
                       <div className="flex flex-col items-start gap-1">
                          <p className="font-bold text-slate-900 text-base">Alexander Braun</p>
                          <p className="text-sm text-slate-500">Especialista em Google Business Profile</p>
                          <p className="text-sm font-bold text-slate-900 mt-1">Nexo</p>
                          <div className="mt-6 flex flex-col gap-1 text-xs text-slate-400">
                            <span>WhatsApp: [Placeholder]</span>
                            <span>Site: [Placeholder]</span>
                          </div>
                       </div>
                    </div>
                  );
                }
                return null; 
              }
            }}
          >
            {data.reportMarkdown}
          </Markdown>
        </div>

      </main>
    </div>
  );
}
