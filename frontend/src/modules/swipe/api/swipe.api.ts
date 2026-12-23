import { http } from "@/lib/api-client";
import type { ApiSuccess } from "@/modules/auth/types";
import type { SwipeInput, SwipeResult } from "../types";

export const swipeApi = {
  swipe: (input: SwipeInput) => http.post<ApiSuccess<SwipeResult>>("/api/swipes", input).then((r) => r.data.data),
};
