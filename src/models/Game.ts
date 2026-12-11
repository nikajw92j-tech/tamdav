import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";
import { CONTINENTS, GAME_MODES } from "@/lib/constants";

const GameSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    mode: { type: String, enum: GAME_MODES, required: true },
    filter: {
      countryCode: { type: String, uppercase: true },
      continent: { type: String, enum: CONTINENTS },
    },
    // null = unlimited (practice mode).
    totalRounds: { type: Number, default: null },
    // Locations chosen for this game, in round order. Never sent to the client.
    locationIds: [{ type: Schema.Types.ObjectId, ref: "Location" }],
    roundsCompleted: { type: Number, default: 0 },
    totalScore: { type: Number, default: 0 },
    maxScore: { type: Number, default: 0 },
    status: { type: String, enum: ["active", "completed", "abandoned"], default: "active" },
    // Competitive games count towards leaderboards (everything except practice).
    competitive: { type: Boolean, required: true },
    // UTC date key (YYYY-MM-DD) for daily challenge games.
    dailyDate: { type: String },
    xpEarned: { type: Number, default: 0 },
    completedAt: { type: Date },
  },
  { timestamps: true },
);

GameSchema.index({ userId: 1, createdAt: -1 });
GameSchema.index({ status: 1, competitive: 1, completedAt: -1 });
GameSchema.index({ mode: 1, dailyDate: 1, status: 1, totalScore: -1 });
// One official daily attempt per user per day, enforced by the database.
GameSchema.index(
  { userId: 1, dailyDate: 1 },
  { unique: true, partialFilterExpression: { mode: "daily", dailyDate: { $type: "string" } } },
);

export type GameDoc = InferSchemaType<typeof GameSchema> & { _id: Types.ObjectId; createdAt: Date };
export const Game: Model<GameDoc> = (models.Game as Model<GameDoc>) || model<GameDoc>("Game", GameSchema);
