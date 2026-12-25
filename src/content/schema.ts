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
        topics: z.array(z.string().min(1)).default([]),
        accent: z.enum(["blue", "violet", "coral", "teal", "amber", "pink"]),
        /** Past research results shown on the area's page (Chinese text). */
        works: z
          .array(
            z.object({
              title: z.string().min(1),
              description: z.string().min(1).optional(),
              /** Path under public/, e.g. /images/research/rvs-01.webp. */
              image: nonEmptyStringSchema.optional(),
            }),
          )
          .default([]),
        ...detailFields,
      }),
    )
    .min(1),
  /**
   * Call for papers of a conference the lab organises, shown on the home page
   * above the research areas until `hideAfter` (the last conference day).
   */
  callForPapers: z
    .object({
      acronym: z.string().min(1),
      name: z.string().min(1),
      theme: z.string().min(1).optional(),
      dates: localizedTextSchema,
      location: localizedTextSchema,
      hostNote: localizedTextSchema.optional(),
      url: nonEmptyStringSchema,
      cfpUrl: nonEmptyStringSchema.optional(),
      hideAfter: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      deadlines: z
        .array(
          z.object({
            label: localizedTextSchema,
            date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          }),
        )
        .default([]),
    })
    .optional(),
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
  /*
   * Professor's own page (/people/<id>, role "pi" only). All optional:
   * - interests: research interests, shown as tags.
   * - education / experience: timeline entries, newest first.
   * - authorName: how the name appears in publications.yaml authors
   *   (default: initials, e.g. "Huei-Yung Lin" → "H. Y. Lin").
   */
  interests: z.array(localizedTextSchema).default([]),
  education: z
    .array(z.object({ period: z.string().min(1), text: localizedTextSchema }))
    .default([]),
  experience: z
    .array(z.object({ period: z.string().min(1), text: localizedTextSchema }))
    .default([]),
  authorName: nonEmptyStringSchema.optional(),
});

export const publicationSchema = z.object({
  id: z.string().min(1),
  /** "paper" (default) or "patent"; patents use venue for the patent number. */
  type: z.enum(["paper", "patent"]).default("paper"),
  /** Patents only: where it was granted — us (default) or tw (Republic of China). */
  country: z.enum(["us", "tw"]).optional(),
  /** Papers only: journal (default), conference, book chapter, or thesis (a student's, supervised by the professor). */
  kind: z.enum(["journal", "conference", "book", "thesis"]).default("journal"),
  /** Theses only: ms (default) or phd. */
  degree: z.enum(["ms", "phd"]).optional(),
  title: z.string().min(1),
  authors: z.array(z.string().min(1)).min(1),
  /** Where it appeared: everything after the title in the citation. */
  venue: z.string().min(1),
  /** Leave out when the source gives no year; such items sort last. */
  year: z.number().int().min(1900).max(2200).optional(),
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

/**
 * A real calendar date that falls on a Monday. JS rolls impossible dates over
 * (2026-02-30 → 2026-03-02, a Monday), so the date must also round-trip.
 */
function isRealMonday(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value &&
    date.getUTCDay() === 1
  );
}

const mondaySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected ISO date")
  .refine(isRealMonday, { message: "Must be a real date that is a Monday" });

const talkSchema = z.object({
  presenter: z.string().min(1),
  title: z.string().min(1),
  venue: z.string().min(1).optional(),
  link: nonEmptyStringSchema.optional(),
});

/**
 * content/schedule.yaml: the talks in order, two per meeting (tracks A and B).
 * Meetings are every Monday from `start`, skipping the `cancelled` Mondays;
 * buildContent turns this into dated ScheduleEntry items.
 */
export const scheduleFileSchema = z.object({
  start: mondaySchema,
  cancelled: z
    .array(z.object({ date: mondaySchema, reason: localizedTextSchema.optional() }))
    .default([]),
  talks: z.array(z.array(talkSchema).min(1).max(2)).default([]),
});

export const scheduleEntrySchema = z.object({
  id: z.string().min(1),
  weekOf: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected ISO date")
    .refine(isRealMonday, { message: "weekOf must be a real date that is a Monday" }),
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

/* Chinese required, English optional: falls back to the Chinese text. */
const zhFirstTextSchema = z
  .object({ zh: z.string().min(1), en: z.string().min(1).optional() })
  .transform((text) => ({ zh: text.zh, en: text.en ?? text.zh }));

export const projectSchema = z.object({
  id: z.string().min(1),
  /** researchAreas[].id — gives the project its accent colour. Optional. */
  area: z.string().min(1).optional(),
  /** Official project name; English falls back to Chinese. */
  title: zhFirstTextSchema,
  summary: zhFirstTextSchema.optional(),
  media: mediaSchema.optional(),
  link: nonEmptyStringSchema.optional(),
  /** Project period as "YYYY-MM"; leave `end` out while the project is ongoing. */
  start: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "start must be YYYY-MM")
    .optional(),
  end: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "end must be YYYY-MM")
    .optional(),
  /** Funding agency, e.g. 國家科學及技術委員會. */
  funder: zhFirstTextSchema.optional(),
  /** The lab's role, e.g. 計畫主持人. */
  role: zhFirstTextSchema.optional(),
  ...detailFields,
});

const yearsEntrySchema = z.object({
  event: z.string().min(1),
  /** A year, or an ongoing span written "2016–present". */
  years: z
    .array(z.union([z.number().int(), z.string().regex(/^\d{4}–present$/u)]))
    .min(1),
});

/* content/professor.yaml — teaching and academic service. */
export const professorSchema = z.object({
  teaching: z
    .object({
      undergraduate: z.array(localizedTextSchema).default([]),
      graduate: z.array(localizedTextSchema).default([]),
    })
    .default({ undergraduate: [], graduate: [] }),
  service: z
    .object({
      organizing: z
        .array(z.object({ event: z.string().min(1), role: localizedTextSchema }))
        .default([]),
      editorialBoard: z.array(yearsEntrySchema).default([]),
    })
    .default({ organizing: [], editorialBoard: [] }),
});

export const peopleSchema = z.array(personSchema);
export const projectsSchema = z.array(projectSchema);
export const publicationsSchema = z.array(publicationSchema);
export const datasetsSchema = z.array(datasetSchema);

export type LocalizedText = z.infer<typeof localizedTextSchema>;
export type SiteConfig = z.infer<typeof siteConfigSchema>;
export type NavItem = SiteConfig["nav"][number];
export type ResearchArea = SiteConfig["researchAreas"][number];
export type Person = z.infer<typeof personSchema>;
export type Professor = z.infer<typeof professorSchema>;
export type Publication = z.infer<typeof publicationSchema>;
export type ScheduleEntry = z.infer<typeof scheduleEntrySchema>;
export type CancelledMeeting = { weekOf: string; reason?: LocalizedText };
export type Dataset = z.infer<typeof datasetSchema>;
export type Project = z.infer<typeof projectSchema>;
