import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { UnrecoverableError } from "bullmq";
import {
  MIN_RESUME_TEXT_CHARS,
  RESUME_MESSAGES,
} from "../../modules/resume/constant/resumeMessages";
import {
  ResumeProcessingService,
  type ResumeForProcessing,
} from "../../modules/resume/services/resumeProcessing.service";
import { cleanExtraction } from "./cleanExtraction";
import { extractResume } from "./extractResume";
import { normalizeDraftSkills } from "./normalizeDraftSkills";
import type { ResumeDraft, ResumeExtraction } from "./schema";

//  START → load ─┬─ (deleted / already done) ──────────────────────────────► END
//                ├─ (same PDF parsed before) ─────────────────► save → END
//                └─► readText → guardText → extract → normalize → save → END
// Linear on purpose (TECHNICAL_ARCHITECTURE §4.1): typed state and one place per step.

const ResumeState = Annotation.Root({
  resumeId: Annotation<string>,
  resume: Annotation<ResumeForProcessing | null>,
  text: Annotation<string | null>,
  extraction: Annotation<ResumeExtraction | null>,
  draft: Annotation<ResumeDraft | null>,
});
type State = typeof ResumeState.State;

async function load(state: State): Promise<Partial<State>> {
  const resume = await ResumeProcessingService.start(state.resumeId);
  if (!resume) return { resume: null };

  // Cost guard: re-uploading the same file reuses the earlier result, no LLM call.
  const duplicate = await ResumeProcessingService.findParsedDuplicate(resume);
  if (duplicate) {
    return {
      resume,
      text: duplicate.rawText,
      draft: duplicate.parsedData as unknown as ResumeDraft,
    };
  }
  return { resume };
}

async function readText(state: State): Promise<Partial<State>> {
  return { text: await ResumeProcessingService.readText(state.resume!) };
}

// No text = a scanned/image PDF. Retrying can't help, so fail now without using retries.
async function guardText(state: State): Promise<Partial<State>> {
  if ((state.text ?? "").length < MIN_RESUME_TEXT_CHARS) {
    await ResumeProcessingService.fail(state.resumeId, RESUME_MESSAGES.noText);
    throw new UnrecoverableError("Resume has no extractable text");
  }
  return {};
}

async function extract(state: State): Promise<Partial<State>> {
  return { extraction: cleanExtraction(await extractResume(state.text!)) };
}

async function normalize(state: State): Promise<Partial<State>> {
  const { skills, ...rest } = state.extraction!;
  return { draft: { ...rest, skills: await normalizeDraftSkills(skills) } };
}

async function save(state: State): Promise<Partial<State>> {
  await ResumeProcessingService.saveDraft(state.resume!, state.text, state.draft!);
  return {};
}

const afterLoad = (state: State) => {
  if (!state.resume) return END;
  return state.draft ? "save" : "readText";
};

export const resumeGraph = new StateGraph(ResumeState)
  .addNode("load", load)
  .addNode("readText", readText)
  .addNode("guardText", guardText)
  .addNode("extract", extract)
  .addNode("normalize", normalize)
  .addNode("save", save)
  .addEdge(START, "load")
  .addConditionalEdges("load", afterLoad, ["readText", "save", END])
  .addEdge("readText", "guardText")
  .addEdge("guardText", "extract")
  .addEdge("extract", "normalize")
  .addEdge("normalize", "save")
  .addEdge("save", END)
  .compile();

export const runResumePipeline = (resumeId: string) => resumeGraph.invoke({ resumeId });
