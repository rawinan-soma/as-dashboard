# syntax=docker/dockerfile:1
# The production image (TD-17): the adapter-node server, the migrations, the migration runner and
# the first-admin command, run by the non-root `node` user. It holds no data and no secret; the
# Compose project passes them in at run time.
FROM node:24-slim AS base
ENV COREPACK_HOME=/corepack
RUN corepack enable pnpm
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml ./
RUN corepack install && pnpm install --prod --frozen-lockfile --ignore-scripts

FROM base AS build
COPY package.json pnpm-lock.yaml ./
RUN corepack install && pnpm install --frozen-lockfile --ignore-scripts
COPY . .
RUN pnpm build
# The server commands run as TypeScript through Node's type stripping, so the image takes their
# sources as they are: the migration runner, the first-admin command and the files they import.
RUN mkdir /commands && cp --parents \
	src/lib/server/db/cli/migrate.ts \
	src/lib/server/db/cli/create-admin.ts \
	src/lib/server/db/migrate.ts \
	src/lib/server/db/client.ts \
	src/lib/server/db/schema.ts \
	src/lib/server/db/locks.ts \
	src/lib/server/first-admin.ts \
	src/lib/server/email.ts \
	src/lib/server/setup-link.ts \
	/commands

FROM node:24-slim
ENV NODE_ENV=production PORT=3000
WORKDIR /app
COPY package.json ./
COPY --from=deps /app/node_modules node_modules
COPY --from=build /app/build build
COPY --from=build /commands/ ./
COPY drizzle drizzle
# The file list above is kept by hand, so check it here: Node links a command's whole import chain
# before it runs, so a missing file fails with exit code 1, while both commands called with no
# arguments and no database URL stop with exit code 2.
RUN for command in migrate create-admin; do \
	node "src/lib/server/db/cli/$command.ts" >/dev/null 2>&1; \
	[ $? -eq 2 ] || { echo "$command.ts misses an imported file; add it to the list"; exit 1; }; \
	done
USER node
EXPOSE 3000
CMD ["node", "build"]
