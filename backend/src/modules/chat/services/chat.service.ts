import createHttpError from "http-errors";
import { NotificationType } from "../../../generated/prisma/client.js";
import { withinRateLimit } from "../../../lib/rateLimit.js";
import { CompanyService } from "../../company/services/company.service.js";
import { MatchService } from "../../match/services/match.service.js";
import { NotificationService } from "../../notification/services/notification.service.js";
import { PREVIEW_CHARS, RATE_LIMIT, READ_ONLY_STAGES } from "../constant/chatLimits.js";
import { MessageRepository } from "../repository/message.repository.js";
import type { HistoryQuery, SendMessageInput } from "../validator/chat.validator.js";

// Chat between a match's candidate and the job's company recruiters (TECHNICAL_ARCHITECTURE §5).
// Every entry point starts with the participant check: non-participants get 404.
export class ChatService {
  static async assertParticipant(userId: string, matchId: string) {
    return MatchService.findForParticipant(userId, matchId);
  }

  static async send(userId: string, { matchId, body }: SendMessageInput) {
    const match = await MatchService.findForParticipant(userId, matchId);
    if (READ_ONLY_STAGES.includes(match.stage)) {
      throw createHttpError(409, "This conversation is closed");
    }
    if (
      !(await withinRateLimit(`chat:rate:${userId}`, RATE_LIMIT.messages, RATE_LIMIT.windowSeconds))
    ) {
      throw createHttpError(429, "You're sending messages too fast. Wait a few seconds.");
    }
    const message = await MessageRepository.create(matchId, userId, body);

    // Everyone on the other side(s): the candidate, and every recruiter of the company.
    const participants = [
      match.candidate.userId,
      ...(await CompanyService.listRecruiterUserIds(match.job.companyId)),
    ];
    return { message, recipients: participants.filter((id) => id !== userId) };
  }

  // For recipients who aren't looking at the conversation right now.
  static async notifyNewMessage(userIds: string[], matchId: string, body: string) {
    await NotificationService.createForEach(userIds, NotificationType.NEW_MESSAGE, {
      title: "New message",
      body: body.length > PREVIEW_CHARS ? `${body.slice(0, PREVIEW_CHARS)}…` : body,
      matchId,
    });
  }

  static async history(userId: string, matchId: string, { cursor, limit }: HistoryQuery) {
    await MatchService.findForParticipant(userId, matchId);
    const rows = await MessageRepository.page(matchId, limit, cursor);
    const messages = rows.slice(0, limit);
    return { messages, nextCursor: rows.length > limit ? messages[messages.length - 1].id : null };
  }

  static async markRead(userId: string, matchId: string, upToMessageId: string) {
    await MatchService.findForParticipant(userId, matchId);
    return MessageRepository.markRead(matchId, userId, upToMessageId);
  }
}
