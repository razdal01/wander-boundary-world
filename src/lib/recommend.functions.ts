import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { recommendPlaces } from "./recommend.server";

const schema = z.object({
  interests: z.string().trim().min(3).max(500),
  lang: z.enum(["tr", "en", "de", "es"]),
  candidates: z.array(z.object({ id: z.string().max(80), name: z.string().max(120), category: z.string().max(30), region: z.string().max(80) })).min(1).max(250),
});

export const getRecommendations = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => schema.parse(d))
  .handler(async ({ data }) => recommendPlaces(data.interests, data.lang, data.candidates));
