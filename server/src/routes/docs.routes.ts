import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router, type Request, type Response } from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const candidatePaths = [
  path.resolve(__dirname, '../../../docs/openapi.yaml'),
  path.resolve(process.cwd(), 'docs/openapi.yaml'),
];

export const docsRouter = Router();

function readOpenApiYaml(): string {
  const openApiPath = candidatePaths.find((p) => fs.existsSync(p));
  if (!openApiPath) {
    throw new Error('OpenAPI specification file not found.');
  }
  return fs.readFileSync(openApiPath, 'utf-8');
}

docsRouter.get('/openapi.yaml', (_req: Request, res: Response, next) => {
  try {
    const raw = readOpenApiYaml();
    res.setHeader('Content-Type', 'application/yaml; charset=utf-8');
    res.status(200).send(raw);
  } catch (error) {
    next(error);
  }
});

const SWAGGER_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Sweety API Docs</title>
    <link
      rel="stylesheet"
      href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.18.2/swagger-ui.css"
      crossorigin="anonymous"
    />
    <style>
      html, body { margin: 0; padding: 0; background: #f8f6f2; }
      .swagger-ui .topbar { background-color: #092d32; }
      .swagger-ui .topbar .download-url-wrapper { display: none; }
    </style>
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script
      src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.18.2/swagger-ui-bundle.js"
      crossorigin="anonymous"
    ></script>
    <script
      src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.18.2/swagger-ui-standalone-preset.js"
      crossorigin="anonymous"
    ></script>
    <script>
      window.addEventListener('load', function () {
        window.ui = SwaggerUIBundle({
          url: '/api/openapi.yaml',
          dom_id: '#swagger-ui',
          deepLinking: true,
          presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
          layout: 'BaseLayout',
          tryItOutEnabled: true,
          persistAuthorization: true,
        });
      });
    </script>
  </body>
</html>`;

// Serve both /api/docs and /api/docs/ reliably on local Express and Vercel Serverless
docsRouter.get('/docs', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(SWAGGER_HTML);
});

docsRouter.get('/docs/', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(SWAGGER_HTML);
});
