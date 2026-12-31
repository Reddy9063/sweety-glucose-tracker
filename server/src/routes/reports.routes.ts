import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  getDailyReport,
  getMonthToDateReport,
  getPreviousMonthReport,
} from '../services/reports.service.js';
import {
  dailyReportQuerySchema,
  periodReportQuerySchema,
  type DailyReportQuery,
  type PeriodReportQuery,
} from '../validators/reports.schema.js';

export const reportsRouter = Router();

reportsRouter.use(requireAuth);

reportsRouter.get('/daily', validate({ query: dailyReportQuerySchema }), async (req, res, next) => {
  try {
    const { date } = req.query as unknown as DailyReportQuery;
    const report = await getDailyReport(req.user!.id, date);
    res.status(200).json({ report });
  } catch (error) {
    next(error);
  }
});

reportsRouter.get(
  '/month-to-date',
  validate({ query: periodReportQuerySchema }),
  async (req, res, next) => {
    try {
      const { asOf } = req.query as unknown as PeriodReportQuery;
      const report = await getMonthToDateReport(req.user!.id, asOf);
      res.status(200).json({ report });
    } catch (error) {
      next(error);
    }
  },
);

reportsRouter.get(
  '/previous-month',
  validate({ query: periodReportQuerySchema }),
  async (req, res, next) => {
    try {
      const { asOf } = req.query as unknown as PeriodReportQuery;
      const report = await getPreviousMonthReport(req.user!.id, asOf);
      res.status(200).json({ report });
    } catch (error) {
      next(error);
    }
  },
);
