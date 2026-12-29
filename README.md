# Crate

A music player for your own audio files. Songs, playlists and notes stay on your device.

On iPhone: open the page in Safari, tap Share, then Add to Home Screen.

Uses [jsmediatags](https://github.com/aadsm/jsmediatags) (BSD licence, in `lib/`), [jsQR](https://github.com/cozmo/jsQR) (Apache licence, in `lib/`), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT licence, in `lib/`), the Barlow Condensed and IBM Plex fonts (SIL Open Font License), and the Permanent Marker font (Apache licence, in `lib/`). The beat maker's recorded instruments, in `beat/`, are from VSCO 2 Community Edition (public domain, CC0).

`node tools/help-check.js` walks through every topic in the help guide and reports any that no longer reach the end. Add `--pictures` to remake the pictures in `help/`. Run both after changing a screen, and add new features to the list in the help guide section of `index.html`.

Play together connects two phones directly, or through Supabase Realtime when they join with a short code. The address and public key of that service are `LTS` in `index.html`. It is the Engineers Toolkit's Supabase project, and Play together only uses its public channels.

A playlist two people add to is kept in the same project, in a table and two functions of its own: `supabase/crate_shared_lists.sql`. What is stored is locked on the phones, and the key is only in the invite. Changing that file does not change the live database. The rest is described above `SHK` in `index.html`.
