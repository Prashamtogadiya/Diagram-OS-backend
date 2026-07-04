/**
 * Template data access.
 */
import { BaseRepository } from './base.repository';
import { Template, type ITemplate } from '../models/template.model';

class TemplateRepository extends BaseRepository<ITemplate> {
  constructor() {
    super(Template);
  }

  listVisible(userId: string): Promise<ITemplate[]> {
    return Template.find({ $or: [{ isPublic: true }, { author: userId }] })
      .select('-elements')
      .sort({ createdAt: -1 })
      .exec();
  }
}

export const templateRepository = new TemplateRepository();
