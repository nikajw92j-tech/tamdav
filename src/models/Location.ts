import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";
import { CATEGORIES, CONTINENTS, DIFFICULTIES } from "@/lib/constants";

export const MAX_GALLERY_PHOTOS = 4; // + the main photo = up to 5 per place

const GalleryPhotoSchema = new Schema(
  {
    imageUrl: { type: String, required: true, trim: true },
    imageSource: { type: String, required: true, trim: true },
    imageAttribution: { type: String, required: true, trim: true, maxlength: 600 },
    license: { type: String, default: "", maxlength: 80 },
  },
  { _id: false },
);

const LocationSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    country: { type: String, required: true, trim: true, maxlength: 80 },
    countryCode: { type: String, required: true, uppercase: true, minlength: 2, maxlength: 2 },
    continent: { type: String, required: true, enum: CONTINENTS },
    latitude: { type: Number, required: true, min: -90, max: 90 },
    longitude: { type: Number, required: true, min: -180, max: 180 },
    imageUrl: { type: String, required: true, trim: true },
    imageSource: { type: String, required: true, trim: true },
    imageAttribution: { type: String, required: true, trim: true, maxlength: 600 },
    license: { type: String, default: "", maxlength: 80 },
    /** Extra photos of the same place, shown alongside the main one during a round. */
    gallery: {
      type: [GalleryPhotoSchema],
      default: [],
      validate: { validator: (v: unknown[]) => v.length <= MAX_GALLERY_PHOTOS, message: "Too many gallery photos." },
    },
    difficulty: { type: String, enum: DIFFICULTIES, default: "medium" },
    category: { type: String, enum: CATEGORIES, required: true },
    description: { type: String, default: "", maxlength: 500 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

LocationSchema.index({ isActive: 1, continent: 1 });
LocationSchema.index({ isActive: 1, countryCode: 1 });
// The seed script de-duplicates on this key.
LocationSchema.index({ name: 1, countryCode: 1 }, { unique: true });

export type LocationDoc = InferSchemaType<typeof LocationSchema> & { _id: Types.ObjectId };
export const Location: Model<LocationDoc> =
  (models.Location as Model<LocationDoc>) || model<LocationDoc>("Location", LocationSchema);
