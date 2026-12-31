import { redactSensitive } from './security.js';

const LOG_LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };

function getMinLevel() {
  const raw = String(process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug')).toLowerCase();
  return LOG_LEVELS[raw] || LOG_LEVELS.info;
}

/**
 * Lightweight structured JSON logger (zero external dependencies) with secret redaction.
 * Outputs single-line JSON in production for log aggregators (Datadog, Loki, CloudWatch).
 */
function emit(level, scope, message, meta = null) {
  if (LOG_LEVELS[level] < getMinLevel()) return;
  const entry = {
    ts: new Date().toISOString(),
    level,
    scope,
    msg: redactSensitive(String(message ?? '')),
    ...(meta && typeof meta === 'object' ? { meta: redactSensitive(meta) } : {}),
  };

  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  debug: (scope, msg, meta) => emit('debug', scope, msg, meta),
  info: (scope, msg, meta) => emit('info', scope, msg, meta),
  warn: (scope, msg, meta) => emit('warn', scope, msg, meta),
  error: (scope, msg, meta) => emit('error', scope, msg, meta),
};
