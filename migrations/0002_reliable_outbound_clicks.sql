ALTER TABLE outbound_clicks
  ADD COLUMN reliable_clicks INTEGER NOT NULL DEFAULT 0;
