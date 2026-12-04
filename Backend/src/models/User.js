/**
 * User.js — User model with all PlacePrep AI profile fields.
 * Passwords stored as bcrypt hashes. Plain passwords never persisted.
 */

import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false, // never returned by default in queries
    },
    /** Academic profile */
    branch: { type: String, trim: true, default: '' },
    graduationYear: { type: Number, default: null },
    /** Placement preferences */
    targetCompanies: [{ type: String }],
    targetRole: { type: String, trim: true, default: '' },
    /** Adaptive learning */
    weakTopics: [{ type: String }],
    /** Admin flag */
    role: {
      type: String,
      enum: ['student', 'admin'],
      default: 'student',
    },
    /** Track onboarding completion */
    onboardingComplete: { type: Boolean, default: false },
    /** Avatar / initials fallback */
    avatarUrl: { type: String, default: '' },
  },
  {
    timestamps: true,
  }
);

const User = mongoose.model('User', userSchema);
export default User;
