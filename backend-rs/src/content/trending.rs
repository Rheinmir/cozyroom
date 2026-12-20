//! GitHub trending (read side): repos of a day, available dates, star history.
//! POST /api/trending/refresh and /enrich (scraper + AI enrichment) live with the
//! background jobs, which run the same work on a 12 h schedule.
use crate::{AppState, error, json};
use axum::extract::{Query, State};
use axum::http::StatusCode;
use axum::response::Response;
use serde::Serialize;
use std::collections::HashMap;

#[derive(Serialize)]
struct Repo {
    id: String,
    name: String,
    url: String,
    language: String,
    topics: Option<Vec<String>>,
    stars: i64,
    star_delta: i64,
    problem_solved: String,
    tech_used: String,
    simple_flow: String,
    impact_score: i64,
    impact_label: String,
}

#[derive(sqlx::FromRow)]
struct Row {
    id: String, name: String, url: String, language: String, topics: String, stars: i64, star_delta: i64,
    problem_solved: String, tech_used: String, simple_flow: String, impact_score: i64, impact_label: String,
}

pub async fn list(State(s): State<AppState>, Query(q): Query<HashMap<String, String>>) -> Response {
    let mut date = q.get("date").cloned().unwrap_or_default();
    if date.is_empty() {
        date = match sqlx::query_scalar::<_, String>("SELECT date FROM trending_daily ORDER BY date DESC LIMIT 1").fetch_optional(&s.db).await {
            Ok(Some(d)) => d,
            _ => chrono_today(),
        };
    }
    // Same SQL as Go; ::bigint casts only adapt column types for sqlx decoding.
    let rows = sqlx::query_as::<_, Row>(
        "SELECT r.id, r.name, r.url, r.language, r.topics, d.stars::bigint AS stars,
                GREATEST(0, d.stars - COALESCE((SELECT stars FROM trending_star_history WHERE repo_id = r.id ORDER BY sampled_at ASC LIMIT 1), d.stars))::bigint AS star_delta,
                COALESCE(d.problem_solved,'') AS problem_solved, COALESCE(d.tech_used,'') AS tech_used, COALESCE(d.simple_flow,'') AS simple_flow,
                COALESCE(d.impact_score,0)::bigint AS impact_score, COALESCE(d.impact_label,'') AS impact_label
         FROM trending_daily d JOIN trending_repos r ON r.id = d.repo_id
         WHERE d.date = $1
         ORDER BY d.impact_score DESC, star_delta DESC, d.stars DESC",
    ).bind(&date).fetch_all(&s.db).await;
    let rows = match rows { Ok(r) => r, Err(e) => return error::http_error(StatusCode::INTERNAL_SERVER_ERROR, &e.to_string()) };
    let out: Vec<Repo> = rows.into_iter().map(|r| Repo {
        // json.Unmarshal into []string: "null" leaves nil, invalid JSON → []
        topics: match serde_json::from_str::<Option<Vec<String>>>(&r.topics) { Ok(t) => t, Err(_) => Some(vec![]) },
        id: r.id, name: r.name, url: r.url, language: r.language, stars: r.stars, star_delta: r.star_delta,
        problem_solved: r.problem_solved, tech_used: r.tech_used, simple_flow: r.simple_flow, impact_score: r.impact_score, impact_label: r.impact_label,
    }).collect();
    json::ok(None, &out)
}

fn chrono_today() -> String {
    // time.Now().Format("2006-01-02") in the server's local zone (UTC in the container)
    let secs = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_secs() as i64;
    let days = secs.div_euclid(86400);
    let (y, m, d) = civil_from_days(days);
    format!("{y:04}-{m:02}-{d:02}")
}

fn civil_from_days(z: i64) -> (i64, u32, u32) {
    let z = z + 719468;
    let era = z.div_euclid(146097);
    let doe = z - era * 146097;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
    (if m <= 2 { y + 1 } else { y }, m, d)
}

pub async fn dates(State(s): State<AppState>) -> Response {
    match sqlx::query_scalar::<_, String>("SELECT DISTINCT date FROM trending_daily ORDER BY date DESC").fetch_all(&s.db).await {
        Ok(d) => json::ok(None, &d),
        Err(e) => error::http_error(StatusCode::INTERNAL_SERVER_ERROR, &e.to_string()),
    }
}

pub async fn history(State(s): State<AppState>, Query(q): Query<HashMap<String, String>>) -> Response {
    let id = q.get("id").cloned().unwrap_or_default();
    if id.is_empty() { return error::http_error(StatusCode::BAD_REQUEST, "missing id"); }
    #[derive(Serialize, sqlx::FromRow)]
    struct P { sampled_at: String, stars: i64 }
    match sqlx::query_as::<_, P>("SELECT sampled_at, stars::bigint AS stars FROM trending_star_history WHERE repo_id = $1 ORDER BY sampled_at ASC").bind(&id).fetch_all(&s.db).await {
        Ok(p) => json::ok(None, &p),
        Err(e) => error::http_error(StatusCode::INTERNAL_SERVER_ERROR, &e.to_string()),
    }
}
