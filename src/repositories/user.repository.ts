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

  /**
   * Atomically consume a refresh-token hash. Returns false when the hash
   * was not present (already rotated or never issued). Atomic ops avoid
   * the optimistic-lock VersionError that doc.save() hits when two
   * refresh requests race on the same user.
   */
  async consumeRefreshHash(id: string, hash: string): Promise<boolean> {
    const res = await User.updateOne(
      { _id: id, refreshTokenHashes: hash },
      { $pull: { refreshTokenHashes: hash } },
    ).exec();
    return res.modifiedCount === 1;
  }

  /** Append a refresh hash, keeping only the newest `max` sessions. */
  async pushRefreshHash(id: string, hash: string, max: number): Promise<void> {
    await User.updateOne(
      { _id: id },
      { $push: { refreshTokenHashes: { $each: [hash], $slice: -max } } },
    ).exec();
  }

  /** Drop every session (token reuse detected / password reset). */
  async clearRefreshHashes(id: string): Promise<void> {
    await User.updateOne({ _id: id }, { $set: { refreshTokenHashes: [] } }).exec();
  }

  searchByNameOrEmail(query: string, limit = 8): Promise<IUser[]> {
    const rx = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    return User.find({ $or: [{ name: rx }, { email: rx }] })
      .limit(limit)
      .exec();
  }
}

export const userRepository = new UserRepository();
