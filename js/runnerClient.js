// Client for the OpenModComp Local Runner Bridge (http://127.0.0.1:8765).
// Manages health checks, pairing token storage, SSE log/batch streaming, and job cancellation.

const RUNNER_STORAGE_KEY = 'openmodcomp_runner_cfg_v1';

export class LocalRunnerClient {
  constructor() {
    const saved = this.#loadCfg();
    this.url = saved.url || 'http://127.0.0.1:8765';
    this.token = saved.token || '';
    this.threads = saved.threads ?? 0;

    this.connected = false;
    this.paired = false;
    this.env = null;
    this.running = false;
    this.lastError = '';
    this.logs = [];
    this.batches = [];
    this.lastResult = null;
    this.eventSource = null;
    this.listeners = new Set();
  }

  #loadCfg() {
    try {
      return JSON.parse(localStorage.getItem(RUNNER_STORAGE_KEY) || '{}');
    } catch (_) {
      return {};
    }
  }

  #saveCfg() {
    try {
      localStorage.setItem(RUNNER_STORAGE_KEY, JSON.stringify({
        url: this.url,
        token: this.token,
        threads: this.threads
      }));
    } catch (_) {
      // Ignore storage errors
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  #emit() {
    for (const fn of this.listeners) fn(this);
  }

  setConfig({ url, token, threads }) {
    if (url !== undefined) this.url = String(url).trim().replace(/\/+$/, '') || 'http://127.0.0.1:8765';
    if (token !== undefined) this.token = String(token).trim();
    if (threads !== undefined) this.threads = Math.max(0, parseInt(threads, 10) || 0);
    this.#saveCfg();
  }

  clearLogs() {
    this.logs = [];
    this.batches = [];
    this.lastResult = null;
    this.lastError = '';
    this.#emit();
  }

  async checkHealth() {
    this.lastError = '';
    try {
      const qs = this.token ? `?token=${encodeURIComponent(this.token)}` : '';
      const res = await fetch(`${this.url}/health${qs}`, { method: 'GET' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      this.connected = !!data.ok;
      this.paired = !!data.paired;
      this.env = data;
      this.running = !!data.running;
      this.#emit();
      return data;
    } catch (err) {
      this.connected = false;
      this.paired = false;
      this.env = null;
      this.running = false;
      this.lastError = `Cannot reach ${this.url}. Start openmodcomp_runner.py locally first.`;
      this.#emit();
      return null;
    }
  }

  async run(code, mode = 'run') {
    if (!this.token) {
      this.lastError = 'Paste the pairing token printed by openmodcomp_runner.py first.';
      this.#emit();
      return false;
    }
    this.lastError = '';
    this.logs = [];
    this.batches = [];
    this.lastResult = null;
    this.running = true;
    this.#emit();

    try {
      const res = await fetch(`${this.url}/run`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-OpenModComp-Token': this.token
        },
        body: JSON.stringify({ code, mode, threads: this.threads })
      });
      const data = await res.json();
      if (!res.ok) {
        this.running = false;
        this.lastError = data.error || `Runner returned HTTP ${res.status}`;
        this.#emit();
        return false;
      }

      this.#openStream(data.job_id);
      return true;
    } catch (err) {
      this.running = false;
      this.connected = false;
      this.lastError = `Connection failed: ${err.message}`;
      this.#emit();
      return false;
    }
  }

  #openStream(jobId) {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
    const streamUrl = `${this.url}/stream/${encodeURIComponent(jobId)}?token=${encodeURIComponent(this.token)}`;
    const es = new EventSource(streamUrl);
    this.eventSource = es;

    es.addEventListener('log', e => {
      try {
        const msg = JSON.parse(e.data);
        this.logs.push(msg);
        if (this.logs.length > 600) this.logs.shift();
        this.#emit();
      } catch (_) {}
    });

    es.addEventListener('batch', e => {
      try {
        const b = JSON.parse(e.data);
        this.batches.push(b);
        this.#emit();
      } catch (_) {}
    });

    es.addEventListener('result', e => {
      try {
        this.lastResult = JSON.parse(e.data);
        this.#emit();
      } catch (_) {}
    });

    es.addEventListener('status', e => {
      try {
        const st = JSON.parse(e.data);
        if (st.state === 'error' && st.message) {
          this.lastError = st.message;
        }
        this.#emit();
      } catch (_) {}
    });

    es.addEventListener('done', () => {
      this.running = false;
      es.close();
      this.eventSource = null;
      this.#emit();
    });

    es.onerror = () => {
      if (this.running) {
        this.running = false;
        this.lastError = 'Lost live stream connection to local runner.';
      }
      es.close();
      this.eventSource = null;
      this.#emit();
    };
  }

  async cancel() {
    try {
      await fetch(`${this.url}/cancel`, {
        method: 'POST',
        headers: { 'X-OpenModComp-Token': this.token }
      });
    } catch (_) {}
  }
}
