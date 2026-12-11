# Bookshelf

![Bookshelf screenshot](screenshot.png)

A responsive book discovery and reading list app built with HTML, CSS and vanilla JavaScript, powered by the [Open Library API](https://openlibrary.org/developers/api).

**Live demo:** https://UchennaOhiaeri.github.io/bookshelf/

## Features

- Search books by title, author or both
- Book cards with covers, titles, authors and publication years
- Details view with description and subjects
- Favourites you can add and remove
- Reading list with three statuses: Want to Read, Currently Reading, Completed
- Filter the reading list by status
- Favourites and reading list saved in localStorage
- Loading, empty and error states, with retry on failed searches
- Graceful fallbacks for missing covers and incomplete API data
- Responsive layout, semantic HTML, keyboard-accessible controls

## Tech

- HTML5, CSS3 (custom properties, grid, flexbox), vanilla JavaScript (ES2020)
- Fetch API with async/await
- No frameworks or libraries

## Run locally

```bash
git clone https://github.com/UchennaOhiaeri/bookshelf.git
cd bookshelf
python -m http.server 8000
```

Then open http://localhost:8000. You can also use the VS Code Live Server extension.

## API endpoints used

| Purpose | Endpoint |
| --- | --- |
| Search | `https://openlibrary.org/search.json?q={query}` |
| Book details | `https://openlibrary.org/works/{id}.json` |
| Covers | `https://covers.openlibrary.org/b/id/{cover_id}-M.jpg` |

## Author

Uchenna Ohiaeri, Computer Science, Anchor University Lagos
