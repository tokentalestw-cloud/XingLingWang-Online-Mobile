CREATE TABLE IF NOT EXISTS xlw_match_history (
    match_id UUID PRIMARY KEY,
    player1_owner TEXT,
    player2_owner TEXT,
    room_name TEXT NOT NULL,
    started_at TIMESTAMPTZ NOT NULL,
    ended_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    player1_deck TEXT NOT NULL DEFAULT '',
    player2_deck TEXT NOT NULL DEFAULT '',
    reports JSONB NOT NULL DEFAULT '{}',
    status TEXT NOT NULL CHECK (status IN ('pending','confirmed','disputed')),
    winner_role TEXT CHECK (winner_role IN ('player1','player2','draw')),
    CHECK (player1_owner IS NOT NULL OR player2_owner IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS xlw_match_history_p1 ON xlw_match_history (player1_owner, ended_at DESC, match_id);
CREATE INDEX IF NOT EXISTS xlw_match_history_p2 ON xlw_match_history (player2_owner, ended_at DESC, match_id);
