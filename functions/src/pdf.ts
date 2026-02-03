import { onRequest } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';
import * as logger from 'firebase-functions/logger';

// Ensure Admin is initialized
if (!admin.apps.length) {
  admin.initializeApp();
}
const db = admin.firestore();

export const getReportPdf = onRequest({ cors: true, region: 'us-central1', timeoutSeconds: 60 }, async (req, res) => {
  try {
    const reportId = req.query.id as string;
    if (!reportId) {
      res.status(400).send('Missing report ID');
      return;
    }

    const docRef = db.collection('reports').doc(reportId);
    const docSnap = await docRef.get();

    if (!docSnap.exists) {
      res.status(404).send('Report not found');
      return;
    }

    const data = docSnap.data();

    // 1. Return existing PDF if ready
    if (data?.pdfStatus === 'ready' && data?.pdfUrl) {
      res.json({ pdfUrl: data.pdfUrl, status: 'ready' });
      return;
    }

    // 2. If already generating, maybe wait or just return status
    if (data?.pdfStatus === 'generating') {
      // For simplicity, just tell user it's processing
      res.json({ status: 'generating' });
      return;
    }

    // 3. Trigger Cloud Run Generation
    // Update status first
    await docRef.update({ pdfStatus: 'generating' });

    const PDF_RENDER_URL = process.env.PDF_RENDER_URL;
    const RENDER_SECRET = process.env.RENDER_SECRET;

    if (!PDF_RENDER_URL || !RENDER_SECRET) {
      logger.error('Missing env vars for PDF generation');
      res.status(500).json({ error: 'Configuration error' });
      return;
    }

    // Call Cloud Run Service
    try {
      const response = await fetch(`${PDF_RENDER_URL}/render`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Render-Secret': RENDER_SECRET
        },
        body: JSON.stringify({ reportId })
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Cloud Run failed: ${response.status} - ${errText}`);
      }

      const result = await response.json();
      
      // Return the URL (the Cloud Run service updates Firestore too, but we can return directly)
      res.json({ pdfUrl: result.pdfUrl, status: 'ready' });

    } catch (renderError: any) {
      logger.error('Rendering failed', renderError);
      await docRef.update({ pdfStatus: 'error', pdfError: renderError.message });
      res.status(500).json({ error: 'Generation failed', details: renderError.message });
    }

  } catch (error: any) {
    logger.error('getReportPdf error', error);
    res.status(500).json({ error: error.message });
  }
});
