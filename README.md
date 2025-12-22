# Obsidian Kanban Plugin

Create markdown-backed Kanban boards in [Obsidian](https://obsidian.md/)

- [Bugs, Issues, & Feature Requests](https://github.com/mgmeyers/obsidian-kanban/issues)
- [Development Roadmap](https://github.com/mgmeyers/obsidian-kanban/projects/1)

![Screen Shot 2021-09-16 at 12.58.22 PM.png](https://github.com/mgmeyers/obsidian-kanban/blob/main/docs/Assets/Screen%20Shot%202021-09-16%20at%2012.58.22%20PM.png)

![Screen Shot 2021-09-16 at 1.10.38 PM.png](https://github.com/mgmeyers/obsidian-kanban/blob/main/docs/Assets/Screen%20Shot%202021-09-16%20at%201.10.38%20PM.png)

## Documentation

Find the plugin documentation here: [Obsidian Kanban Plugin Documentation](https://publish.obsidian.md/kanban/)

## Support

If you find this plugin useful and would like to support its development, you can sponsor [me](https://github.com/mgmeyers) on Github, or buy me a coffee.

[![GitHub Sponsors](https://img.shields.io/github/sponsors/mgmeyers?label=Sponsor&logo=GitHub%20Sponsors&style=for-the-badge)](https://github.com/sponsors/mgmeyers)

<a href="https://www.buymeacoffee.com/mgme"><img src="https://img.buymeacoffee.com/button-api/?text=Buy me a coffee&emoji=&slug=mgme&button_colour=5F7FFF&font_colour=ffffff&font_family=Lato&outline_colour=000000&coffee_colour=FFDD00"></a>

## Custom Fork Changelog
- Updated manifest metadata and base config for custom fork. [#01](https://github.com/rajalokan/obsidian-kanban/pull/1)
- Tag colors now cascade to child tags via longest-prefix matching (e.g., color set for `#Work` also applies to `#Work/FeatureX`). [#02](https://github.com/rajalokan/obsidian-kanban/pull/2)
- Status menu re-ordered and simplified to `ToDo [ ]`, `In Progress [~]`, `Done [X]`, and `Cancelled [-]` only. [#03](https://github.com/rajalokan/obsidian-kanban/pull/3)
- Lane-driven status/date automation: moving cards into `Weekday`/`Later`/`Wishlist` lanes auto-inserts an appropriate date (weekdays, next Monday for Later, first day three months out for Wishlist, etc.). [#04](https://github.com/rajalokan/obsidian-kanban/pull/4)
- Added “Rename tags” button with compact modal; This button action normalizes hashes and renames tags across all cards (including archive) with hierarchical tag support. [#05](https://github.com/rajalokan/obsidian-kanban/pull/5)

- Intorcuded `Epics sidebar`, hover-to-open, default “This week” filter, filters for All/This week/Later/Wishlist, and tag tree grouped by top-level roots, showing only the child segment.[#06](https://github.com/rajalokan/obsidian-kanban/pull/6)

