# docker build -t 100.88.197.64:5000/cozyroom-postgres-failover:4 infra/postgres-failover && docker push ...
FROM postgres:16-alpine
RUN apk add --no-cache curl jq
COPY failover.sh /failover.sh
USER 70
ENTRYPOINT ["sh", "/failover.sh"]
