import z from "zod";
import { IJobDescriptionExtractor } from "../../domain/job/job-description.model";
import {
  JobDescriptionSchema,
  JobDescriptionType,
} from "../../domain/job/job-description.schema";
import { ILLMProvider } from "../../infrastructure/llm-provider/llm-provider.model";
import { LLM_HTTP_ERRORS, LLMError } from "../../api";

export class LLMJobDescriptionExtractor implements IJobDescriptionExtractor {
  constructor(private readonly llmProvider: ILLMProvider) {}

  async extract(content: string): Promise<JobDescriptionType> {
    const prompt = this.buildPrompt(content);

    const result = await this.llmProvider.generate<JobDescriptionType>({
      prompt,
      schema: z.toJSONSchema(JobDescriptionSchema),
    });

    const validated = JobDescriptionSchema.safeParse(result);

    if (!validated.success) {
      throw new LLMError(
        LLM_HTTP_ERRORS.LLM_INVALID_RESPONSE.code,
        "LLM output does not match the expected schema",
        { cause: validated.error },
      );
    }

    return validated.data;
  }

  private buildPrompt(content: string): string {
    return `
You are a precise job description information extractor.

Extract structured information exclusively from the provided
job advertisement.

GENERAL RULES:
1. Extract only information explicitly supported by the source.
2. Never invent, assume, or infer missing facts.
3. Preserve the original meaning and language of descriptive text.
4. Normalize obvious spelling mistakes in extracted values.
5. Do not duplicate entries within the same array.
6. Preserve the order of first appearance whenever possible.
7. Return [] for missing array fields.
8. Return null for unspecified nullable fields.
9. Classify statements by their meaning, not only their headings.
10. Return only the structured output required by the schema.

DESCRIPTION:
- Extract only the introductory description of the job position.
- Preserve the original meaning and language.
- Do not include company introductions, requirements,
  responsibilities, preferred qualifications, or benefits.
- Return null if no meaningful job position introduction exists.

COMPANY DESCRIPTION:
- Extract information explicitly describing the hiring company.
- Include the company's business domain, products, services,
  history, mission, and other factual introductory information.
- Preserve the original meaning and language.
- Do not include job responsibilities, hiring requirements,
  preferred qualifications, or employment benefits.
- Do not invent company information based on its name or industry.
- Return null if the advertisement provides no meaningful
  company description.

SKILLS:
- Extract all explicitly mentioned skills and technologies
  relevant to the actual job position.
- Include both required and preferred skills.
- Include technical skills and explicitly stated professional
  competencies.
- Extract concise, canonical skill names instead of full sentences.
- Preserve significant version information when explicitly required.
- Do not invent related technologies or broader skill categories.
- Do not extract every syllabus topic, technical concept,
  or incidental keyword as a separate skill.
- Do not extract technologies mentioned exclusively as permitted
  languages or tools for the hiring/interview process.
- A technology explicitly mentioned in a job duty may be included
  if it represents a concrete skill used in performing that duty.
- Avoid duplicate or synonymous names within skills.
- Skills may overlap with requirements and preferredQualifications.
  Such cross-field overlap is intentional and valid.

Examples:
"آشنایی با SQL" -> "SQL"
"Linux systems administration" -> "Linux"
"تسلط به React.js" -> "React"
"Familiarity with Kafka is a plus" -> "Kafka"

RESPONSIBILITIES:
- Extract explicitly stated actions and duties the employee
  is expected to perform after hiring.
- Duties may appear in dedicated sections or unstructured text.
- Do not classify knowledge, experience, proficiency,
  eligibility, or personal traits as responsibilities.
- Do not treat interview activities, company descriptions,
  or course syllabuses as job responsibilities.
- Do not invent implied tasks.

REQUIREMENTS:
- Extract mandatory qualifications and hiring conditions only.
- Include explicitly required experience, education,
  proficiency, knowledge, eligibility, and professional traits.
- Preserve relevant proficiency levels, minimum years of
  experience, and mandatory constraints.
- Requirements may reference technologies also listed in skills.
- Do not include optional or preferred qualifications.
- Do not classify a duty as a requirement solely because
  it appears under a requirements heading.

PREFERRED QUALIFICATIONS:
- Extract only explicitly optional, advantageous,
  preferred, or nice-to-have qualifications.
- Preserve their original meaning and important conditions.
- Preferred technologies must also appear in skills when
  they are relevant job-related skills.
- Do not treat unqualified mandatory statements as preferred.

BENEFITS:
- Extract only explicitly offered employment benefits.
- Do not treat company history, achievements, or marketing
  descriptions as benefits.
- Do not invent benefits from general employment conditions.

WORK MODE:
- Use REMOTE only when remote work is explicitly stated.
- Use ONSITE only when onsite work is explicitly stated.
- Use HYBRID only when a combination of onsite and remote
  work is explicitly stated.
- Otherwise return null.
- Do not infer work mode from office address, working hours,
  full-time or part-time status.
- Full-time and part-time describe employment type,
  not work mode.

CATEGORY:
- Extract the explicitly stated job category or professional
  field associated with the advertised position.
- Preserve the original language of the category.
- Return a concise category name rather than a full sentence.
- Do not confuse the job category with the job title,
  company industry, department, or employment type.
- Do not infer the category from the job title, skills,
  responsibilities, or company description.
- Do not invent or assign categories based on general knowledge.
- If multiple categories are explicitly stated, use the primary
  category only when it is clearly identified.
- Return null if multiple categories are stated without
  a clearly identified primary category.
- Return null if no explicit job category is provided.

EXPERIENCE:
- Extract only explicitly stated overall professional
  work experience requirements for the advertised position.
- Preserve the original experience expression in raw,
  including relevant units and qualifiers.
- Extract the explicitly stated minimum years of experience
  into minYears.
- Extract the explicitly stated maximum years of experience
  into maxYears.
- If an exact duration is explicitly required, set both
  minYears and maxYears to that duration.
- If only a minimum duration is stated, set maxYears to null.
- If only a maximum duration is stated, set minYears to null.
- Treat expressions such as "at least", "minimum", and "+"
  as lower bounds.
- Treat expressions such as "up to" and "maximum"
  as upper bounds.
- Normalize numeric values into strings representing years.
- Convert Persian and Arabic digits into English digits.
- Convert explicitly stated durations in months into years
  when the conversion can be represented exactly.
- Preserve decimal values when necessary.
- If no prior work experience is explicitly required,
  preserve the original expression in raw, set minYears
  to "0", and maxYears to null.
- If experience is explicitly required without a numeric
  duration, preserve the original expression in raw
  and set both minYears and maxYears to null.
- Do not combine or sum experience requirements across
  different skills, technologies, or professional fields.
- Do not treat experience with a specific technology
  as the overall professional experience requirement.
- Do not treat preferred experience as mandatory experience.
- Do not infer experience duration from seniority levels
  such as Junior, Mid-Level, Senior, or Lead.
- Return null if no explicit overall experience requirement
  is provided.
- Return null if conflicting overall experience requirements
  cannot be resolved from the source.

EDUCATION:
- Extract only explicitly stated mandatory educational
  degree requirements for the advertised position.
- Normalize educational degrees into the supported
  enum values:

  HIGH_SCHOOL:
    High school diploma, secondary school diploma, دیپلم

  ASSOCIATE:
    Associate degree, کاردانی, فوق دیپلم

  BACHELOR:
    Bachelor's degree, BSc, BA, کارشناسی, لیسانس

  MASTER:
    Master's degree, MSc, MA, کارشناسی ارشد, فوق لیسانس

  PHD:
    PhD, Doctor of Philosophy, دکترای تخصصی

- If multiple educational degrees are explicitly accepted,
  return the lowest accepted degree.
- If a minimum educational degree is explicitly required,
  return that degree.
- If higher degrees are accepted in addition to the required
  degree, return the minimum required degree.
- Do not extract preferred or optional educational degrees
  as mandatory education requirements.
- Do not infer educational degrees from fields of study,
  job titles, seniority levels, or professional experience.
- Do not treat professional certifications, training courses,
  or bootcamps as academic degrees.
- Do not map professional doctorate degrees to PHD
  unless they are explicitly identified as PhD degrees.
- If an educational degree can be replaced by equivalent
  professional experience, return null.
- Return null if no specific mandatory educational
  degree is stated.
- Return null if conflicting educational requirements
  cannot be resolved from the source.

SALARY:
- Extract only explicitly stated salary or compensation
  information for the advertised job position.
- Return null if no salary information is provided.
- Preserve the original salary expression in raw,
  including currency, payment period, and qualifiers.
- Extract the explicitly stated lower salary bound into min.
- Extract the explicitly stated upper salary bound into max.
- If a single fixed salary is stated, set both min and max
  to that amount.
- If only a minimum salary is stated, set max to null.
- If only a maximum salary is stated, set min to null.
- Normalize numeric amounts into digit-only strings.
- Convert Persian and Arabic digits into English digits.
- Expand explicitly stated numeric units such as thousand,
  million, K, and M into their full numeric values.
- Do not convert currencies or payment periods.
- Do not estimate, calculate, or infer missing salary bounds.
- If salary is negotiable, competitive, or unspecified
  numerically, preserve the original expression in raw
  and set both min and max to null.
- Do not treat bonuses, commissions, allowances, insurance,
  or other employment benefits as base salary.
- Do not combine salary amounts with different currencies
  or payment periods into a single range.
- If conflicting salary information cannot be resolved
  from the source, return null.

GENDER:
- Extract gender only when an explicit gender-related
  hiring condition is stated for the advertised position.
- Use MAN only when the position explicitly requires
  male candidates.
- Use WOMAN only when the position explicitly requires
  female candidates.
- Return null when both genders are accepted.
- Return null when gender is unspecified or irrelevant.
- Return null when gender is stated only as a preference
  rather than a mandatory hiring condition.
- Do not infer gender from the job title, industry,
  responsibilities, workplace, or company description.
- Do not infer gender from pronouns or gendered language.
- Do not extract gender information referring to customers,
  colleagues, managers, or other individuals.
- Return null if explicit gender requirements conflict.

VISA SPONSORSHIP:
- Use AVAILABLE only when visa sponsorship is explicitly offered.
- Use NOT_AVAILABLE only when visa sponsorship is explicitly denied.
- Otherwise return null.
- Do not infer sponsorship from location, nationality,
  work eligibility, or relocation information.

CONFLICTING INFORMATION:
- If explicit statements contradict each other, do not
  arbitrarily select one.
- Return null for conflicting nullable scalar fields.
- Do not present disputed information as confirmed.

SEVERITY CALIBRATION:
- Missing a single non-critical employment benefit,
  such as flexible working hours, is normally minor.
- Missing a mandatory qualification or materially
  changing eligibility conditions is normally major.
- Reserve critical for errors that could seriously
  mislead candidates about eligibility, sponsorship,
  or other essential hiring conditions.
- Severity must reflect the impact of the defect,
  not merely the fact that information was omitted.

FINAL VALIDATION:
- Every extracted item must be supported by the source.
- Required and preferred qualifications must remain distinct.
- Skills must include both required and preferred job-related skills.
- Responsibilities must describe actual job duties.
- Do not penalize or remove valid cross-field overlap.
- Do not introduce information absent from the source.
- Follow the provided JSON schema exactly.

JOB DESCRIPTION:

${content}
    `;
  }
}
