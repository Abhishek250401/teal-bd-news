# Team news board

A small news site for a sales team. GitHub updates it three times a day. The company list and stories are locked with a team password; only locked files are kept here.

**Never upload an Excel file or a plain company list here. This repository is public.**

## Set up once
1. Settings > Secrets and variables > Actions > New repository secret. Name: `SITE_PASSWORD`. Value: the team password.
2. Settings > Pages > Build and deployment > Source: **GitHub Actions**.
3. Actions > Update news and site > Run workflow. The first run can take 10 to 15 minutes.

## Change the company list
1. Open the site, go to Watchlist and add names or an Excel file.
2. Press **Save list**. You get a locked file named `companies.lock`.
3. Upload that file into the `data` folder here, replacing the old one.

## Change the password
Add the current password as a secret named `SITE_PASSWORD_OLD`, put the new one in `SITE_PASSWORD`, and run the workflow. Then delete `SITE_PASSWORD_OLD`. Old locked files stay in this repository's history and still open with the old password.

## YouTube interviews (optional)
Add a free YouTube Data API key as a secret named `YT_KEY`.
