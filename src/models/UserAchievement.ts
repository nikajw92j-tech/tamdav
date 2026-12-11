import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const UserAchievementSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    achievementId: { type: Schema.Types.ObjectId, ref: "Achievement", required: true },
    key: { type: String, required: true },
    progress: { type: Number, default: 0 },
    unlockedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

UserAchievementSchema.index({ userId: 1, key: 1 }, { unique: true });
UserAchievementSchema.index({ userId: 1, unlockedAt: -1 });

export type UserAchievementDoc = InferSchemaType<typeof UserAchievementSchema> & { _id: Types.ObjectId };
export const UserAchievement: Model<UserAchievementDoc> =
  (models.UserAchievement as Model<UserAchievementDoc>) ||
  model<UserAchievementDoc>("UserAchievement", UserAchievementSchema);
