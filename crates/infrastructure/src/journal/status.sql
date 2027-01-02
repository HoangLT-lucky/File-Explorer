-- Only read existing evidence. A later error does not undo a handoff or publication.
WITH bounds AS (
    SELECT operation, item, min(seq) AS first, max(seq) AS last,
           max(CASE WHEN phase NOT LIKE 'stopped %' THEN seq END) AS step
    FROM events GROUP BY operation, item
), status AS (
    SELECT b.*, final.phase AS outcome, work.phase AS activity,
           CASE
               WHEN final.phase IN ('completed', 'skipped', 'not started', 'stopped before Trash') THEN 0
               WHEN final.phase LIKE 'stopped %' AND (work.phase IS NULL OR work.phase LIKE 'planned %') THEN 0
               ELSE 1
           END AS review
    FROM bounds b JOIN events final ON final.seq = b.last
                  LEFT JOIN events work ON work.seq = b.step
)
