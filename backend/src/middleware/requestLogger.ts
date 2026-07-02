import { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';

const logsDir = path.join(__dirname, '..', '..', 'logs');
const logFile = path.join(logsDir, 'requests.log');

try {
  fs.mkdirSync(logsDir, { recursive: true });
} catch (err) {
  console.error('Could not create logs directory:', err);
}

export default function requestLogger(req: Request, res: Response, next: NextFunction) {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    const entry = {
      timestamp: new Date().toISOString(),
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      duration,
      ip: req.ip,
      headers: {
        'user-agent': req.get('user-agent'),
        referer: req.get('referer')
      }
    };
    const line = JSON.stringify(entry) + '\n';
    fs.appendFile(logFile, line, err => { if (err) console.error('Failed to write request log:', err); });
    console.log(`${entry.method} ${entry.url} ${entry.status} ${duration}ms`);
  });
  next();
}
