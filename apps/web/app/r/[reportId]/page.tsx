'use client';

import { useEffect, useState } from 'react';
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

  const scoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 50) return 'text-yellow-600';
    return 'text-red-600';
  };



  return (
    <div className="min-h-screen bg-gray-50 pb-12">
      {/* Header */}
      <header className="bg-white shadow print:hidden">
        <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8 flex justify-between items-center">
          <h1 className="text-xl font-bold text-gray-900">
            Audit: {data.normalizedPlace.name}
          </h1>
          <div className="text-sm text-gray-500">
            {new Date(data.createdAt).toLocaleDateString()}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8 space-y-6">
        
        {/* Score Card */}
        <div className="bg-white overflow-hidden shadow rounded-lg p-6">
          <div className="flex flex-col md:flex-row items-center justify-between">
            <div className="text-center md:text-left mb-4 md:mb-0">
              <h2 className="text-lg font-medium text-gray-900">Pontuação Geral</h2>
              <div className={`text-5xl font-extrabold ${scoreColor(data.overallScore)}`}>
                {data.overallScore}/100
              </div>
            </div>
            
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 w-full md:w-auto">
              {Object.entries(data.subscores).map(([key, val]: [string, any]) => (
                <div key={key} className="text-center p-2 bg-gray-50 rounded">
                  <div className="text-xs uppercase text-gray-500 font-semibold">{key}</div>
                  <div className="text-xl font-bold text-gray-800">{val}/20</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* WhatsApp & Actions */}
        <div className="bg-white overflow-hidden shadow rounded-lg p-6 print:hidden">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Ferramentas de Prospecção</h3>
          <div className="bg-green-50 p-4 rounded-md border border-green-100 mb-4">
            <h4 className="text-sm font-bold text-green-800 flex items-center gap-2">
              <MessageCircle className="w-4 h-4" /> Teaser para WhatsApp
            </h4>
            <p className="mt-2 text-sm text-gray-800 font-mono bg-white p-3 rounded border">
              {data.whatsappTeaser}
            </p>
            <button 
              onClick={() => copyToClipboard(data.whatsappTeaser)}
              className="mt-3 inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded text-green-700 bg-green-100 hover:bg-green-200 focus:outline-none print:hidden"
            >
              {copied ? 'Copiado!' : 'Copiar Teaser'}
            </button>
          </div>
          
          <div className="flex gap-4 print:hidden">
             <button
                onClick={() => window.print()}
                className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none"
             >
                <Download className="w-4 h-4 mr-2" />
                Baixar PDF
             </button>

             <button
                onClick={() => copyToClipboard(window.location.href)}
                className="inline-flex items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
             >
                <Share2 className="w-4 h-4 mr-2" />
                Copiar Link
             </button>
             <a
               href={data.normalizedPlace.googleMapsUrl}
               target="_blank"
               rel="noopener noreferrer"
               className="inline-flex items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
             >
               <ExternalLink className="w-4 h-4 mr-2" />
               Abrir Maps
             </a>
          </div>
        </div>

        {/* Full Report */}
        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="px-4 py-5 sm:p-6 prose max-w-none">
            <Markdown remarkPlugins={[remarkGfm]}>{data.reportMarkdown}</Markdown>
          </div>
        </div>

      </main>
    </div>
  );
}
