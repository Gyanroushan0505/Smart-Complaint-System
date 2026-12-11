# Priority-Based FCFS Scheduling

The admin queue is ordered by priority (High, Medium, Low), then by `created_at` and `id` ascending. Only unassigned Pending complaints participate in the active queue.

The assignment endpoint independently checks the first eligible complaint. If an admin attempts to assign a later complaint, the API returns HTTP 409 with: `Please handle the previous complaint first!` The browser displays the same warning.

Emergency override workflows are removed from the application and schema.

## Database

Run `src/main/resources/schema.sql` for a fresh database. For an existing database, the obsolete `complaint_override_requests` table can be dropped after taking a backup:

```sql
DROP TABLE IF EXISTS complaint_override_requests;
```
