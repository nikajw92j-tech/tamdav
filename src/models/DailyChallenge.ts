import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const DailyChallengeSchema = new Schema(
  {
    // UTC date key, e.g. "2026-12-11".
    date: { type: String, required: true, unique: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    locationIds: [{ type: Schema.Types.ObjectId, ref: "Location", required: true }],
  },
  { timestamps: true },
);

export type DailyChallengeDoc = InferSchemaType<typeof DailyChallengeSchema> & { _id: Types.ObjectId };
export const DailyChallenge: Model<DailyChallengeDoc> =
  (models.DailyChallenge as Model<DailyChallengeDoc>) ||
  model<DailyChallengeDoc>("DailyChallenge", DailyChallengeSchema);
