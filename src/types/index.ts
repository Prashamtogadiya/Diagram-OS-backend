/**
 * Shared backend types: JWT payloads, authenticated request, board roles,
 * and the canvas element contract mirrored by the frontend.
 */
import type { Request } from 'express';

/** Claims embedded in access/refresh JWTs. */
export interface TokenPayload {
  sub: string; // user id
  email: string;
}

/** Request enriched by the auth middleware. */
export interface AuthRequest extends Request {
  userId?: string;
  userEmail?: string;
}

/** Access level a user holds on a board. */
export type BoardRole = 'owner' | 'editor' | 'viewer';

/** Canvas element types — kept in sync with the frontend union. */
export type ElementType =
  | 'rect'
  | 'ellipse'
  | 'diamond'
  | 'triangle'
  | 'line'
  | 'arrow'
  | 'draw'
  | 'text'
  | 'sticky'
  | 'frame'
  | 'image'
  | 'code'
  | 'node'
  | 'table'
  | 'connector'
  | 'flow-process'
  | 'flow-decision'
  | 'flow-terminator'
  | 'flow-io'
  | 'swimlane';

/**
 * Persisted canvas element. `data` carries type-specific fields
 * (points, text, language, icon key, columns…) validated on the client;
 * the server treats it as an opaque, size-limited document.
 */
export interface CanvasElement {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  opacity: number;
  locked: boolean;
  groupId?: string;
  style: Record<string, unknown>;
  data: Record<string, unknown>;
}

/** Entry appended to a board's activity log. */
export interface ActivityEntry {
  userId: string;
  action: string;
  at: Date;
}
