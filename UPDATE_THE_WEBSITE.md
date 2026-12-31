# Updating the website with a new database snapshot

_The short, step-by-step version. Last updated 2027-01-01. The full explanation is in [docs/PUBLISH_SNAPSHOT.md](docs/PUBLISH_SNAPSHOT.md)._

A snapshot updates the live site's **data**. Changed **files** go live when you push them to GitHub.

| What you changed | Steps to follow |
|---|---|
| Songs, artists, analysis, links, videos, or Admin > Site text > Site pages | 1–7, then 9 |
| Stories, About, Analysis or Accessibility pages, the World map file, or code | 8, then 9 |
| Both | All nine, in order |

## Before you start

- Your local PostgreSQL database is running, and you have the password for its `postgres` user.
- You can sign in to the Render dashboard.
- No tests are running, including in a Claude session. Test data would be published.
- Use **one PowerShell window** for steps 1–7. Later steps reuse what you set earlier.

These steps are for updating the live database you already have. For a new, empty one, see [docs/PUBLISH_SNAPSHOT.md](docs/PUBLISH_SNAPSHOT.md).

## Prepare

**1. Open a terminal in the backend folder.** In VS Code, choose Terminal > New Terminal.

```powershell
cd "C:\Users\Owner\Documents\AI Applications\vegan-playlist\backend"
```

**2. Pull visitor suggestions off the live site.**

```powershell
node scripts/publishGate.js
```

Expected: `Publish gate passed`. You then have 60 minutes to do step 3. If it says `FAILED`, stop.

## Make the snapshot

**3. Create the snapshot file.** First run these three lines.

```powershell
mkdir $HOME\vegan-snapshots -Force
$snap = "$HOME\vegan-snapshots\snapshot-$(Get-Date -Format yyyy-MM-dd-HHmm).dump"
node scripts/snapshotCommand.js vegan_playlist postgres $snap
```

The last line prints one long command starting `pg_dump`. Copy it, paste it, press Enter and type your database password. Then check the file exists and is not empty.

```powershell
dir $snap
```

Each file has a dated name, so older snapshots stay available for undoing.

## Load it into the live site

**4. Enter the live database address.** In Render, open the database and copy its **External Database URL**. Run this line, paste the address at the prompt and press Enter.

```powershell
$u = (Read-Host "Database URL") + "?sslmode=require"
```

The address must start with `postgresql://`. Never paste it into a chat or a project file.

**5. Load the snapshot.** Run these **one line at a time**, and go on only if the line shows no error.

```powershell
pg_restore --clean --if-exists --no-owner --no-privileges -f $HOME\vegan-snapshots\restore.sql $snap
```

```powershell
node scripts/webRoleSql.js --grants-only | Out-File -Encoding ascii $HOME\vegan-snapshots\web_grants.sql
```

```powershell
psql -d $u --single-transaction -v ON_ERROR_STOP=1 -q -f $HOME\vegan-snapshots\restore.sql -f $HOME\vegan-snapshots\web_grants.sql
```

The third line uploads about 100 MB, and some live pages may show errors meanwhile. Small tables headed `set_config` or `setval` are normal. If it reports `ERROR`, the old data is still live.

**6. Check the live database.**

```powershell
$env:SNAPSHOT_DB_URL = $u; node scripts/verifySnapshot.js; Remove-Item Env:SNAPSHOT_DB_URL
```

Expected: a line of song counts, then `clean`. Check the counts look right.

**7. Forget the address.** Do this once step 6 says `clean`.

```powershell
Remove-Variable u
```

## Push files and check the site

**8. Push changed files.** Skip this if you changed only data.

```powershell
cd "C:\Users\Owner\Documents\AI Applications\vegan-playlist"
git status
```

The first line of the result should say `On branch main`. Below it are the files you changed. These lines send the story, page and map files:

```powershell
git add backend/data
git commit -m "Update website content"
git push
```

The World map file (`backend/data/world_hex_atlas.json`) comes from the analysis pipeline and is correct as it is. There is nothing to check: it goes out with these lines.

If code files are listed too, ask Claude to commit them. Render deploys by itself after the push. Wait until the web service shows the new deploy as live.

**9. Check the website.** Open a song page, an artist page, Explore and Explore > Words. New data should match your local site. Cached pages can take up to 5 minutes to change.

## If something goes wrong

| What you see | What to do |
|---|---|
| `Publish gate FAILED` | Stop. No suggestions are lost. Send Claude the message. |
| `Not making a snapshot` | More than 60 minutes have passed. Repeat step 2. |
| `invalid connection option` | The address was incomplete. Repeat step 4 with the whole URL. |
| `ERROR` at step 5 | Send Claude the error line, without the address. |
| `FAIL` saying a role has the wrong access | Run the command below this table, then step 6 again. |
| `FAIL: these private tables hold rows` | Tell Claude straight away. |
| New data looks wrong on the site | Point `$snap` at an earlier `.dump` file, then repeat steps 4–7. |

To re-apply the live site's permissions:

```powershell
psql -d $u --single-transaction -v ON_ERROR_STOP=1 -q -f $HOME\vegan-snapshots\web_grants.sql
```

To choose an earlier snapshot, list the files, then put the file name in the second line:

```powershell
dir $HOME\vegan-snapshots\*.dump
$snap = "$HOME\vegan-snapshots\FILE-NAME.dump"
```
