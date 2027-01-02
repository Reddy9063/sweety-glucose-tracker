import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router, type NextFunction, type Request, type Response } from 'express';
import swaggerUi from 'swagger-ui-express';
import { parse } from 'yaml';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const candidatePaths = [
  path.resolve(__dirname, '../../../docs/openapi.yaml'),
  path.resolve(process.cwd(), 'docs/openapi.yaml'),
];

export const docsRouter = Router();

function loadSpec() {
  const openApiPath = candidatePaths.find((p) => fs.existsSync(p));
  if (!openApiPath) {
    throw new Error('OpenAPI specification file not found.');
  }
  const raw = fs.readFileSync(openApiPath, 'utf-8');
  return { raw, document: parse(raw) as Record<string, unknown> };
}

docsRouter.get('/openapi.yaml', (_req, res, next) => {
  try {
    const { raw } = loadSpec();
    res.setHeader('Content-Type', 'application/yaml; charset=utf-8');
    res.status(200).send(raw);
  } catch (error) {
    next(error);
  }
});

docsRouter.use('/docs', swaggerUi.serve, (req: Request, res: Response, next: NextFunction) => {
  try {
    const { document } = loadSpec();
    const handler = swaggerUi.setup(document, {
      customSiteTitle: 'Sweety API Docs',
    });
    handler(req, res, next);
  } catch (error) {
    next(error);
  }
});
