/**
 * AdminAudit.js — Audit log tracking all administrative actions (chunk unflags, deletes, document re-ingests).
 */

import mongoose from 'mongoose';

const adminAuditSchema = new mongoose.Schema(
  {
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      enum: ['UNFLAG_CHUNK', 'DELETE_CHUNK', 'DELETE_DOCUMENT', 'REINGEST_DOCUMENT', 'UPLOAD_DOCUMENT'],
      required: true,
    },
    targetId: {
      type: String,
      required: true,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    ip: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

adminAuditSchema.index({ adminId: 1, createdAt: -1 });
adminAuditSchema.index({ action: 1 });

const AdminAudit = mongoose.model('AdminAudit', adminAuditSchema);
export default AdminAudit;
