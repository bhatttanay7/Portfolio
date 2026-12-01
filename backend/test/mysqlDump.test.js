import assert from "node:assert/strict";
import test from "node:test";
import { mergePortfolioData, parseMysqlDump } from "../src/mysqlDump.js";

test("parses MySQL INSERT rows and escaped strings without executing dump statements", () => {
  const parsed = parseMysqlDump(`
    DROP TABLE IF EXISTS \`portfolio_users\`;
    INSERT INTO \`portfolio_users\` (\`id\`, \`name\`) VALUES ('u1', 'Tanay\\'s account'), ('u2', 'Second user');
    INSERT INTO \`portfolio_store\` (\`store_key\`, \`store_value\`) VALUES ('site', '{"copy":"INSERT INTO portfolio_users VALUES"}');
  `);

  assert.deepEqual(parsed.portfolio_users, [
    { id: "u1", name: "Tanay's account" },
    { id: "u2", name: "Second user" }
  ]);
  assert.equal(parsed.portfolio_store.length, 1);
});

test("merges MySQL and local data while preserving unique records and remapping review owners", () => {
  const merged = mergePortfolioData({
    site: {
      profile: { name: "MySQL" },
      projects: [{ id: "shared", title: "MySQL version" }, { id: "mysql-only" }],
      posts: []
    },
    users: [{
      id: "mysql-user",
      name: "User",
      email: "user@example.test",
      passwordHash: "mysql-hash",
      role: "member",
      createdAt: "2026-01-01",
      likedProjectIds: ["mysql-like"],
      likedArticleIds: []
    }],
    reviews: [{ id: "review", userId: "mysql-user", name: "User", text: "Good", createdAt: "2026-01-02" }]
  }, {
    site: {
      profile: { role: "Local role" },
      projects: [{ id: "shared", title: "Local version" }, { id: "local-only" }],
      posts: []
    },
    users: [{
      id: "local-user",
      name: "User",
      email: "USER@example.test",
      passwordHash: "local-hash",
      role: "member",
      createdAt: "2026-01-01",
      likedProjectIds: ["local-like"],
      likedArticleIds: []
    }],
    reviews: []
  });

  assert.equal(merged.site.profile.name, "MySQL");
  assert.equal(merged.site.profile.role, "Local role");
  assert.deepEqual(merged.site.projects.map((project) => project.id), ["shared", "mysql-only", "local-only"]);
  assert.equal(merged.site.projects[0].title, "MySQL version");
  assert.equal(merged.users.length, 1);
  assert.equal(merged.users[0].id, "local-user");
  assert.equal(merged.users[0].passwordHash, "local-hash");
  assert.deepEqual(merged.users[0].likedProjectIds, ["mysql-like", "local-like"]);
  assert.equal(merged.reviews[0].userId, "local-user");
});
