import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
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
          return done(null, false, { message: "This account uses Google login" });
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

          // 1. Find by googleId
          let user = await User.findOne({ where: { googleId } });
          if (user) {
            return done(null, user);
          }

          // 2. Find by email (link existing account)
          user = await User.findOne({ where: { email } });
          if (user) {
            await user.update({ googleId, isEmailConfirmed: true });
            return done(null, user);
          }

          // 3. Create new user
          const hashId = uuidv4().replace(/-/g, "").slice(0, 32);
          user = await User.create({
            hashId,
            email,
            googleId,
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
