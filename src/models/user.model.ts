/**
 * User account. Passwords are bcrypt-hashed; refresh tokens and one-time
 * tokens (verify / reset) are stored as SHA-256 hashes only.
 */
import { Schema, model, type Document, type Types } from 'mongoose';
import bcrypt from 'bcryptjs';

export interface IUser extends Document<Types.ObjectId> {
  name: string;
  email: string;
  password?: string;
  avatarUrl?: string;
  isEmailVerified: boolean;
  provider: 'local' | 'google' | 'github';
  refreshTokenHashes: string[];
  emailVerifyTokenHash?: string;
  emailVerifyExpires?: Date;
  passwordResetTokenHash?: string;
  passwordResetExpires?: Date;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidate: string): Promise<boolean>;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, index: true },
    password: { type: String, select: false },
    avatarUrl: { type: String },
    isEmailVerified: { type: Boolean, default: false },
    provider: { type: String, enum: ['local', 'google', 'github'], default: 'local' },
    refreshTokenHashes: { type: [String], default: [], select: false },
    emailVerifyTokenHash: { type: String, select: false },
    emailVerifyExpires: { type: Date, select: false },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
  },
  { timestamps: true },
);

/** Hash password on create/change. */
userSchema.pre('save', async function (next) {
  if (!this.isModified('password') || !this.password) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = function (candidate: string): Promise<boolean> {
  if (!this.password) return Promise.resolve(false);
  return bcrypt.compare(candidate, this.password);
};

export const User = model<IUser>('User', userSchema);
