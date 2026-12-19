# Dev image for the test env: wraps a host-built glibc binary (fast rebuild loop).
# glibc, not musl: musl's malloc made list endpoints 15-30% slower than Go
# (measured 2026-12-19: /api/tracks 14.2 ms musl vs 10.5 ms glibc vs 11.7 ms Go).
FROM debian:bookworm-slim
COPY cozyroom-backend /app/server
WORKDIR /app
EXPOSE 8080
CMD ["./server"]
