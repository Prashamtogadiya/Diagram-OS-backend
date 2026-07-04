/**
 * Response DTO mappers — the only shapes that leave the API.
 * Keeps credential fields and internal Mongo structure off the wire.
 */
import type { IUser } from '../models/user.model';
import type { IBoard } from '../models/board.model';
import type { IElement } from '../models/element.model';
import type { CanvasElement } from '../types';

export interface UserDto {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  isEmailVerified: boolean;
  provider: string;
  createdAt: Date;
}

export const toUserDto = (user: IUser): UserDto => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  avatarUrl: user.avatarUrl,
  isEmailVerified: user.isEmailVerified,
  provider: user.provider,
  createdAt: user.createdAt,
});

export interface BoardDto {
  id: string;
  name: string;
  description?: string;
  owner: string;
  members: { user: string; role: string }[];
  folder?: string;
  tags: string[];
  isStarred: boolean;
  isArchived: boolean;
  isLocked: boolean;
  thumbnailUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

export const toBoardDto = (board: IBoard, viewerId: string): BoardDto => ({
  id: board._id.toString(),
  name: board.name,
  description: board.description,
  owner: board.owner.toString(),
  members: board.members.map((m) => ({ user: m.user.toString(), role: m.role })),
  folder: board.folder,
  tags: board.tags,
  isStarred: board.starredBy.some((id) => id.toString() === viewerId),
  isArchived: board.isArchived,
  isLocked: board.isLocked,
  thumbnailUrl: board.thumbnailUrl,
  createdAt: board.createdAt,
  updatedAt: board.updatedAt,
});

export const toCanvasElement = (el: IElement): CanvasElement => ({
  id: el.elementId,
  type: el.type,
  x: el.x,
  y: el.y,
  width: el.width,
  height: el.height,
  rotation: el.rotation,
  zIndex: el.zIndex,
  opacity: el.opacity,
  locked: el.locked,
  groupId: el.groupId,
  style: el.style ?? {},
  data: el.data ?? {},
});
