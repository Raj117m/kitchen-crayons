# Google Sheet copy for Kitchen Crayons

A separate Google Sheet that keeps a readable copy of every sale, raw material, invoice,
commission item and menu change. The shared database stays the main copy.

## Set up (about 3 minutes, in the owner's Google account)

1. Make a new Google Sheet and name it **Kitchen Crayons records**.
2. **Extensions > Apps Script**. Delete what is there, paste all of `backup.gs`, press **Save**.
3. **Deploy > New deployment**, type **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
4. Press **Deploy**, then **Authorize access** and allow it (it is your own script). Copy the **Web app URL** (it ends in `/exec`).
5. Open the owner app, scroll to the bottom, press **Google Sheet**, paste the address, press **Connect**.
6. Press **Send everything now** once, so the Sheet also gets what was saved before.

After that every new record is copied by itself within a few seconds.

## Good to know

- The Web app address works like a key. It is kept in the app's server store, never in the code or on staff phones. Do not share it.
- Changing `backup.gs` later needs **Deploy > Manage deployments > Edit > New version**, otherwise the old code keeps running.
- If the Sheet is slow or offline, saving in the app still works. Press **Send everything now** to catch up.
- Customer names and phone numbers of invoices are copied too. Share the Sheet only with people who should see them.
