import { logger } from "../../../config/logger.js";
import { enqueueEmbed } from "../../../queue/queues.js";
import { ResumeService } from "../../resume/services/resume.service.js";
import { SkillService } from "../../skill/services/skill.service.js";
import { CandidateRepository } from "../repository/candidate.repository.js";
import { toConfirmedProfileData } from "../utils/toConfirmedProfileData.js";
import type { ConfirmProfileInput } from "../validator/confirmProfile.validator.js";
import { CandidateService } from "./candidate.service.js";

// Separate from CandidateService because it needs ResumeService, which itself uses
// CandidateService: keeping it here avoids a circular import.
export class ProfileConfirmService {
  // The reviewed resume data becomes the live profile (TECHNICAL_ARCHITECTURE §3.3, §4.1).
  static async confirm(userId: string, input: ConfirmProfileInput) {
    // 404 for someone else's resume, 409 if it isn't PROCESSED
    const { candidateId } = await ResumeService.getDraft(userId, input.resumeId);

    // Outside the transaction on purpose: Skill rows are a shared list, keeping them is harmless.
    const skillRows = await SkillService.upsertSkills(input.skills.map((s) => s.name));
    const data = toConfirmedProfileData(input, skillRows, (name) => SkillService.slugOf(name));
    await CandidateRepository.replaceConfirmedProfile(candidateId, data);

    // After commit (§3.3). If Redis is down the profile is still saved; the next edit re-embeds.
    try {
      await enqueueEmbed("candidate", candidateId);
    } catch (err) {
      logger.error({ err, candidateId }, "Could not enqueue embed:candidate");
    }
    return CandidateService.getMyProfile(userId);
  }
}
