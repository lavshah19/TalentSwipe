import { OutputParserException } from "@langchain/core/output_parsers";
import { getChatModel } from "../models";
import { MAX_RESUME_CHARS, RESUME_SYSTEM_PROMPT, resumeUserMessage } from "./prompt";
import { resumeExtractionSchema, type ResumeExtraction } from "./schema";

// One LLM call → validated ResumeExtraction. Output that doesn't fit the schema gets one more
// try (a "repair" attempt); after that the error goes to BullMQ, which retries the job.
export async function extractResume(text: string): Promise<ResumeExtraction> {
  const model = getChatModel().withStructuredOutput(resumeExtractionSchema, {
    name: "resume_extraction",
  });
  const messages = [
    { role: "system", content: RESUME_SYSTEM_PROMPT },
    { role: "user", content: resumeUserMessage(text.slice(0, MAX_RESUME_CHARS)) },
  ];

  try {
    return await model.invoke(messages);
  } catch (err) {
    if (!(err instanceof OutputParserException)) throw err;
    return model.invoke(messages);
  }
}
