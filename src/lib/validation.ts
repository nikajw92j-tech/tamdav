import { z } from "zod";
import { AVATAR_PRESETS, CATEGORIES, CONTINENTS, DIFFICULTIES, GAME_MODES, ROLES } from "./constants";

const RESERVED_USERNAMES = new Set(["profile", "admin", "me", "api", "system", "root", "moderator"]);

export const usernameSchema = z
  .string()
  .trim()
  .min(3, "Username must be at least 3 characters.")
  .max(20, "Username must be at most 20 characters.")
  .regex(/^[A-Za-z0-9_.-]+$/, "Use only letters, numbers, dots, dashes and underscores.")
  .refine((u) => !RESERVED_USERNAMES.has(u.toLowerCase()), "That username is reserved.");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password is too long.")
  .regex(/[A-Za-z]/, "Password must contain a letter.")
  .regex(/[0-9]/, "Password must contain a number.");

export const registerSchema = z
  .object({
    username: usernameSchema,
    email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.")).pipe(z.string().max(254)),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  // Users can sign in with either email or username.
  identifier: z.string().trim().min(1, "Enter your email or username.").max(254),
  password: z.string().min(1, "Enter your password.").max(128),
});

const httpsUrl = z.url({ protocol: /^https$/, message: "Must be a valid https URL." }).max(500);
const longHttpsUrl = z.url({ protocol: /^https$/, message: "Must be a valid https URL." }).max(2048);

export const avatarSchema = z.union([
  z.enum(AVATAR_PRESETS.map((p) => `preset:${p}`) as [string, ...string[]]),
  httpsUrl,
]);

export const profileUpdateSchema = z
  .object({
    username: usernameSchema.optional(),
    avatar: avatarSchema.optional(),
    bio: z.string().trim().max(160, "Bio must be at most 160 characters.").optional(),
    homeCountry: z.string().trim().max(60).optional(),
  })
  .strict();

export const createGameSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("classic") }),
  z.object({ mode: z.literal("practice"), continent: z.enum(CONTINENTS).optional() }),
  z.object({ mode: z.literal("daily") }),
  z.object({
    mode: z.literal("country"),
    countryCode: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "Choose a valid country."),
  }),
  z.object({ mode: z.literal("continent"), continent: z.enum(CONTINENTS) }),
]);

export const guessSchema = z.object({
  roundNumber: z.number().int().min(1).max(10000),
  lat: z.number({ error: "Place a marker on the map first." }).finite().min(-90).max(90),
  lng: z.number({ error: "Place a marker on the map first." }).finite().min(-180).max(180),
});

export const galleryPhotoSchema = z.object({
  imageUrl: longHttpsUrl,
  imageSource: longHttpsUrl,
  imageAttribution: z.string().trim().min(3, "Attribution is required.").max(600),
  license: z.string().trim().max(80).optional().default(""),
});

const locationBaseSchema = z.object({
  name: z.string().trim().min(2).max(120),
  country: z.string().trim().min(2).max(80),
  countryCode: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "Use a 2-letter ISO country code."),
  continent: z.enum(CONTINENTS),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  imageUrl: longHttpsUrl,
  imageSource: longHttpsUrl,
  imageAttribution: z.string().trim().min(3, "Attribution is required.").max(600),
  license: z.string().trim().max(80),
  gallery: z.array(galleryPhotoSchema).max(4, "Up to 4 extra photos (5 in total)."),
  difficulty: z.enum(DIFFICULTIES),
  category: z.enum(CATEGORIES),
  description: z.string().trim().max(500),
  isActive: z.boolean(),
});

/** Creating a location: optional fields get defaults. */
export const locationInputSchema = locationBaseSchema.extend({
  license: locationBaseSchema.shape.license.optional().default(""),
  gallery: locationBaseSchema.shape.gallery.optional().default([]),
  description: locationBaseSchema.shape.description.optional().default(""),
  isActive: locationBaseSchema.shape.isActive.optional().default(true),
});
/** Updating a location: only the fields that are sent change (no defaults). */
export const locationUpdateSchema = locationBaseSchema.partial();

export const adminUserUpdateSchema = z
  .object({
    role: z.enum(ROLES).optional(),
    suspended: z.boolean().optional(),
  })
  .strict()
  .refine((d) => d.role !== undefined || d.suspended !== undefined, "Nothing to update.");

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const leaderboardQuerySchema = paginationSchema.extend({
  period: z.enum(["daily", "weekly", "monthly", "all"]).default("all"),
});

export const gameModeSchema = z.enum(GAME_MODES);
