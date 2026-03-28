import { NextAuthOptions } from "next-auth";
import { prisma } from "@/lib/prisma";
import { DEFAULT_ENABLED_SPORTS, DEFAULT_STATS_BY_SPORT } from "@/lib/statsConfig";

export const authOptions: NextAuthOptions = {
  providers: [
    {
      id: "strava",
      name: "Strava",
      type: "oauth",
      authorization: {
        url: "https://www.strava.com/oauth/authorize",
        params: {
          scope: "read,activity:read_all,profile:read_all",
          approval_prompt: "auto",
          response_type: "code",
        },
      },
      token: {
        url: "https://www.strava.com/oauth/token",
        async request({ params, provider }) {
          const body = new URLSearchParams({
            client_id: provider.clientId!,
            client_secret: provider.clientSecret!,
            code: params.code!,
            grant_type: "authorization_code",
          });
          const res = await fetch("https://www.strava.com/oauth/token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body,
          });
          const data = await res.json();
          return {
            tokens: {
              access_token: data.access_token,
              refresh_token: data.refresh_token,
              expires_at: data.expires_at,
              token_type: data.token_type,
            },
          };
        },
      },
      userinfo: "https://www.strava.com/api/v3/athlete",
      clientId: process.env.STRAVA_CLIENT_ID,
      clientSecret: process.env.STRAVA_CLIENT_SECRET,
      profile(profile) {
        return {
          id: String(profile.id),
          name: `${profile.firstname} ${profile.lastname}`,
          email: null,
          image: profile.profile,
        };
      },
    },
  ],
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account && profile) {
        const stravaProfile = profile as Record<string, unknown>;
        token.accessToken = account.access_token;
        token.refreshToken = account.refresh_token;
        token.expiresAt = account.expires_at;
        token.stravaId = stravaProfile.id as number;

        // Save or update user in database
        const user = await prisma.user.upsert({
          where: { stravaId: stravaProfile.id as number },
          update: {
            firstName: stravaProfile.firstname as string,
            lastName: stravaProfile.lastname as string,
            profileImage: stravaProfile.profile as string,
            accessToken: account.access_token as string,
            refreshToken: account.refresh_token as string,
            expiresAt: account.expires_at as number,
          },
          create: {
            stravaId: stravaProfile.id as number,
            firstName: stravaProfile.firstname as string,
            lastName: stravaProfile.lastname as string,
            profileImage: stravaProfile.profile as string,
            accessToken: account.access_token as string,
            refreshToken: account.refresh_token as string,
            expiresAt: account.expires_at as number,
          },
        });

        // Create default settings for new users
        const existingSettings = await prisma.userSettings.findUnique({
          where: { userId: user.id },
        });
        if (!existingSettings) {
          const defaultStats: Record<string, string[]> = {
            Tous: DEFAULT_STATS_BY_SPORT["Tous"] || ["totals", "records", "sport_distribution"],
          };
          for (const sport of DEFAULT_ENABLED_SPORTS) {
            defaultStats[sport] = DEFAULT_STATS_BY_SPORT[sport] || ["totals", "records"];
          }
          await prisma.userSettings.create({
            data: {
              userId: user.id,
              enabledSports: DEFAULT_ENABLED_SPORTS,
              statsBySport: defaultStats,
            },
          });
        }
      }

      // Refresh token if expired
      if (token.expiresAt && Date.now() / 1000 > (token.expiresAt as number)) {
        try {
          const body = new URLSearchParams({
            client_id: process.env.STRAVA_CLIENT_ID!,
            client_secret: process.env.STRAVA_CLIENT_SECRET!,
            grant_type: "refresh_token",
            refresh_token: token.refreshToken as string,
          });
          const response = await fetch("https://www.strava.com/oauth/token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body,
          });
          const refreshed = await response.json();
          token.accessToken = refreshed.access_token;
          token.refreshToken = refreshed.refresh_token;
          token.expiresAt = refreshed.expires_at;

          // Update tokens in database
          await prisma.user.update({
            where: { stravaId: token.stravaId as number },
            data: {
              accessToken: refreshed.access_token,
              refreshToken: refreshed.refresh_token,
              expiresAt: refreshed.expires_at,
            },
          });
        } catch {
          token.error = "RefreshTokenError";
        }
      }

      return token;
    },
    async session({ session, token }) {
      session.accessToken = token.accessToken as string;
      session.stravaId = token.stravaId as number;
      return session;
    },
  },
  session: {
    strategy: "jwt",
    maxAge: 365 * 24 * 60 * 60, // 1 an
  },
  pages: {
    signIn: "/",
  },
};
