export type StudioResource =
  | 'companies'
  | 'jobs'
  | 'resumes'
  | 'cover_letters'
  | 'contacts'
  | 'recommendations'
  | 'attachments'
  | 'snapshots'
  | 'all';

export interface StudioChangeEvent {
  type: 'change';
  resource: StudioResource;
  id?: string;
  source?: 'http' | 'mcp';
  timestamp: string;
}

type Listener = (event: StudioChangeEvent) => void;

export class StudioEventBus {
  private listeners = new Set<Listener>();

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(resource: StudioResource, id?: string, source: 'http' | 'mcp' = 'http') {
    const event: StudioChangeEvent = {
      type: 'change',
      resource,
      id,
      source,
      timestamp: new Date().toISOString(),
    };
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch {
        // ignore broken stream listeners
      }
    }
  }
}

/**
 * Best-effort notification from out-of-process stdio MCP server to a running local Hono server
 * so open browser tabs refresh live when a stdio agent mutates SQLite.
 */
export async function notifyLocalServer(
  resource: StudioResource,
  id?: string,
  baseUrl = process.env.STUDIO_URL ?? 'http://localhost:8787'
) {
  try {
    await fetch(`${baseUrl.replace(/\/+$/, '')}/api/events/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resource, id, source: 'mcp' }),
      signal: AbortSignal.timeout(400),
    });
  } catch {
    // Local web server might not be running; ignore silently.
  }
}
