/**
 * Version snapshot data access. List queries exclude the heavy
 * `elements` payload — it is only loaded for restore/diff.
 */
import { BaseRepository } from './base.repository';
import { Version, type IVersion } from '../models/version.model';

class VersionRepository extends BaseRepository<IVersion> {
  constructor() {
    super(Version);
  }

  listByBoard(boardId: string): Promise<IVersion[]> {
    return Version.find({ board: boardId })
      .select('-elements')
      .populate('author', 'name avatarUrl')
      .sort({ createdAt: -1 })
      .limit(50)
      .exec();
  }
}

export const versionRepository = new VersionRepository();
