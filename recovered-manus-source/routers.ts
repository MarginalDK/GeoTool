import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { crawlWebsite } from "./crawler";
import { analyzeWebsite } from "./analyzer";
import { insertScan, getScanCount, getPercentile, insertLead, getLeads } from "./geoDb";
import { sendAdminEmail, sendLeadEmail } from "./emailService";
import { addContactToList, subscribeToNewsletter } from "./activeCampaign";
import { withSlot, getQueueStats } from "./queue";
import {
  validateCredentials,
  createSession,
  deleteSession,
  validateSession,
  TEAM_SESSION_COOKIE,
} from "./teamAuth";
import { saveScan, listSavedScans, getSavedScan, listAllScans, getDistinctCampaigns } from "./savedScansDb";

const auditResultSchema = z.object({
  score: z.number(),
  checks: z.array(
    z.object({
      id: z.string(),
      category: z.string(),
      title: z.string(),
      passed: z.boolean(),
      explanation: z.string(),
      details: z.string().optional(),
    })
  ),
  websiteTitle: z.string(),
  pagesScanned: z.number(),
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  team: router({
    /** Check if the current request has a valid team session */
    me: publicProcedure.query(async ({ ctx }) => {
      const token = ctx.req.cookies?.[TEAM_SESSION_COOKIE];
      const isLoggedIn = await validateSession(token);
      return { isLoggedIn };
    }),

    /** Login with username + password */
    login: publicProcedure
      .input(z.object({ username: z.string(), password: z.string() }))
      .mutation(async ({ input, ctx }) => {
        if (!validateCredentials(input.username, input.password)) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Forkert brugernavn eller adgangskode." });
        }
        const token = await createSession();
        const isProduction = process.env.NODE_ENV === "production";
        ctx.res.cookie(TEAM_SESSION_COOKIE, token, {
          httpOnly: true,
          secure: isProduction,
          sameSite: "lax",
          maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
          path: "/",
        });
        return { success: true };
      }),

    /** Logout — clear the session cookie and delete from DB */
    logout: publicProcedure.mutation(async ({ ctx }) => {
      const token = ctx.req.cookies?.[TEAM_SESSION_COOKIE];
      if (token) await deleteSession(token);
      ctx.res.clearCookie(TEAM_SESSION_COOKIE, { path: "/" });
      return { success: true };
    }),

    /** List saved scans for the current session */
    listScans: publicProcedure.query(async ({ ctx }) => {
      const token = ctx.req.cookies?.[TEAM_SESSION_COOKIE];
      if (!token || !(await validateSession(token))) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Log ind for at se dine scans." });
      }
      return listSavedScans(token);
    }),

    /** List ALL scans in the database (admin view) with pagination */
    listAllScans: publicProcedure
      .input(z.object({
        page: z.number().min(1).default(1),
        dateFrom: z.string().optional(), // ISO date string e.g. "2025-01-01"
        dateTo: z.string().optional(),   // ISO date string e.g. "2025-12-31"
        channel: z.string().optional(),  // e.g. "facebook", "instagram", "activecampaign", "google", "organic", "unknown"
        campaign: z.string().optional(), // exact utm_campaign value or undefined for all
      }))
      .query(async ({ input, ctx }) => {
        const token = ctx.req.cookies?.[TEAM_SESSION_COOKIE];
        if (!token || !(await validateSession(token))) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Log ind for at se alle scans." });
        }
        const filters = {
          dateFrom: input.dateFrom ? new Date(input.dateFrom) : undefined,
          // dateTo: set to end of day so the selected date is inclusive
          dateTo: input.dateTo ? new Date(input.dateTo + "T23:59:59.999Z") : undefined,
          channel: input.channel,
          campaign: input.campaign,
        };
        return listAllScans(input.page, 25, filters);
      }),

    /** Get a single saved scan by id */
    /** List distinct utm_campaign values for the campaign filter dropdown */
    listCampaigns: publicProcedure
      .query(async ({ ctx }) => {
        const token = ctx.req.cookies?.[TEAM_SESSION_COOKIE];
        if (!token || !(await validateSession(token))) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Log ind for at se kampagner." });
        }
        return getDistinctCampaigns();
      }),

    /** Get a single saved scan by id */
    getScan: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input, ctx }) => {
        const token = ctx.req.cookies?.[TEAM_SESSION_COOKIE];
        if (!token || !(await validateSession(token))) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Log ind for at se denne scan." });
        }
        const scan = await getSavedScan(input.id, token);
        if (!scan) throw new TRPCError({ code: "NOT_FOUND", message: "Scan ikke fundet." });
        return scan;
      }),
  }),

  geo: router({
    scanCount: publicProcedure.query(async () => {
      const count = await getScanCount();
      return { count };
    }),

    runScan: publicProcedure
      .input(z.object({
        url: z.string().min(3),
        skipDelay: z.boolean().optional(),
        utmSource: z.string().optional(),
        utmMedium: z.string().optional(),
        utmCampaign: z.string().optional(),
        referrer: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        try {
          return await withSlot(async () => {
            const pages = await crawlWebsite(input.url);
            if (!pages || pages.length === 0) {
              throw new TRPCError({
                code: "BAD_REQUEST",
                message: "Kunne ikke hente indhold fra hjemmesiden. Kontrollér at URL'en er korrekt.",
              });
            }
            const auditResult = await analyzeWebsite(pages);
            const scannedUrls = pages.map((p) => p.url);
            // Determine source: team session = 'team', otherwise 'public'
            const teamTokenForSource = ctx.req.cookies?.[TEAM_SESSION_COOKIE];
            const isTeamScan = teamTokenForSource && (await validateSession(teamTokenForSource));
            const scanSource = isTeamScan ? "team" : "public";
            // Fire-and-forget DB insert — don't let DB errors block the user
            insertScan(auditResult.score, input.url, {
              source: scanSource as "public" | "team" | "api",
              utmSource: input.utmSource,
              utmMedium: input.utmMedium,
              utmCampaign: input.utmCampaign,
              referrer: input.referrer,
            }).catch((e) => console.error("[DB] insertScan failed:", e));
            const percentile = await getPercentile(auditResult.score);
            const stats = getQueueStats();
            console.log(`[Queue] Scan complete for ${input.url} | active: ${stats.active} | queued: ${stats.queued}`);
            // Save scan for team sessions
            const teamToken = ctx.req.cookies?.[TEAM_SESSION_COOKIE];
            let savedScanId: number | undefined;
            if (teamToken && (await validateSession(teamToken))) {
              savedScanId = await saveScan(
                teamToken,
                input.url,
                auditResult.websiteTitle ?? "",
                auditResult.score,
                auditResult
              ).catch((e) => { console.error("[DB] saveScan failed:", e); return undefined; });
            }
            return { auditResult, percentile, scannedUrls, savedScanId };
          });
        } catch (err) {
          if (err instanceof TRPCError) throw err;
          const msg = err instanceof Error ? err.message : String(err);
          console.error("[runScan] Error:", msg);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: msg.length < 200 ? msg : `Scanning fejlede — prøv igen om et øjeblik.`,
          });
        }
      }),

    submitLead: publicProcedure
      .input(
        z.object({
          name: z.string().min(1),
          company: z.string().min(1),
          email: z.string().email(),
          phone: z.string().min(1),
          subscribeNewsletter: z.boolean().default(false),
          websiteUrl: z.string().min(3),
          auditResult: auditResultSchema,
        })
      )
      .mutation(async ({ input }) => {
        await insertLead({
          name: input.name,
          position: input.company, // reuse position column for company
          email: input.email,
          websiteUrl: input.websiteUrl,
          auditResult: input.auditResult,
        });

        // ActiveCampaign: add to list 3 with lead tags
        const acTags = ["Uddannelse", "Tool: GEO-analyse", "Book: GEO-konsultation", "Interesse: Ring mig op"];
        const acStatus = input.subscribeNewsletter ? "subscribed" : "unconfirmed";
        addContactToList({
          email: input.email,
          firstName: input.name.split(" ")[0],
          lastName: input.name.split(" ").slice(1).join(" ") || undefined,
          phone: input.phone,
          orgName: input.company,
          listId: 3,
          status: acStatus,
          tags: acTags,
        }).catch((e) => console.error("[AC] submitLead failed:", e));

        try {
          await Promise.all([
            sendAdminEmail({
              leadName: input.name,
              leadPosition: input.company,
              leadEmail: input.email,
              websiteUrl: input.websiteUrl,
              auditResult: input.auditResult,
              leadPhone: input.phone,
            }),
            sendLeadEmail({
              leadName: input.name,
              leadEmail: input.email,
              websiteUrl: input.websiteUrl,
              auditResult: input.auditResult,
            }),
          ]);
        } catch (err) {
          console.error("[Email] Failed to send emails:", err);
        }

        return { success: true };
      }),

    listLeads: publicProcedure.query(async ({ ctx }) => {
      const token = ctx.req.cookies?.[TEAM_SESSION_COOKIE];
      if (!token || !(await validateSession(token))) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Log ind for at se leads." });
      }
      return getLeads();
    }),

    subscribeNewsletter: publicProcedure
      .input(
        z.object({
          email: z.string().email(),
          name: z.string().optional(),
          websiteUrl: z.string().optional(),
          auditResult: auditResultSchema.optional(),
        })
      )
      .mutation(async ({ input }) => {
        // Subscribe to ActiveCampaign list
        const result = await subscribeToNewsletter(input.email, input.name);
        if (!result.success) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Kunne ikke tilmelde dig nyhedsbrevet. Prøv igen senere.",
          });
        }

        // Send scan report email if audit data is provided
        if (input.auditResult && input.websiteUrl) {
          try {
            await sendLeadEmail({
              leadName: input.name ?? "der",
              leadEmail: input.email,
              websiteUrl: input.websiteUrl,
              auditResult: input.auditResult,
              isNewsletterSignup: true,
            });
          } catch (err) {
            // Non-fatal — newsletter subscription succeeded, email failure is logged
            console.error("[subscribeNewsletter] Failed to send report email:", err);
          }
        }

        return { success: true };
      }),
  }),
});

export type AppRouter = typeof appRouter;
