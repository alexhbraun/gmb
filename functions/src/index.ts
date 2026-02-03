import { onRequest } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import { generateReport } from './audits';
import { getReport } from './audits';
import { getReportPdf } from './pdf';

export { getReportPdf };

export const generate = onRequest({ cors: true, timeoutSeconds: 60, region: 'us-central1' }, async (req, res) => {
  try {
    const result = await generateReport(req.body);
    res.json(result);
  } catch (error: any) {
    logger.error('Generate error', error);
    res.status(500).json({ error: error.message });
  }
});

export const report = onRequest({ cors: true, region: 'us-central1' }, async (req, res) => {
  try {
    const reportId = req.query.id as string;
    if (!reportId) {
      res.status(400).send('Missing report ID');
      return;
    }
    const result = await getReport(reportId);
    res.json(result);
  } catch (error: any) {
    logger.error('Report error', error);
    res.status(500).json({ error: error.message });
  }
});
