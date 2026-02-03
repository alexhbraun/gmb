import * as admin from 'firebase-admin';
import { GoogleGenerativeAI } from '@google/generative-ai';
import * as logger from 'firebase-functions/logger';
import { FieldValue } from 'firebase-admin/firestore';
import { systemPrompt } from './prompts/auditPrompt';

// Initialize Firebase Admin
if (!admin.apps.length) {
  admin.initializeApp();
}
const db = admin.firestore();

interface GenerateRequest {
  gmbUrl: string;
  fallbackText?: string;
  language?: 'pt-BR' | 'en-US';
}

// Helper to fetch JSON
async function fetchJson(url: string, method: 'GET' | 'POST' = 'GET', body?: any, fieldMask?: string) {
  const apiKey = process.env.GOOGLE_PLACES_KEY;
  const headers: any = {
    'Content-Type': 'application/json',
    'X-Goog-Api-Key': apiKey, 
  };
  
  if (fieldMask) {
    headers['X-Goog-FieldMask'] = fieldMask;
  }

  const options: RequestInit = {
    method,
    headers,
  };

  if (body) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(url, options);
  const data = await response.json();

  if (!response.ok) {
    logger.error('Google Places API Error:', JSON.stringify(data, null, 2));
    throw new Error(`Fetch failed: ${response.status} ${response.statusText} - ${JSON.stringify(data)}`);
  }
  return data;
}

// 1. Resolve Place ID from URL or Fallback
async function resolvePlaceId(gmbUrl: string, fallbackText?: string): Promise<string> {
  const apiKey = process.env.GOOGLE_PLACES_KEY;
  if (!apiKey) throw new Error('Missing GOOGLE_PLACES_KEY');

  let searchQuery = '';

  // Try to parse URL
  try {
    const urlObj = new URL(gmbUrl);
    if (urlObj.pathname.includes('/maps/place/')) {
       // Extract raw name from path
       const parts = urlObj.pathname.split('/maps/place/');
       if (parts[1]) {
         searchQuery = parts[1].split('/')[0].replace(/\+/g, ' ');
       }
    } else if (urlObj.searchParams.get('q')) {
      searchQuery = urlObj.searchParams.get('q') || '';
    } else if (urlObj.searchParams.get('query')) {
        searchQuery = urlObj.searchParams.get('query') || '';
    }
  } catch (e) {
    logger.warn('URL parsing failed', e);
  }

  // Use fallback if extraction failed
  if ((!searchQuery || searchQuery.length < 3) && fallbackText) {
    searchQuery = fallbackText;
  }

  if (!searchQuery) {
    throw new Error('URL_PARSE_FAILED: Could not extract query from URL and no fallback provided.');
  }

  searchQuery = decodeURIComponent(searchQuery);

  const findUrl = `https://places.googleapis.com/v1/places:searchText`;
  
  const data = await fetchJson(findUrl, 'POST', {
    textQuery: searchQuery
  }, 'places.id,places.name');

  if (!data.places || data.places.length === 0) {
    logger.error('Google Places API Error (Zero Results):', JSON.stringify(data, null, 2));
    throw new Error(`PLACE_NOT_FOUND: Could not find place from query: ${searchQuery}`);
  }

  return data.places[0].id;
}

// 2. Fetch Place Details
async function fetchPlaceDetails(placeId: string) {
  const fields = [
    'id', 'name', 'displayName', 'rating', 'userRatingCount',
    'formattedAddress', 'internationalPhoneNumber', 'websiteUri',
    'googleMapsUri', 'regularOpeningHours', 'businessStatus',
    'types', 'photos', 'reviews', 'editorialSummary', 'priceLevel',
    'reservable', 'delivery', 'takeout', 'servesBeer',
    'servesWine', 'servesDinner', 'servesLunch'
  ].join(',');

  const url = `https://places.googleapis.com/v1/places/${placeId}?languageCode=en`;
  const data = await fetchJson(url, 'GET', undefined, fields);
  
  if (!data.name && !data.displayName) { 
     const errorStr = JSON.stringify(data).substring(0, 200) + '...';
     throw new Error('PLACE_DETAILS_FAILED: ' + errorStr);
  }
  return data;
}

// 3. Normalize Data
function normalizePlaceData(place: any) {
  const photoCount = place.photos ? place.photos.length : 0;
  return {
    name: place.displayName ? place.displayName.text : 'Unknown Business',
    rating: place.rating || 0,
    reviewsCount: place.userRatingCount || 0,
    address: place.formattedAddress || '',
    phone: place.internationalPhoneNumber || '',
    website: place.websiteUri || '',
    googleMapsUrl: place.googleMapsUri || '',
    businessStatus: place.businessStatus || '',
    categories: place.types || [],
    hours: place.regularOpeningHours ? place.regularOpeningHours.weekdayDescriptions : [],
    photosCount: photoCount >= 10 ? '10+ (API Limit)' : photoCount,
    isPhotosCapped: photoCount >= 10,
    editorialSummary: place.editorialSummary ? place.editorialSummary.text : '',
    priceLevel: place.priceLevel || '',
    features: {
      reservations: place.reservable || false,
      delivery: place.delivery || false,
      takeout: place.takeout || false,
      servesBeer: place.servesBeer || false,
      servesWine: place.servesWine || false,
      servesDinner: place.servesDinner || false,
      servesLunch: place.servesLunch || false,
    },
    recentReviews: place.reviews ? place.reviews.slice(0, 5).map((r: any) => ({
      rating: r.rating,
      text: r.text ? r.text.text : (r.originalText ? r.originalText.text : ''),
      time: r.relativePublishTimeDescription,
      author: r.authorAttribution ? r.authorAttribution.displayName : 'Unknown'
    })) : []
  };
}

// 4. Generate Audit with Gemini
async function generateAuditContent(placeData: any, language: string) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('Missing GEMINI_API_KEY');

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash', generationConfig: { responseMimeType: "application/json" } });

  const prompt = `
    ${systemPrompt}
    
    LANGUAGE: ${language}
    
    PLACE DATA:
    ${JSON.stringify(placeData, null, 2)}
  `;

  const result = await model.generateContent(prompt);
  const response = await result.response;
  const text = response.text();
  
  try {
    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
    const json = JSON.parse(cleanText);

    // Validate Schema Basics (New ReportDoc Schema)
    if (!json.scores || !json.executiveSummary) {
        throw new Error("Missing required fields in Gemini response");
    }

    return json;
  } catch (e) {
    logger.error('Gemini JSON parse failed', text);
    throw new Error('GEMINI_FAILED: Invalid JSON response');
  }
}

// Main Logic
export async function generateReport(data: GenerateRequest) {
  const { gmbUrl, fallbackText, language = 'pt-BR' } = data;

  // 1. Resolve ID
  const placeId = await resolvePlaceId(gmbUrl, fallbackText);
  
  // 2. Fetch Details
  const placeDetails = await fetchPlaceDetails(placeId);
  const normalizedPlace = normalizePlaceData(placeDetails);
  
  // 3. Generate Audit (New Schema)
  const auditResult = await generateAuditContent(normalizedPlace, language);
  
  // 4. Backward Compatibility Mapping for Frontend
  // Frontend expects: overallScore (number), subscores (object with numbers), reportMarkdown (string)
  // New schema has: scores (object with strings like "15/20"), executiveSummary, etc.
  
  // Helper to parse "15/20" -> 15
  const parseScore = (val: string | number) => {
    if (typeof val === 'number') return val;
    if (typeof val === 'string') return parseInt(val.split('/')[0]) || 0;
    return 0;
  };

  const scores = auditResult.scores || {};
  const compatSubscores = {
    completeness: parseScore(scores.completude),
    trust: parseScore(scores.confianca),
    conversion: parseScore(scores.conversao),
    media: parseScore(scores.midia),
    localSeo: parseScore(scores.seoLocal)
  };
  
  // Create a minimal fake markdown for FE if needed, or rely on FE updates.
  // Ideally, FE should update to read `executiveSummary` etc, but for now let's put something basic if missing
  // Or, simply store the new data and let PDF handle the rendering.
  // The user only asked for PDF architecture, so let's focus on storing the right data for PDF.
  
  // 4a. BACKWARD COMPATIBILITY: Generate Markdown for Frontend
  // The frontend expects a single 'reportMarkdown' string with specific headers to render correctly.
  const md = [
    `## Resumo Executivo\n\n${auditResult.executiveSummary}`,
    
    `## Como o Google Avalia Perfis Locais\n\n${(auditResult.howGoogleWorks || []).map((i: string) => `- ${i}`).join('\n')}`,
    
    `## Oportunidades Perdidas\n\n${(auditResult.missedOpportunities || []).map((i: string) => `- ${i}`).join('\n')}`,
    
    `## Diagnóstico Essencial`,
    `### REPUTAÇÃO\n${(auditResult.diagnosis?.reputacao || []).map((i: string) => `- ${i}`).join('\n')}`,
    `### ESTRUTURA\n${(auditResult.diagnosis?.estrutura || []).map((i: string) => `- ${i}`).join('\n')}`,
    `### VISUAL\n${(auditResult.diagnosis?.visual || []).map((i: string) => `- ${i}`).join('\n')}`,
    
    `## Plano Mínimo de Ação\n\n${(auditResult.actionPlan || []).map((item: any) => {
      return `- **${item.title}** [PRIORIDADE:IMPACTO_${(item.priority === 'alta' ? 'ALTO' : item.priority.toUpperCase())}|ESFORCO_${item.priority === 'alta' ? 'BAIXO' : 'MEDIO'}]`;
    }).join('\n')}`,
    
    `## Padrão Observado em Perfis de Elite\n\n${(auditResult.winnerPatterns || []).map((i: string) => `- ${i}`).join('\n')}`,
    
    `## Próximo Passo\n\n${auditResult.nextStep}`
  ].join('\n\n');

  const reportPayload = {
    createdAt: FieldValue.serverTimestamp(),
    gmbUrl,
    language,
    placeId,
    normalizedPlace,
    businessName: normalizedPlace.name, // Required for PDF
    ...auditResult,
    
    // Compat fields
    overallScore: scores.overall || 0,
    subscores: compatSubscores,
    reportMarkdown: md, // <--- Restore this field for Frontend
    
    // PDF State
    pdfStatus: 'not_generated',
    status: 'completed'
  };
  
  const docRef = await db.collection('reports').add(reportPayload);
  
  return { reportId: docRef.id, ...reportPayload, createdAt: new Date().toISOString() };
}

export async function getReport(reportId: string) {
  const doc = await db.collection('reports').doc(reportId).get();
  if (!doc.exists) {
    throw new Error('REPORT_NOT_FOUND');
  }
  
  const data = doc.data() as any;
  
  return { 
    reportId: doc.id, 
    ...data,
    createdAt: data.createdAt ? data.createdAt.toDate().toISOString() : new Date().toISOString() 
  };
}
