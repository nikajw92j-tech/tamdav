import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const AchievementSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    description: { type: String, required: true },
    icon: { type: String, required: true },
    metric: { type: String, required: true },
    target: { type: Number, required: true, min: 1 },
    xpReward: { type: Number, default: 0 },
    order: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export type AchievementDoc = InferSchemaType<typeof AchievementSchema> & { _id: Types.ObjectId };
export const Achievement: Model<AchievementDoc> =
  (models.Achievement as Model<AchievementDoc>) || model<AchievementDoc>("Achievement", AchievementSchema);
