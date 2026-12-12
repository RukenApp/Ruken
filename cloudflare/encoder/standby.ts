// The encoder's class, standing by. The live `ruken` Worker holds the ClipEncoder namespace and its container, which
// V1 made, so the class must stay exported; V1's own class imports its games and file code, which comes back with
// slice 2. Until then every request to it answers 503 (Service Unavailable), and nothing else runs.
import { DurableObject } from "cloudflare:workers";

export class ClipEncoder extends DurableObject {
  override async fetch(_request: Request): Promise<Response> {
    return new Response("The encoder is standing by until clips come back.", { status: 503 });
  }
}
