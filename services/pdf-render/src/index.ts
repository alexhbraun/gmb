import express from 'express';
import puppeteer from 'puppeteer';
import * as admin from 'firebase-admin';
import { generateHtml } from './template';
import { ReportDoc } from './types';

// Init Firebase
admin.initializeApp();
const db = admin.firestore();
const storage = admin.storage();

const app = express();
app.use(express.json());

const RENDER_SECRET = process.env.RENDER_SECRET;
const BUCKET_NAME = process.env.PDF_BUCKET;

if (!RENDER_SECRET) console.warn('WARNING: RENDER_SECRET not set!');
if (!BUCKET_NAME) console.warn('WARNING: PDF_BUCKET not set!');

app.post('/render', async (req, res) => {
  try {
    // 1. Auth Check
    const secret = req.headers['x-render-secret'];
    if (secret !== RENDER_SECRET) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { reportId } = req.body;
    if (!reportId) {
      return res.status(400).json({ error: 'Missing reportId' });
    }

    console.log(`[START] Rendering report: ${reportId}`);

    // 2. Fetch Data
    const docRef = db.collection('reports').doc(reportId);
    const docSnap = await docRef.get();
    
    if (!docSnap.exists) {
      return res.status(404).json({ error: 'Report not found' });
    }

    const data = docSnap.data() as ReportDoc;
    
    // Basic Schema Check
    if (!data.scores || !data.businessName) {
      return res.status(500).json({ error: 'Invalid report data structure' });
    }

    // 3. Render HTML
    const html = generateHtml(data);

    const browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
    
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });
    
    // Strict A4 print
    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '0', right: '0', bottom: '0', left: '0' } // CSS handles margins
    });

    await browser.close();

    // 5. Upload to GCS
    if (!BUCKET_NAME) throw new Error('PDF_BUCKET env var missing');
    
    const bucket = storage.bucket(BUCKET_NAME);
    const filePath = `reports/${reportId}.pdf`;
    const file = bucket.file(filePath);

    await file.save(pdfBuffer, {
      metadata: { contentType: 'application/pdf' }
    });

    // 6. Generate Signed URL (7 days)
    const [signedUrl] = await file.getSignedUrl({
      action: 'read',
      expires: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });

    // 7. Update Firestore
    await docRef.update({
      pdfStatus: 'ready',
      pdfUrl: signedUrl,
      pdfPath: filePath
    });

    console.log(`[SUCCESS] Report rendered: ${reportId}`);
    return res.json({ pdfUrl: signedUrl });

  } catch (err: any) {
    console.error('[ERROR] Render failed:', err);
    // Try to update status if possible
    try {
      if (req.body.reportId) {
        await db.collection('reports').doc(req.body.reportId).update({
          pdfStatus: 'error',
          pdfError: err.message
        });
      }
    } catch (e) { /* ignore */ }

    return res.status(500).json({ error: err.message });
  }
});

// Health Check
app.get('/health', (req, res) => res.send('OK'));

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
