import { monitorEventLoopDelay } from 'node:perf_hooks';

const durationBuckets = [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10] as const;

type RequestMetric = {
  method: string;
  route: string;
  status: string;
  total: number;
  count: number;
  sum: number;
  buckets: number[];
};

const requests = new Map<string, RequestMetric>();
let loopDelay: ReturnType<typeof monitorEventLoopDelay> | undefined;

function getLoopDelay() {
  if (!loopDelay && typeof monitorEventLoopDelay === 'function') {
    loopDelay = monitorEventLoopDelay({ resolution: 20 });
    loopDelay.enable();
  }
  return loopDelay;
}

function escapeLabel(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

function formatLabels(labels: Record<string, string>) {
  return Object.entries(labels)
    .map(([key, value]) => `${key}="${escapeLabel(value)}"`)
    .join(',');
}

function metricLine(name: string, labels: Record<string, string>, value: number) {
  return `${name}{${formatLabels(labels)}} ${Number.isFinite(value) ? value : 0}`;
}

export function recordHttpRequest(method: string, route: string, status: number, durationSeconds: number) {
  const normalizedMethod = method.toUpperCase();
  const normalizedRoute = route || 'unmatched';
  const normalizedStatus = String(status);
  const key = `${normalizedMethod}\u0000${normalizedRoute}\u0000${normalizedStatus}`;
  let entry = requests.get(key);
  if (!entry) {
    entry = {
      method: normalizedMethod,
      route: normalizedRoute,
      status: normalizedStatus,
      total: 0,
      count: 0,
      sum: 0,
      buckets: durationBuckets.map(() => 0),
    };
    requests.set(key, entry);
  }
  entry.total += 1;
  entry.count += 1;
  entry.sum += Math.max(0, durationSeconds);
  for (let index = 0; index < durationBuckets.length; index += 1) {
    if (durationSeconds <= durationBuckets[index]) entry.buckets[index] += 1;
  }
}

export function renderMetrics(options: { dbUp: number }) {
  const lines: string[] = [];
  const entries = [...requests.values()].sort((left, right) =>
    `${left.method}|${left.route}|${left.status}`.localeCompare(`${right.method}|${right.route}|${right.status}`)
  );

  lines.push('# HELP kitabsetu_http_requests_total Total HTTP requests handled by the KitabSetu web app.');
  lines.push('# TYPE kitabsetu_http_requests_total counter');
  for (const entry of entries) {
    lines.push(metricLine('kitabsetu_http_requests_total', {
      method: entry.method,
      route: entry.route,
      status: entry.status,
    }, entry.total));
  }

  lines.push('# HELP kitabsetu_http_request_duration_seconds HTTP request duration in seconds.');
  lines.push('# TYPE kitabsetu_http_request_duration_seconds histogram');
  for (const entry of entries) {
    const baseLabels = { method: entry.method, route: entry.route, status: entry.status };
    for (let index = 0; index < durationBuckets.length; index += 1) {
      lines.push(metricLine('kitabsetu_http_request_duration_seconds_bucket', {
        ...baseLabels,
        le: String(durationBuckets[index]),
      }, entry.buckets[index]));
    }
    lines.push(metricLine('kitabsetu_http_request_duration_seconds_bucket', { ...baseLabels, le: '+Inf' }, entry.count));
    lines.push(metricLine('kitabsetu_http_request_duration_seconds_sum', baseLabels, entry.sum));
    lines.push(metricLine('kitabsetu_http_request_duration_seconds_count', baseLabels, entry.count));
  }

  const histogram = getLoopDelay();
  lines.push('# HELP kitabsetu_event_loop_lag_seconds Node.js event loop delay in seconds.');
  lines.push('# TYPE kitabsetu_event_loop_lag_seconds gauge');
  for (const quantile of ['0.5', '0.9', '0.99']) {
    const percentile = Number(quantile) * 100;
    let lag = 0;
    try {
      const nanoseconds = histogram?.percentile(percentile) ?? 0;
      lag = Number.isFinite(nanoseconds) ? nanoseconds / 1e9 : 0;
    } catch {
      lag = 0;
    }
    lines.push(metricLine('kitabsetu_event_loop_lag_seconds', { quantile }, lag));
  }

  const memory = process.memoryUsage();
  const cpu = process.cpuUsage();
  lines.push('# HELP kitabsetu_database_up Whether the app can query PostgreSQL (1 = up, 0 = down).');
  lines.push('# TYPE kitabsetu_database_up gauge');
  lines.push(`kitabsetu_database_up ${options.dbUp ? 1 : 0}`);

  lines.push('# HELP kitabsetu_process_info Static information about the running KitabSetu web process.');
  lines.push('# TYPE kitabsetu_process_info gauge');
  lines.push(metricLine('kitabsetu_process_info', { service: 'kitabsetu-web-api', node_version: process.version }, 1));

  lines.push('# HELP process_resident_memory_bytes Resident memory size in bytes.');
  lines.push('# TYPE process_resident_memory_bytes gauge');
  lines.push(`process_resident_memory_bytes ${memory.rss}`);

  lines.push('# HELP nodejs_heap_size_used_bytes Process heap space used in bytes.');
  lines.push('# TYPE nodejs_heap_size_used_bytes gauge');
  lines.push(`nodejs_heap_size_used_bytes ${memory.heapUsed}`);

  lines.push('# HELP nodejs_heap_size_total_bytes Process heap space allocated in bytes.');
  lines.push('# TYPE nodejs_heap_size_total_bytes gauge');
  lines.push(`nodejs_heap_size_total_bytes ${memory.heapTotal}`);

  lines.push('# HELP process_cpu_user_seconds_total Total user CPU time spent in seconds.');
  lines.push('# TYPE process_cpu_user_seconds_total counter');
  lines.push(`process_cpu_user_seconds_total ${cpu.user / 1e6}`);

  lines.push('# HELP process_cpu_system_seconds_total Total system CPU time spent in seconds.');
  lines.push('# TYPE process_cpu_system_seconds_total counter');
  lines.push(`process_cpu_system_seconds_total ${cpu.system / 1e6}`);

  lines.push('# HELP process_start_time_seconds Start time of the process since unix epoch in seconds.');
  lines.push('# TYPE process_start_time_seconds gauge');
  lines.push(`process_start_time_seconds ${Math.floor((Date.now() - process.uptime() * 1000) / 1000)}`);

  return `${lines.join('\n')}\n`;
}
