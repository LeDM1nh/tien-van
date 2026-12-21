// Fetch a gzip-compressed static file and return its text. Works on any static host: if the host
// already decompressed it (Content-Encoding: gzip), the bytes are used as they are.
export async function fetchGzipText(url: string, signal?: AbortSignal): Promise<string> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  return gunzipText(bytes);
}

export async function gunzipText(bytes: Uint8Array): Promise<string> {
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return new TextDecoder('utf-8').decode(bytes);
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new TextDecoder('utf-8').decode(await new Response(stream).arrayBuffer());
}
