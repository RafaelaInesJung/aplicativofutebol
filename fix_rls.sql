-- Allow authenticated users to update match_players (needed for RSVP changes and Team Saving)
CREATE POLICY "Autenticados atualizam match_players" ON match_players
    FOR UPDATE USING (auth.role() = 'authenticated');

-- Allow authenticated users to delete match_players (needed for Match Deletion and legacy RSVP removal)
CREATE POLICY "Autenticados removem match_players" ON match_players
    FOR DELETE USING (auth.role() = 'authenticated');
