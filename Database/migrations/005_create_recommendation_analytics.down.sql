-- Phase 6A.1 rollback. Drops only Recommendation Analytics data.

DROP TABLE IF EXISTS recommendation_analytics_clicks;
DROP TABLE IF EXISTS recommendation_analytics_results;
DROP TABLE IF EXISTS recommendation_analytics_runs;
