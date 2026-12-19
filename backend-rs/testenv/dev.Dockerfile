# Dev image for the test env: the production Go image (same ffmpeg, poppler, yt-dlp,
# tesseract — so transcodes are byte-comparable) plus the host-built Rust binary (musl).
# Note: musl's malloc makes large JSON lists ~15-30% slower than glibc; benchmark with
# build-dev.sh --glibc (debian runtime, no ffmpeg) when measuring list endpoints.
ARG GO_IMAGE=cozyroom-backend:trfix-test
FROM ${GO_IMAGE}
COPY cozyroom-backend /app/server-rs
WORKDIR /app
EXPOSE 8080
CMD ["./server-rs"]
