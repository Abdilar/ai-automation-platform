import { z } from "zod";

export const JobDescriptionSchema = z.object({
  description: z.string().nullable(),
  companyDescription: z.string().nullable(),
  skills: z.array(z.string()),
  responsibilities: z.array(z.string()),
  requirements: z.array(z.string()),
  preferredQualifications: z.array(z.string()),
  benefits: z.array(z.string()),
  workMode: z.enum(["ONSITE", "REMOTE", "HYBRID"]).nullable(),
  visaSponsorship: z.enum(["AVAILABLE", "NOT_AVAILABLE"]).nullable(),
  salary: z.object({
    raw: z.string(),
    min: z.string().nullable(),
    max: z.string().nullable()
  }).nullable(),
  gender: z.enum(["MAN", "WOMAN"]).nullable(),
  category: z.string().nullable(),
  experience: z.object({
    raw: z.string(),
    minYears: z.string().nullable(),
    maxYears: z.string().nullable()
  }).nullable(),
  education: z.enum(["HIGH_SCHOOL", "ASSOCIATE", "BACHELOR", "MASTER", "PHD"]).nullable()
});

export type JobDescriptionType = z.infer<
  typeof JobDescriptionSchema
>;