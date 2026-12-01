# Fandom Lookup

Browser extension that translates between a Fandom article URL and its `wiki_id` / `article_id`.

| You paste | You get |
|---|---|
| `https://gameofthrones.fandom.com/wiki/Iron_Islands` | `wiki_id` 130814, `article_id` 2589 |
| `147` | `https://starwars.fandom.com/` |
| `<123, 456>`, `[123,456]`, `where wiki_id=123 and article_id=456` | the article URL |

Formatting does not matter for numbers. The first number is `wiki_id` and the second is `article_id`. Three or more numbers, or text with no number, is invalid input.

- When you open the popup on a fandom.com tab, it shows that page at once.
- **Paste** reads the clipboard and does the lookup.
- Pasted an article link: `wiki_id` and `article_id` are on top, each with a copy button.
- Pasted one or two numbers: the URL is on top, with copy and open-in-new-tab buttons.
- Below that, one shared field. Click a chip to change what it shows:
  - link view: `title` (default), `dbname`, `sql` (`where wiki_id=<id> and article_id=<id>`), `excel` (`<wiki_id> <article_id>`)
  - number view: `title` (default), `dbname`, `wiki` (wiki name)
- Tabs at the bottom:
  - **Special**: opens `Special:Analytics`, `Special:WikiConfig` or `Special:NamespaceInfo` on the wiki in a new tab.
  - **Taxonomy**: wiki and article vertical, entity type, franchise and genres. The request goes out only when you open this tab. A 401/403 or network error shows a VPN hint.
  - **Contact**: up to 5 of the wiki's admins, most recently active first, with links to their profile and talk page. Loads only when you open the tab.
- Shortcut to open the popup: `Alt+Shift+F`.

Only public Fandom endpoints. No VPN is necessary.

- URL → ids: `<wiki>/api.php?action=query&meta=siteinfo&siprop=general|variables&titles=<title>` (`wgCityId`, `pageid` and dbname as `general.wikiid`, one request)
- `wiki_id` → domain: `community.fandom.com/wikia.php?controller=WikisApi&method=getDetails&ids=<id>`
- `wiki_id article_id` → URL: the request above, then `<wiki>/api.php?action=query&meta=siteinfo&prop=info&inprop=url&pageids=<id>` (also gives dbname)
- Taxonomy: `services.fandom.com/taxonomy-delivery/wiki/<wiki_id>/<article_id>` (public, returns `window.fandomTaxonomy=…` JS)
- Admins: `<wiki>/wikia.php?controller=CommunityPage&method=getAllAdminsData`

## Install: Chrome, Arc, Dia

1. Download or unzip this folder.
2. Open `chrome://extensions` (Arc and Dia also open their extensions page from this URL).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select this folder.
5. Pin the extension to the toolbar.

Make a zip to share:

```sh
zip -r fandom-id-lookup.zip manifest.json popup.html popup.js lookup.js icons fonts
```

## Install: Safari

Safari accepts web extensions only inside a macOS app. This step needs the full Xcode app (Command Line Tools are not sufficient):

```sh
xcrun safari-web-extension-converter browser_plugin --app-name "Fandom Lookup" --macos-only
```

1. Build and run the generated project in Xcode.
2. In Safari, open **Settings → Advanced** and turn on **Show features for web developers**.
3. Open **Develop** and turn on **Allow Unsigned Extensions**. Safari turns this off again each time it restarts.
4. Open **Settings → Extensions** and turn on **Fandom Lookup**. Give it access to `fandom.com`.

To give colleagues an app they can install, you must sign and notarize it with an Apple Developer account.

Fonts: Bai Jamjuree and Inter (OFL), from the 2026 Fandom brand kit.

## Test

```sh
node lookup.test.mjs
```

It calls the live endpoints.
