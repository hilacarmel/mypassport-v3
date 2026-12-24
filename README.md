# MyPassport V3

The new MyPassport interface, connected to the same Supabase project as the original site.
Nothing here changes the database schema or the original `MyPassport-V268` folder.

## Run it

```bash
cd ~/Desktop/MyPassport-V3
cp ~/Desktop/MyPassport-V268/supabase-config.js .   # keys stay on your Mac, not in this repo
python3 -m http.server 3300
```

Then open http://localhost:3300/ in Chrome.

## Update it

```bash
cd ~/Desktop/MyPassport-V3 && git pull
```

## What works so far

- Sign in / create account (Supabase email + password), saved session, sign out
- Onboarding saves the profile (name, username, nationality, based in, photo) and visited countries
- Profile page shows your real data; editing it saves
- Adding a trip ("I've been") saves a country and a trip
- Stamps, globe and counts are built from your real countries and trips

## Not connected yet

Friends and swapping, stamp photos and stories, upcoming trips and itineraries, wishlist,
events, messages. Those screens are hidden or show empty states until they are wired up.
