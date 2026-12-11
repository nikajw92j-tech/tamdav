import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";
import { ROLES } from "@/lib/constants";

const UserSchema = new Schema(
  {
    username: { type: String, required: true, trim: true, minlength: 3, maxlength: 20 },
    // Lower-cased copy used for case-insensitive uniqueness.
    usernameLower: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: "user", index: true },
    suspended: { type: Boolean, default: false },
    // "preset:<name>" or an https image URL.
    avatar: { type: String, default: "preset:aurora", maxlength: 500 },
    bio: { type: String, default: "", maxlength: 160 },
    homeCountry: { type: String, default: "", maxlength: 60 },
    xp: { type: Number, default: 0, min: 0 },
    // Bumped to invalidate all existing sessions (logout everywhere / suspension).
    tokenVersion: { type: Number, default: 0 },
    lastActiveAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true },
);

UserSchema.index({ createdAt: -1 });

export type UserDoc = InferSchemaType<typeof UserSchema> & { _id: Types.ObjectId };
export const User: Model<UserDoc> = (models.User as Model<UserDoc>) || model<UserDoc>("User", UserSchema);
