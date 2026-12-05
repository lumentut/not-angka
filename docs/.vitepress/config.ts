import { defineConfig } from "vitepress";

// Served at https://<user>.github.io/not-angka/: the base must match the repository name.
export default defineConfig({
  title: "not-angka",
  description: "Render numbered music notation (Not Angka, Jianpu) from JSON and play it in the browser.",
  base: "/not-angka/",
  cleanUrls: true,
  lastUpdated: true,
  // Pages link to files of the repository (examples/...), which are not part of the site.
  ignoreDeadLinks: true,
  themeConfig: {
    nav: [
      { text: "Guide", link: "/guide" },
      { text: "API", link: "/api" },
      { text: "Live demo", link: "/demo" },
      { text: "npm", link: "https://www.npmjs.com/package/@nodelyra/not-angka" },
    ],
    sidebar: [
      {
        text: "Documentation",
        items: [
          { text: "Getting started", link: "/guide" },
          { text: "Score JSON reference", link: "/score" },
          { text: "API", link: "/api" },
          { text: "Styling and words", link: "/styling" },
          { text: "Frameworks", link: "/frameworks" },
          { text: "Package and development", link: "/package" },
          { text: "Live demo", link: "/demo" },
        ],
      },
    ],
    socialLinks: [{ icon: "github", link: "https://github.com/lumentut/not-angka" }],
    search: { provider: "local" },
    editLink: { pattern: "https://github.com/lumentut/not-angka/edit/main/docs/:path", text: "Edit this page on GitHub" },
    footer: { message: "Released under the MIT licence.", copyright: "© yohaneslumentut" },
  },
});
