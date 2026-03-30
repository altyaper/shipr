import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { Strategy as GitHubStrategy } from "passport-github2";
import bcrypt from "bcrypt";
import { v4 as uuidv4 } from "uuid";
import { User } from "../models";

passport.use(
  new LocalStrategy(
    { usernameField: "email", passwordField: "password" },
    async (email, password, done) => {
      try {
        const user = await User.findOne({ where: { email: email.toLowerCase() } });
        if (!user) {
          return done(null, false, { message: "No account found with this email" });
        }

        if (!user.passwordHash) {
          return done(null, false, { message: "This account uses social login" });
        }

        const isValid = await bcrypt.compare(password, user.passwordHash);
        if (!isValid) {
          return done(null, false, { message: "Incorrect password" });
        }

        return done(null, user);
      } catch (err) {
        return done(err);
      }
    },
  ),
);

export function initGoogleStrategy() {
  const googleClientId = process.env.GOOGLE_CLIENT_ID;
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!googleClientId || !googleClientSecret) {
    console.warn("[passport] GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET not set — Google OAuth disabled");
    return;
  }

  const APP_URL = process.env.APP_URL || "http://localhost:3000";

  passport.use(
    new GoogleStrategy(
      {
        clientID: googleClientId,
        clientSecret: googleClientSecret,
        callbackURL: `${APP_URL}/api/auth/google/callback`,
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const googleId = profile.id;
          const email = profile.emails?.[0]?.value?.toLowerCase();

          if (!email) {
            return done(null, false, { message: "No email returned from Google" });
          }

          const avatarUrl = profile.photos?.[0]?.value || null;

          // 1. Find by googleId
          let user = await User.findOne({ where: { googleId } });
          if (user) {
            if (!user.avatarUrl && avatarUrl) await user.update({ avatarUrl });
            return done(null, user);
          }

          // 2. Find by email (link existing account)
          user = await User.findOne({ where: { email } });
          if (user) {
            const updates: any = { googleId, isEmailConfirmed: true };
            if (!user.avatarUrl && avatarUrl) updates.avatarUrl = avatarUrl;
            await user.update(updates);
            return done(null, user);
          }

          // 3. Create new user
          const hashId = uuidv4().replace(/-/g, "").slice(0, 32);
          user = await User.create({
            hashId,
            email,
            googleId,
            avatarUrl,
            passwordHash: null,
            isEmailConfirmed: true,
          });

          return done(null, user);
        } catch (err) {
          return done(err);
        }
      },
    ),
  );

  console.log("[passport] Google OAuth strategy registered");
}

export function initGitHubStrategy() {
  const githubClientId = process.env.GITHUB_CLIENT_ID;
  const githubClientSecret = process.env.GITHUB_CLIENT_SECRET;

  if (!githubClientId || !githubClientSecret) {
    console.warn("[passport] GITHUB_CLIENT_ID or GITHUB_CLIENT_SECRET not set — GitHub OAuth disabled");
    return;
  }

  const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:3000";

  passport.use(
    new GitHubStrategy(
      {
        clientID: githubClientId,
        clientSecret: githubClientSecret,
        callbackURL: `${BACKEND_URL}/api/auth/github/callback`,
        scope: ["user:email"],
      },
      async (_accessToken: string, _refreshToken: string, profile: any, done: any) => {
        try {
          const githubId = profile.id;
          const email = profile.emails?.[0]?.value?.toLowerCase();
          const avatarUrl = profile.photos?.[0]?.value || null;

          if (!email) {
            return done(null, false, { message: "No email returned from GitHub" });
          }

          // 1. Find by githubId
          let user = await User.findOne({ where: { githubId } });
          if (user) {
            if (!user.avatarUrl && avatarUrl) await user.update({ avatarUrl });
            return done(null, user);
          }

          // 2. Find by email (link existing account)
          user = await User.findOne({ where: { email } });
          if (user) {
            const updates: any = { githubId, isEmailConfirmed: true };
            if (!user.avatarUrl && avatarUrl) updates.avatarUrl = avatarUrl;
            await user.update(updates);
            return done(null, user);
          }

          // 3. Create new user
          const hashId = uuidv4().replace(/-/g, "").slice(0, 32);
          user = await User.create({
            hashId,
            email,
            githubId,
            avatarUrl,
            passwordHash: null,
            isEmailConfirmed: true,
          });

          return done(null, user);
        } catch (err) {
          return done(err);
        }
      },
    ),
  );

  console.log("[passport] GitHub OAuth strategy registered");
}

passport.serializeUser((user: any, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id: number, done) => {
  try {
    const user = await User.findByPk(id);
    done(null, user);
  } catch (err) {
    done(err);
  }
});

export default passport;
