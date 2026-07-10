/**
 * User profile operations.
 */
import { userRepository } from '../repositories/user.repository';
import { uploadService } from './upload.service';
import { ApiError } from '../utils/apiError';
import { toUserDto, type UserDto } from './dto';

export const userService = {
  async getProfile(userId: string): Promise<UserDto> {
    const user = await userRepository.findById(userId);
    if (!user) throw ApiError.notFound('User not found');
    return toUserDto(user);
  },

  async updateProfile(userId: string, updates: { name?: string }): Promise<UserDto> {
    const user = await userRepository.updateById(userId, updates);
    if (!user) throw ApiError.notFound('User not found');
    return toUserDto(user);
  },

  async updateAvatar(userId: string, buffer: Buffer, mimeType: string): Promise<UserDto> {
    const url = await uploadService.uploadImage(buffer, mimeType, `avatar-${userId}-${Date.now()}`);
    const user = await userRepository.updateById(userId, { avatarUrl: url });
    if (!user) throw ApiError.notFound('User not found');
    return toUserDto(user);
  },

  async search(query: string): Promise<UserDto[]> {
    // An empty/one-char query would regex-match essentially every account —
    // useless for the mention picker and a needless user-enumeration surface.
    const q = query.trim();
    if (q.length < 2) return [];
    const users = await userRepository.searchByNameOrEmail(q);
    return users.map(toUserDto);
  },
};
