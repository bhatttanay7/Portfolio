const supportedTables = new Set([
  "portfolio_locks",
  "portfolio_reviews",
  "portfolio_site",
  "portfolio_site_migrations",
  "portfolio_store",
  "portfolio_users"
]);

const tableColumns = {
  portfolio_locks: ["store_key"],
  portfolio_reviews: ["id", "user_id", "name", "review_text", "created_at"],
  portfolio_site: ["id", "content_json", "updated_at"],
  portfolio_site_migrations: ["migration_key", "applied_at"],
  portfolio_store: ["store_key", "store_value"],
  portfolio_users: [
    "id",
    "name",
    "email",
    "password_hash",
    "role",
    "created_at",
    "activated_at",
    "activation_token_hash",
    "activation_expires_at",
    "reset_token_hash",
    "reset_expires_at",
    "liked_project_ids",
    "liked_article_ids"
  ]
};

function findStatementEnd(source, start) {
  let quote = "";
  let escaped = false;
  for (let index = start; index < source.length; index += 1) {
    const character = source[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote) {
        if (source[index + 1] === quote) index += 1;
        else quote = "";
      }
    } else if (character === "'" || character === '"' || character === "`") {
      quote = character;
    } else if (character === ";") {
      return index + 1;
    }
  }
  return source.length;
}

function findInsertStatements(source) {
  const statements = [];
  let quote = "";
  let lineComment = false;
  let blockComment = false;
  let escaped = false;
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (lineComment) {
      if (character === "\n") lineComment = false;
      continue;
    }
    if (blockComment) {
      if (character === "*" && source[index + 1] === "/") {
        blockComment = false;
        index += 1;
      }
      continue;
    }
    if (quote) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote) {
        if (source[index + 1] === quote) index += 1;
        else quote = "";
      }
      continue;
    }
    if (character === "'" || character === '"' || character === "`") {
      quote = character;
      continue;
    }
    if (character === "#" || (character === "-" && source[index + 1] === "-" && /\s/.test(source[index + 2] || ""))) {
      lineComment = true;
      if (character === "-") index += 1;
      continue;
    }
    if (character === "/" && source[index + 1] === "*") {
      blockComment = true;
      index += 1;
      continue;
    }
    if (source.slice(index, index + 6).toUpperCase() !== "INSERT") continue;
    if (index > 0 && /[A-Za-z0-9_]/.test(source[index - 1])) continue;
    if (!/^\s+(?:IGNORE\s+)?INTO\b/i.test(source.slice(index + 6, index + 40))) continue;
    const end = findStatementEnd(source, index);
    statements.push(source.slice(index, end));
    index = end - 1;
  }
  return statements;
}

function readLiteral(source, start) {
  let index = start;
  while (/\s/.test(source[index] || "")) index += 1;
  const quote = source[index];
  if (quote === "'" || quote === '"') {
    index += 1;
    let value = "";
    while (index < source.length) {
      const character = source[index];
      index += 1;
      if (character === "\\") {
        if (index >= source.length) throw new Error("Unterminated escape in MySQL dump.");
        const escaped = source[index];
        index += 1;
        value += ({
          "0": "\0",
          b: "\b",
          n: "\n",
          r: "\r",
          t: "\t",
          Z: "\x1a",
          "\\": "\\",
          "'": "'",
          '"': "\""
        })[escaped] ?? escaped;
      } else if (character === quote) {
        if (source[index] === quote) {
          value += quote;
          index += 1;
        } else {
          return { value, index };
        }
      } else {
        value += character;
      }
    }
    throw new Error("Unterminated string in MySQL dump.");
  }

  const valueStart = index;
  while (index < source.length && source[index] !== "," && source[index] !== ")") index += 1;
  const raw = source.slice(valueStart, index).trim();
  if (raw.toUpperCase() === "NULL") return { value: null, index };
  if (/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(raw)) return { value: Number(raw), index };
  return { value: raw, index };
}

function readRows(statement, valuesStart, columns, table) {
  const rows = [];
  let index = valuesStart;
  while (index < statement.length) {
    while (/[\s,]/.test(statement[index] || "")) index += 1;
    if (statement[index] === ";") break;
    if (statement[index] !== "(") throw new Error(`Unexpected values syntax in ${table} INSERT.`);
    index += 1;
    const values = [];
    while (index < statement.length) {
      const parsed = readLiteral(statement, index);
      values.push(parsed.value);
      index = parsed.index;
      while (/\s/.test(statement[index] || "")) index += 1;
      if (statement[index] === ",") {
        index += 1;
        continue;
      }
      if (statement[index] === ")") {
        index += 1;
        break;
      }
      throw new Error(`Unexpected value separator in ${table} INSERT.`);
    }
    if (values.length !== columns.length) {
      throw new Error(`Column/value count mismatch in ${table} INSERT.`);
    }
    rows.push(Object.fromEntries(columns.map((column, columnIndex) => [column, values[columnIndex]])));
    while (/[\s,]/.test(statement[index] || "")) index += 1;
    if (statement[index] !== "(" && statement[index] !== ";") break;
  }
  return rows;
}

function parseInsert(statement) {
  const header = statement.match(/^\s*INSERT\s+(?:IGNORE\s+)?INTO\s+(?:`[^`]+`\s*\.\s*)?`?([A-Za-z0-9_]+)`?/i);
  if (!header) return null;
  const table = header[1];
  if (!supportedTables.has(table)) return null;

  let index = header[0].length;
  while (/\s/.test(statement[index] || "")) index += 1;
  let columns = tableColumns[table];
  if (statement[index] === "(") {
    const closing = statement.indexOf(")", index);
    if (closing < 0) throw new Error(`Missing column list terminator in ${table} INSERT.`);
    columns = [...statement.slice(index + 1, closing).matchAll(/`([^`]+)`|([A-Za-z0-9_]+)/g)]
      .map((match) => match[1] || match[2]);
    index = closing + 1;
  }
  while (/\s/.test(statement[index] || "")) index += 1;
  const values = statement.slice(index).match(/^VALUES\b/i);
  if (!values) throw new Error(`Missing VALUES clause in ${table} INSERT.`);
  return { table, rows: readRows(statement, index + values[0].length, columns, table) };
}

export function parseMysqlDump(source) {
  const tables = Object.fromEntries([...supportedTables].map((table) => [table, []]));
  for (const statement of findInsertStatements(source)) {
    const parsed = parseInsert(statement);
    if (parsed) tables[parsed.table].push(...parsed.rows);
  }
  return tables;
}

function parseJson(value, fallback, description) {
  if (Array.isArray(value) || (value && typeof value === "object")) return value;
  if (typeof value !== "string") return fallback;
  try {
    return JSON.parse(value);
  } catch (error) {
    throw new Error(`Invalid JSON in ${description}: ${error.message}`);
  }
}

function normalizeUser(user) {
  if (!user || typeof user !== "object") throw new Error("A MySQL user record is invalid.");
  const likedProjectIds = parseJson(user.likedProjectIds ?? user.liked_project_ids, [], "liked project IDs");
  const likedArticleIds = parseJson(user.likedArticleIds ?? user.liked_article_ids, [], "liked article IDs");
  if (!Array.isArray(likedProjectIds) || likedProjectIds.some((id) => typeof id !== "string")
    || !Array.isArray(likedArticleIds) || likedArticleIds.some((id) => typeof id !== "string")) {
    throw new Error("A MySQL user has invalid liked-item IDs.");
  }
  const normalized = {
    id: String(user.id || ""),
    name: String(user.name || ""),
    email: String(user.email || "").trim().toLowerCase(),
    passwordHash: String(user.passwordHash ?? user.password_hash ?? ""),
    role: String(user.role || "member"),
    createdAt: String(user.createdAt ?? user.created_at ?? new Date(0).toISOString()),
    likedProjectIds,
    likedArticleIds
  };
  for (const [target, source] of [
    ["activatedAt", "activated_at"],
    ["activationTokenHash", "activation_token_hash"],
    ["activationExpiresAt", "activation_expires_at"],
    ["resetTokenHash", "reset_token_hash"],
    ["resetExpiresAt", "reset_expires_at"]
  ]) {
    const value = user[target] ?? user[source];
    if (value !== undefined && value !== null) normalized[target] = value;
  }
  for (const key of ["activationExpiresAt", "resetExpiresAt"]) {
    if (normalized[key] !== undefined) normalized[key] = Number(normalized[key]);
  }
  if (!normalized.id || !normalized.name || !normalized.email || !normalized.passwordHash) {
    throw new Error("A MySQL user record is missing a required field.");
  }
  return normalized;
}

function normalizeReview(review) {
  if (!review || typeof review !== "object") throw new Error("A MySQL review record is invalid.");
  const normalized = {
    id: String(review.id || ""),
    userId: String(review.userId ?? review.user_id ?? ""),
    name: String(review.name || ""),
    text: String(review.text ?? review.review_text ?? ""),
    createdAt: String(review.createdAt ?? review.created_at ?? "")
  };
  if (!normalized.id || !normalized.userId || !normalized.name || !normalized.text || !normalized.createdAt) {
    throw new Error("A MySQL review record is missing a required field.");
  }
  return normalized;
}

export function extractMysqlData(tables) {
  const store = new Map((tables.portfolio_store || []).map((row) => [row.store_key, row.store_value]));
  const siteRow = (tables.portfolio_site || [])[0];
  const siteValue = siteRow?.content_json ?? store.get("site");
  if (!siteValue) throw new Error("The MySQL export does not contain portfolio site data.");
  const site = parseJson(siteValue, null, "portfolio site");
  if (!site || typeof site !== "object" || Array.isArray(site)) {
    throw new Error("The MySQL portfolio site document is invalid.");
  }

  const legacyUsers = parseJson(store.get("users"), [], "portfolio_store users");
  if (!Array.isArray(legacyUsers)) throw new Error("The MySQL portfolio users value must be an array.");
  const relationalUsers = (tables.portfolio_users || []).map(normalizeUser);
  const users = mergeUsers([
    ...(Array.isArray(legacyUsers) ? legacyUsers.map(normalizeUser) : []),
    ...relationalUsers
  ], []).users;
  const reviews = (tables.portfolio_reviews || []).map(normalizeReview);
  return { site, users, reviews };
}

function mergeCollection(primary, secondary) {
  const result = [];
  const ids = new Set();
  for (const item of [...(Array.isArray(primary) ? primary : []), ...(Array.isArray(secondary) ? secondary : [])]) {
    const id = item && typeof item.id === "string" ? item.id : "";
    if (id && ids.has(id)) continue;
    if (id) ids.add(id);
    result.push(item);
  }
  return result;
}

function mergeSite(mysqlSite, localSite) {
  const mergeObjects = (primary, secondary) => {
    if (!primary || typeof primary !== "object" || Array.isArray(primary)) return primary ?? secondary;
    if (!secondary || typeof secondary !== "object" || Array.isArray(secondary)) return primary;
    const result = { ...secondary, ...primary };
    for (const key of Object.keys(result)) {
      if (primary[key] && secondary[key] && typeof primary[key] === "object" && typeof secondary[key] === "object"
        && !Array.isArray(primary[key]) && !Array.isArray(secondary[key])) {
        result[key] = mergeObjects(primary[key], secondary[key]);
      }
    }
    return result;
  };
  const result = mergeObjects(mysqlSite, localSite);
  for (const key of ["services", "projects", "websites", "testimonials", "posts"]) {
    result[key] = mergeCollection(mysqlSite[key], localSite[key]);
  }
  return result;
}

function mergeUsers(mysqlUsers, localUsers) {
  const users = [];
  const userIds = new Map();
  const userEmails = new Map();
  const idRemap = new Map();
  for (const rawUser of [...mysqlUsers, ...localUsers]) {
    const user = normalizeUser(rawUser);
    const existingIndex = userIds.has(user.id)
      ? userIds.get(user.id)
      : userEmails.get(user.email);
    if (existingIndex === undefined) {
      const index = users.push(user) - 1;
      userIds.set(user.id, index);
      userEmails.set(user.email, index);
      idRemap.set(user.id, user.id);
      continue;
    }

    const existing = users[existingIndex];
    const merged = {
      ...existing,
      ...user,
      likedProjectIds: [...new Set([...(existing.likedProjectIds || []), ...(user.likedProjectIds || [])])],
      likedArticleIds: [...new Set([...(existing.likedArticleIds || []), ...(user.likedArticleIds || [])])]
    };
    users[existingIndex] = merged;
    userIds.set(existing.id, existingIndex);
    userIds.set(user.id, existingIndex);
    userEmails.set(existing.email, existingIndex);
    userEmails.set(user.email, existingIndex);
    for (const [sourceId, targetId] of idRemap) {
      if (targetId === existing.id) idRemap.set(sourceId, merged.id);
    }
    idRemap.set(existing.id, merged.id);
    idRemap.set(user.id, merged.id);
  }
  return { users, idRemap };
}

export function mergePortfolioData(mysqlData, localData) {
  const mergedUsers = mergeUsers(mysqlData.users || [], localData.users || []);
  const reviewById = new Map();
  for (const review of [...(mysqlData.reviews || []), ...(localData.reviews || [])]) {
    const normalized = normalizeReview(review);
    normalized.userId = mergedUsers.idRemap.get(normalized.userId) || normalized.userId;
    reviewById.set(normalized.id, normalized);
  }
  return {
    site: mergeSite(mysqlData.site, localData.site),
    users: mergedUsers.users,
    reviews: [...reviewById.values()]
  };
}
