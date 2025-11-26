import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import { getPredictionsByUserId, createPrediction } from "./db";
import { predictInsect } from "./prediction";
import { storagePut } from "./storage";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  prediction: router({
    predict: protectedProcedure
      .input(
        z.object({
          imageBase64: z.string(),
          maskBase64: z.string().optional(),
          fileName: z.string(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        try {
          const buffer = Buffer.from(input.imageBase64, "base64");
          const tempDir = os.tmpdir();
          const tempFileName = `temp-${Date.now()}-${Math.random().toString(36).substring(7)}.jpg`;
          const tempFilePath = path.join(tempDir, tempFileName);

          fs.writeFileSync(tempFilePath, buffer);

          let maskPath: string | undefined;
          if (input.maskBase64) {
            const maskBuffer = Buffer.from(input.maskBase64, "base64");
            const tempMaskFileName = `temp-mask-${Date.now()}-${Math.random().toString(36).substring(7)}.png`;
            maskPath = path.join(tempDir, tempMaskFileName);
            fs.writeFileSync(maskPath, maskBuffer);
          }

          try {
            const result = await predictInsect(tempFilePath, maskPath);
            const fileKey = `predictions/${ctx.user.id}/${Date.now()}-${input.fileName}`;
            const { url } = await storagePut(fileKey, buffer, "image/jpeg");

            const confidence = Math.round(result.confidence);
            // Use Portuguese name from Python script
            const insectTypePt = result.insectType;
            await createPrediction({
              userId: ctx.user.id,
              insectType: insectTypePt,
              confidence,
              imageUrl: url,
              imageKey: fileKey,
            });

            return {
              success: true,
              insectType: insectTypePt,
              confidence: result.confidence,
              allPredictions: result.allPredictions,
              imageUrl: url,
            };
          } finally {
            if (fs.existsSync(tempFilePath)) {
              fs.unlinkSync(tempFilePath);
            }
            if (maskPath && fs.existsSync(maskPath)) {
              fs.unlinkSync(maskPath);
            }
          }
        } catch (error) {
          console.error("[Prediction] Error in predict mutation:", error);
          throw new Error(
            `Failed to predict insect: ${error instanceof Error ? error.message : "Unknown error"}`
          );
        }
      }),

    history: protectedProcedure.query(async ({ ctx }) => {
      try {
        const predictions = await getPredictionsByUserId(ctx.user.id);
        return predictions;
      } catch (error) {
        console.error("[Prediction] Error fetching history:", error);
        throw new Error("Failed to fetch prediction history");
      }
    }),
  }),
});

export type AppRouter = typeof appRouter;
