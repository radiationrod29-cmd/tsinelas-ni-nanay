# Tsinelas ni Nanay — online setup

The game is a static website (HTML + JavaScript) plus your own Supabase project.
Nothing here connects to any company account.

## 1. Create the database (5 minutes)

1. Go to supabase.com and create a **new project** with your personal account. The free plan is fine.
2. Open **SQL Editor → New query**. Paste everything from `schema.sql` and click **Run**.
   You should see "Success. No rows returned". The script is safe to run again later.
3. Open **Authentication → Sign In / Providers** and turn on **Allow anonymous sign-ins**.
   Players don't make accounts; each browser gets its own anonymous ID.
4. Open **Project Settings → API** (or **Data API**) and copy:
   - the **Project URL** (looks like `https://abcd1234.supabase.co`)
   - the **anon / publishable** key

   ⚠️ Never use the **service_role** (secret) key in the website.

## 2. Connect the website

Open `config.js` and paste your two values:

```js
export const SUPABASE_URL = 'https://abcd1234.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOi...';
```

The anon key is meant to be public. The database rules in `schema.sql` decide what each player can see.

## 3. Put it online (free)

Easiest is **Netlify Drop**: go to app.netlify.com/drop and drag the files onto the page.
You get a link like `https://something.netlify.app`. Vercel or GitHub Pages work too.

The site has to be opened through a web address (http/https). Double-clicking `index.html` won't work,
because browsers block the game's modules on `file://`.

To test on your own computer: run `python3 -m http.server` inside the folder and open http://localhost:8000.

## 4. Play

- **Host:** type your name, pick a look, then **Gumawa ng room**. Add a password if you want one.
  Send the invite (code + link). Send the password separately; it's not in the link.
- **Join:** open the link (the code fills in), type the password, then **Sumali**.
- In the lobby the host can add bots, pick a card set, choose speed, and start.
- **Practice:** play alone against bots. This needs no internet and no Supabase.
- **Local test mode:** if `config.js` still has the placeholders, rooms work only between browser tabs on one computer.

## 5. Card editor (developer)

Home → **🛠 Developer: card editor**.
- Copy the original set, then change names, emoji, pictures (PNG/JPG/WEBP/GIF up to 1 MB), colours, descriptions and counts.
- Each card uses one of the built-in effects: Atake, Skip, Favor, Shuffle, Silip, Nope, or Walang epekto (combo-only).
- The Tsinelas and Mano po counts are automatic.
- Tick **Puwedeng gamitin ng ibang host** to let other hosts pick your set.
- Use **Export JSON** for backups. Card sets belong to the anonymous ID of the browser that made them,
  so export before clearing your browser or switching devices, then **Import JSON** on the new one.

## How it works (and limits)

- **Host runs the game.** The host's browser shuffles, deals and checks every move. Players send moves,
  and the database only lets each player read their own hand.
- **Trust:** the host's device holds the whole deck, so a host who opens developer tools could peek.
  That's fine among friends, but don't run paid or public tournaments on this setup.
- **If the host closes the tab,** the game pauses. When they reopen the site on the same browser, the game resumes.
  If a player leaves mid-game, a bot takes over their seat.
- **Timers:** Ayoko window about 4 s, Favor 20 s, Mano po 8 s, placing the tsinelas 15 s, each turn 60 s (then an automatic draw).
- **Old rooms:** a host's rooms older than 12 hours are cleaned up when that host makes a new room.
