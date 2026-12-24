import mongoose from 'mongoose';

const integrationEventSchema = new mongoose.Schema({
  provider: { type: String, required: true },
  eventId: { type: String, required: true },
  eventType: { type: String, default: '' },
  processedAt: { type: Date, default: Date.now },
}, { timestamps: true });
integrationEventSchema.index({ provider: 1, eventId: 1 }, { unique: true });
export default mongoose.model('IntegrationEvent', integrationEventSchema);
