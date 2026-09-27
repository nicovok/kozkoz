FROM oven/bun:1 AS builder
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun build --compile --target=bun-linux-x64 main.ts --outfile kozkoz

FROM debian:bookworm-slim
WORKDIR /app
COPY --from=builder /app/kozkoz .
VOLUME ["/app/data"]
EXPOSE 3000
CMD ["./kozkoz"]
