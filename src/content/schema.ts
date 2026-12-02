import { z } from "zod";

export const localizedTextSchema = z.object({
  zh: z.string().min(1),
  en: z.string().min(1),
});

const nonEmptyStringSchema = z.string().min(1);

/*
 * The detail page of a research area or project. Every field is optional:
 * whatever is missing is left off the page.
 * - body: paragraphs of the full introduction, in order.
 * - members / publications: ids from people.yaml / publications.yaml.
 */
const detailFields = {
  body: z.array(localizedTextSchema).default([]),
  members: z.array(nonEmptyStringSchema).default([]),
  publications: z.array(nonEmptyStringSchema).default([]),
};

export const siteConfigSchema = z.object({
  name: z.string().min(1),
  shortName: z.string().min(1),
  affiliation: localizedTextSchema,
  joinIntro: localizedTextSchema,
  nav: z
    .array(
      z.object({
        id: z.string().min(1),
        route: z.string().startsWith("/"),
        label: localizedTextSchema,
      }),
    )
    .min(1),
  researchAreas: z
    .array(
      z.object({
        id: z.string().min(1),
        number: z.string().min(1),
        title: localizedTextSchema,
        summary: localizedTextSchema.optional(),
        topics: z.array(z.string().min(1)).min(1),
        accent: z.enum(["blue", "violet", "coral"]),
        ...detailFields,
      }),
    )
    .min(1),
  contact: z.object({
    email: z.string().min(1),
    phone: z.string().min(1),
    phoneUrl: nonEmptyStringSchema,
    address: localizedTextSchema,
    mapUrl: nonEmptyStringSchema,
    mapEmbedUrl: nonEmptyStringSchema,
  }),
  social: z.array(
    z.object({
      label: z.string().min(1),
      url: nonEmptyStringSchema,
    }),
  ),
});

export const personSchema = z.object({
  id: z.string().min(1),
  name: localizedTextSchema,
  role: z.enum(["pi", "postdoc", "assistant", "phd", "master", "undergrad", "alumni"]),
  /** Alumni only: graduation year (western). Groups the alumni list. */
  graduated: z.number().int().min(1900).max(2200).optional(),
  /** What `role` doesn't say: rank, focus, or where an alumnus is now. Don't repeat the role. */
  title: localizedTextSchema.optional(),
  bio: localizedTextSchema.optional(),
  /** Path under public/, e.g. /media/people/yu-chen.jpg. Without it no avatar is drawn. */
  photo: nonEmptyStringSchema.optional(),
  links: z
    .object({
      email: nonEmptyStringSchema.optional(),
      github: nonEmptyStringSchema.optional(),
      scholar: nonEmptyStringSchema.optional(),
    })
    .optional(),
});

export const publicationSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  authors: z.array(z.string().min(1)).min(1),
  venue: z.string().min(1),
  year: z.number().int().min(1900).max(2200),
  tags: z.array(z.string().min(1)).default([]),
  featured: z.boolean().default(false),
  links: z
    .object({
      pdf: nonEmptyStringSchema.optional(),
      doi: nonEmptyStringSchema.optional(),
      code: nonEmptyStringSchema.optional(),
    })
    .optional(),
});

export const scheduleEntrySchema = z.object({
  id: z.string().min(1),
  weekOf: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected ISO date")
    .refine((value) => new Date(`${value}T00:00:00Z`).getUTCDay() === 1, {
      message: "weekOf must be a Monday",
    }),
  track: z.enum(["A", "B"]),
  presenterId: z.string().min(1),
  paper: z.object({
    title: z.string().min(1),
    venue: z.string().min(1).optional(),
    link: nonEmptyStringSchema.optional(),
  }),
});

const datasetBaseSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  fullName: z.string().min(1),
  description: localizedTextSchema,
});

export const datasetSchema = z.discriminatedUnion("type", [
  datasetBaseSchema.extend({
    type: z.literal("external"),
    url: nonEmptyStringSchema,
  }),
  datasetBaseSchema.extend({
    type: z.literal("download"),
    files: z
      .array(
        z.object({
          name: z.string().min(1),
          size: z.string().min(1),
          url: nonEmptyStringSchema,
        }),
      )
      .min(1),
  }),
]);

/*
 * Optional project media (planning/v0.1.1 §3.6). "No media" is the default
 * state. A video needs a poster (shown before play and if playback fails);
 * any media needs bilingual alt text.
 */
export const mediaSchema = z
  .object({
    video: nonEmptyStringSchema.optional(),
    poster: nonEmptyStringSchema.optional(),
    image: nonEmptyStringSchema.optional(),
    alt: localizedTextSchema,
  })
  .refine((media) => !media.video || media.poster, {
    message: "media.video requires media.poster",
  })
  .refine((media) => media.video || media.image, {
    message: "media needs a video or an image",
  });

export const projectSchema = z.object({
  id: z.string().min(1),
  /** researchAreas[].id — gives the project its accent colour. */
  area: z.string().min(1),
  title: localizedTextSchema,
  summary: localizedTextSchema,
  media: mediaSchema.optional(),
  link: nonEmptyStringSchema.optional(),
  ...detailFields,
});

export const peopleSchema = z.array(personSchema);
export const projectsSchema = z.array(projectSchema);
export const publicationsSchema = z.array(publicationSchema);
export const scheduleSchema = z.array(scheduleEntrySchema);
export const datasetsSchema = z.array(datasetSchema);

export type LocalizedText = z.infer<typeof localizedTextSchema>;
export type SiteConfig = z.infer<typeof siteConfigSchema>;
export type NavItem = SiteConfig["nav"][number];
export type ResearchArea = SiteConfig["researchAreas"][number];
export type Person = z.infer<typeof personSchema>;
export type Publication = z.infer<typeof publicationSchema>;
export type ScheduleEntry = z.infer<typeof scheduleEntrySchema>;
export type Dataset = z.infer<typeof datasetSchema>;
export type Project = z.infer<typeof projectSchema>;
