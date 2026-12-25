import { cookies, headers } from "next/headers";
import type { NextAuthOptions } from "next-auth";
import { getToken, type JWT } from "next-auth/jwt";
import CredentialsProvider from "next-auth/providers/credentials";
import { ApiError, apiFetch } from "@/lib/api";
import type { Role } from "@/types";

interface LoginResponse {
  accessToken: string;
  user: { id: string; username: string; name?: string; role: Role };
}

export const authOptions: NextAuthOptions = {
  // The API token lasts 2 hours, so the session does too.
  session: { strategy: "jwt", maxAge: 2 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Campus account",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.username || !credentials.password) return null;
        try {
          const { accessToken, user } = await apiFetch<LoginResponse>("/auth/login", {
            method: "POST",
            cache: "no-store",
            body: JSON.stringify({ username: credentials.username, password: credentials.password }),
          });
          return { id: user.id, name: user.name ?? user.username, role: user.role, accessToken };
        } catch (err) {
          // Wrong credentials are a normal failed login. Anything else means the API has a problem.
          if (err instanceof ApiError && (err.status === 401 || err.status === 422)) return null;
          throw new Error("ServiceUnavailable");
        }
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.accessToken = user.accessToken;
      }
      return token;
    },
    // The access token stays in the encrypted cookie and is not sent to the browser's session.
    session({ session, token }) {
      session.user.id = token.id;
      session.user.role = token.role;
      return session;
    },
  },
};

/** Reads the logged-in user on the server, in a Route Handler or a Server Component. */
export async function getAuth(): Promise<JWT | null> {
  return getToken({
    req: { headers: await headers(), cookies: await cookies() } as unknown as Parameters<typeof getToken>[0]["req"],
  });
}

/** Server-side role check that does not depend on the middleware. */
export async function requireRole(role: Role): Promise<JWT> {
  const token = await getAuth();
  if (!token) throw new ApiError(401, "Log in to continue.");
  if (token.role !== role) throw new ApiError(403, `Only ${role} accounts can do this.`);
  return token;
}
