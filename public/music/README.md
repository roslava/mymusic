# Adding music

1. Run `npm run dev` and open the local site.
2. Choose **Manage music**, select the audio file, enter its details, and add it.
3. Optionally select tracks for **Album of the week** and save.
4. Create mixes in the **Create a mix** section. Choose a name, description,
   optional cover, and select tracks from the project library. Add new tracks
   using the audio form above the mix form.
5. Run `npm run build`, then deploy the updated `dist/` folder as usual.

Manage music saves audio, covers, and the catalog directly into this project.
Removing a track in the local admin removes it from the project catalog as well.
The deployed site is read-only; likes, listening history, and playlists remain
local to each visitor's browser.
