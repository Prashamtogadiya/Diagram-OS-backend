/**
 * Invitation data access.
 */
import { BaseRepository } from './base.repository';
import { Invitation, type IInvitation } from '../models/invitation.model';

class InvitationRepository extends BaseRepository<IInvitation> {
  constructor() {
    super(Invitation);
  }

  listPendingForEmail(email: string): Promise<IInvitation[]> {
    return Invitation.find({ email, status: 'pending' })
      .populate('board', 'name')
      .populate('invitedBy', 'name avatarUrl')
      .exec();
  }
}

export const invitationRepository = new InvitationRepository();
