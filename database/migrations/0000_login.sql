-- Who can sign in. Better Auth (api/auth.ts) reads and writes these tables, so
-- their names and columns are the ones it expects. The app cannot reach them.
-- The Neon Data API has to be switched on before: it brings the schema "auth"
-- with auth.uid(), and the role "authenticated" that the app works as.
create schema login;

create table login."user" (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  "emailVerified" boolean not null,
  image text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create table login.session (
  id uuid primary key default gen_random_uuid(),
  "expiresAt" timestamptz not null,
  token text not null unique,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null,
  "ipAddress" text,
  "userAgent" text,
  "userId" uuid not null references login."user"(id) on delete cascade
);
create table login.account (
  id uuid primary key default gen_random_uuid(),
  "accountId" text not null,
  "providerId" text not null,
  "userId" uuid not null references login."user"(id) on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  scope text,
  password text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null
);
create table login.verification (
  id uuid primary key default gen_random_uuid(),
  identifier text not null,
  value text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create table login.jwks (
  id uuid primary key default gen_random_uuid(),
  "publicKey" text not null,
  "privateKey" text not null,
  "createdAt" timestamptz not null,
  "expiresAt" timestamptz,
  alg text,
  crv text
);
create table login."rateLimit" (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  count integer not null,
  "lastRequest" bigint not null
);
create index session_user_idx on login.session ("userId");
create index account_user_idx on login.account ("userId");
create index verification_identifier_idx on login.verification (identifier);

-- What signed-in people may do with the tables of the app, before the
-- row-level rules of each table narrow it down.
grant usage on schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;

-- Functions that run with the rights of the app cannot open the schema "auth".
create function public.my_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$ select auth.uid(); $$;
