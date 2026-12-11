import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const RoundSchema = new Schema(
  {
    gameId: { type: Schema.Types.ObjectId, ref: "Game", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    roundNumber: { type: Number, required: true, min: 1 },
    locationId: { type: Schema.Types.ObjectId, ref: "Location", required: true },
    status: { type: String, enum: ["pending", "guessed"], default: "pending" },
    guess: {
      lat: { type: Number, min: -90, max: 90 },
      lng: { type: Number, min: -180, max: 180 },
    },
    distanceKm: { type: Number },
    score: { type: Number, min: 0, max: 5000 },
    // Small denormalised copies for fast statistics (avoids joins on every chart).
    continent: { type: String },
    countryCode: { type: String },
    competitive: { type: Boolean, default: true },
    startedAt: { type: Date, default: () => new Date() },
    guessedAt: { type: Date },
    timeTakenMs: { type: Number },
  },
  { timestamps: true },
);

// Exactly one round document per game round: prevents duplicate rounds.
RoundSchema.index({ gameId: 1, roundNumber: 1 }, { unique: true });
RoundSchema.index({ userId: 1, status: 1, guessedAt: -1 });
RoundSchema.index({ locationId: 1, status: 1 });
RoundSchema.index({ status: 1, guessedAt: -1 });

export type RoundDoc = InferSchemaType<typeof RoundSchema> & { _id: Types.ObjectId };
export const Round: Model<RoundDoc> = (models.Round as Model<RoundDoc>) || model<RoundDoc>("Round", RoundSchema);
