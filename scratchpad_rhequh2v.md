# Checklist
- [x] Get DOM of the current Coolify dashboard.
- [x] Click on PostgreSQL database resource "postgresql-database-ohrduapv1xyzs97vco6uglc7".
- [x] Wait for configuration page to load.
- [x] Capture a screenshot of the settings page.
- [x] Get DOM of settings page to find connection details and options.
- [x] Extract connection details and available options (Terminal, Backups, etc.).
- [x] Report findings.

### Findings:
- **Tabs**: Configuration, Logs, Terminal, Backups
- **Sidebar (Configuration)**: General, Environment Variables, Servers, Persistent Storage, Import Backup, Webhooks, Resource Limits, Resource Operations, Metrics
- **General Database Configuration**:
  - Name: `postgresql-database-ohrduapv1xyzs97vco6uglc7`
  - Username: `postgres`
  - Password: [Revealed in screenshot `db_settings_pwd`]
  - Initial Database: `postgres`
  - Host: `localhost` (within internal docker network) / `postgresql-database-ohrduapv1xyzs97vco6uglc7`
  - Ports: Internal port is `5432`. Ports Mapping placeholder is `3000:5432`.
- **Internal URL**: `postgresql://postgres:[password]@postgresql-database-ohrduapv1xyzs97vco6uglc7:5432/postgres` (Revealed in screenshot `db_settings_url`)
- **Terminal Tab**: Provides an embedded interactive shell (`/ #`) inside the container `postgresql-database-ohrduapv1xyzs97vco6uglc7`.