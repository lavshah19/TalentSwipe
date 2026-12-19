import { Router } from "express";
const router = Router();
import authRoute from "../modules/auth/routes/auth.route.js";
import companyRoute from "../modules/company/routes/company.route.js";
import skillRoute from "../modules/skill/routes/skill.route.js";

interface Route {
  path: string;
  route: Router;
}

const routes: Route[] = [
  { path: "/auth", route: authRoute },
  { path: "/companies", route: companyRoute },
  { path: "/skills", route: skillRoute },
];
routes.forEach((route) => {
  router.use(route.path, route.route);
});

export default router;
