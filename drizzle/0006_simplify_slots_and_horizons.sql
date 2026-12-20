-- The simplified dashboard: every item carries This week, Next week or Monthly,
-- and goals are set one, two or three years out.
--
-- "Monthly drive" and "To decide together" both become "Monthly": they were the
-- two ways of saying "not this week, at the longer meeting". Goals set five years
-- or further out become three years, the furthest horizon now offered.
--
-- Written by hand rather than generated: the schema is unchanged, only the data.
-- The app also reads the old values correctly, so this is safe to run late.
UPDATE "items"
SET "slot" = 'Monthly'
WHERE "slot" IN ('Monthly drive', 'Monthly huddle', 'To decide together', 'Soon', 'Later');
--> statement-breakpoint
UPDATE "items"
SET "slot" = 'This week'
WHERE "slot" = 'This Week';
--> statement-breakpoint
UPDATE "items"
SET "data" = jsonb_set("data", '{horizon}', '"3 years"')
WHERE "kind" = 'lifegoal' AND "data"->>'horizon' IN ('5 years', '10 years', 'Lifetime');
