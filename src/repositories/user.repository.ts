/**
 * User data access. Selects hidden credential fields only where the
 * auth flows need them.
 */
import { BaseRepository } from './base.repository';
import { User, type IUser } from '../models/user.model';

class UserRepository extends BaseRepository<IUser> {
  constructor() {
    super(User);
  }

  findByEmail(email: string): Promise<IUser | null> {
    return User.findOne({ email }).exec();
  }

  findByEmailWithPassword(email: string): Promise<IUser | null> {
    return User.findOne({ email }).select('+password +refreshTokenHashes').exec();
  }

  findByIdWithTokens(id: string): Promise<IUser | null> {
    return User.findById(id).select('+refreshTokenHashes').exec();
  }

  findByVerifyTokenHash(hash: string): Promise<IUser | null> {
    return User.findOne({
      emailVerifyTokenHash: hash,
      emailVerifyExpires: { $gt: new Date() },
    })
      .select('+emailVerifyTokenHash +emailVerifyExpires')
      .exec();
  }

  findByResetTokenHash(hash: string): Promise<IUser | null> {
    return User.findOne({
      passwordResetTokenHash: hash,
      passwordResetExpires: { $gt: new Date() },
    })
      .select('+passwordResetTokenHash +passwordResetExpires +password')
      .exec();
  }

  searchByNameOrEmail(query: string, limit = 8): Promise<IUser[]> {
    const rx = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    return User.find({ $or: [{ name: rx }, { email: rx }] })
      .limit(limit)
      .exec();
  }
}

export const userRepository = new UserRepository();
