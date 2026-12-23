import { Router } from "express";
const router = Router();
import authRoute from "../modules/auth/routes/auth.route.js";
import companyRoute from "../modules/company/routes/company.route.js";
import skillRoute from "../modules/skill/routes/skill.route.js";
import jobRoute from "../modules/job/routes/job.route.js";
import candidateRoute from "../modules/candidate/routes/candidate.route.js";
import resumeRoute from "../modules/resume/routes/resume.route.js";
import feedRoute, { jobFeedRouter } from "../modules/feed/routes/feed.route.js";
import swipeRoute from "../modules/swipe/routes/swipe.route.js";
import matchRoute from "../modules/match/routes/match.route.js";
import notificationRoute from "../modules/notification/routes/notification.route.js";
import { chatRouter } from "../modules/chat/routes/chat.route.js";

interface Route {
  path: string;
  route: Router;
}

const routes: Route[] = [
  { path: "/auth", route: authRoute },
  { path: "/companies", route: companyRoute },
  { path: "/skills", route: skillRoute },
  { path: "/jobs", route: jobFeedRouter }, // GET /jobs/:id/feed
  { path: "/jobs", route: jobRoute },
  { path: "/candidates/me/resumes", route: resumeRoute },
  { path: "/candidates", route: candidateRoute },
  { path: "/feed", route: feedRoute },
  { path: "/swipes", route: swipeRoute },
  { path: "/matches", route: chatRouter }, // GET /matches/:id/messages
  { path: "/matches", route: matchRoute },
  { path: "/notifications", route: notificationRoute },
];
routes.forEach((route) => {
  router.use(route.path, route.route);
});

export default router;
