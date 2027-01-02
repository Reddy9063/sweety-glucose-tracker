import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createReading,
  deleteReading,
  exportReadingsCsv,
  getReadingById,
  getReadingsByDate,
  listReadings,
  updateReading,
} from '../services/readings.service.js';
import {
  createReadingSchema,
  dateParamSchema,
  listReadingsQuerySchema,
  updateReadingSchema,
  uuidParamSchema,
  type ListReadingsQuery,
} from '../validators/readings.schema.js';

export const readingsRouter = Router();

readingsRouter.use(requireAuth);

readingsRouter.get('/', validate({ query: listReadingsQuerySchema }), async (req, res, next) => {
  try {
    const query = req.query as unknown as ListReadingsQuery;
    const data = await listReadings(req.user!.id, query);
    res.status(200).json(data);
  } catch (error) {
    next(error);
  }
});

readingsRouter.get('/export', validate({ query: listReadingsQuerySchema }), async (req, res, next) => {
  try {
    const query = req.query as unknown as ListReadingsQuery;
    const csv = await exportReadingsCsv(req.user!.id, query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="sweety-readings.csv"');
    res.status(200).send(csv);
  } catch (error) {
    next(error);
  }
});

readingsRouter.get('/date/:date', validate({ params: dateParamSchema }), async (req, res, next) => {
  try {
    const date = req.params.date as string;
    const data = await getReadingsByDate(req.user!.id, date);
    res.status(200).json(data);
  } catch (error) {
    next(error);
  }
});

readingsRouter.get('/:id', validate({ params: uuidParamSchema }), async (req, res, next) => {
  try {
    const id = req.params.id as string;
    const reading = await getReadingById(req.user!.id, id);
    res.status(200).json({ reading });
  } catch (error) {
    next(error);
  }
});

readingsRouter.post('/', validate({ body: createReadingSchema }), async (req, res, next) => {
  try {
    const reading = await createReading(req.user!.id, req.body);
    res.status(201).json({ reading });
  } catch (error) {
    next(error);
  }
});

readingsRouter.put(
  '/:id',
  validate({ params: uuidParamSchema, body: updateReadingSchema }),
  async (req, res, next) => {
    try {
      const id = req.params.id as string;
      const reading = await updateReading(req.user!.id, id, req.body);
      res.status(200).json({ reading });
    } catch (error) {
      next(error);
    }
  },
);

readingsRouter.patch(
  '/:id',
  validate({ params: uuidParamSchema, body: updateReadingSchema }),
  async (req, res, next) => {
    try {
      const id = req.params.id as string;
      const reading = await updateReading(req.user!.id, id, req.body);
      res.status(200).json({ reading });
    } catch (error) {
      next(error);
    }
  },
);

readingsRouter.delete('/:id', validate({ params: uuidParamSchema }), async (req, res, next) => {
  try {
    const id = req.params.id as string;
    await deleteReading(req.user!.id, id);
    res.status(200).json({ deleted: true, id });
  } catch (error) {
    next(error);
  }
});
