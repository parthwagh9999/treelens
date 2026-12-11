// Shared TypeScript inferencer & CSV parser/exporter for TreeLens
(function (global) {
  function toPascalCase(str) {
    const clean = String(str || "Item")
      .replace(/[^a-zA-Z0-9]+(.)/g, (_, c) => c.toUpperCase())
      .replace(/[^a-zA-Z0-9]/g, "");
    const out = clean ? clean[0].toUpperCase() + clean.slice(1) : "Item";
    return /^[0-9]/.test(out) ? "T" + out : out;
  }

  function inferTs(input, rootName = "Root") {
    const defs = [];
    const usedNames = new Set();

    function allocName(base) {
      let name = toPascalCase(base);
      if (!usedNames.has(name)) {
        usedNames.add(name);
        return name;
      }
      let n = 2;
      while (usedNames.has(`${name}${n}`)) n++;
      const unique = `${name}${n}`;
      usedNames.add(unique);
      return unique;
    }

    function mergeObjectTypes(objs, hintName) {
      const ifaceName = allocName(hintName);
      const keySet = new Set();
      objs.forEach((o) => Object.keys(o).forEach((k) => keySet.add(k)));

      const lines = [];
      for (const key of keySet) {
        const vals = [];
        let optional = false;
        for (const o of objs) {
          if (Object.prototype.hasOwnProperty.call(o, key)) {
            vals.push(o[key]);
          } else {
            optional = true;
          }
        }
        const types = new Set();
        const nestedObjs = [];
        for (const v of vals) {
          if (v === null) types.add("null");
          else if (Array.isArray(v)) types.add(resolveType(v, key + "Item"));
          else if (typeof v === "object") nestedObjs.push(v);
          else types.add(typeof v);
        }
        if (nestedObjs.length) {
          types.add(mergeObjectTypes(nestedObjs, key));
        }
        const safeKey = /^[a-z_$][\w$]*$/i.test(key) ? key : JSON.stringify(key);
        const typeStr = [...types].join(" | ") || "unknown";
        lines.push(`  ${safeKey}${optional ? "?" : ""}: ${typeStr};`);
      }

      defs.push(`export interface ${ifaceName} {\n${lines.join("\n")}\n}`);
      return ifaceName;
    }

    function resolveType(val, hintName) {
      if (val === null) return "null";
      if (Array.isArray(val)) {
        if (!val.length) return "unknown[]";
        const primTypes = new Set();
        const objItems = [];
        let hasNestedArray = false;
        const arrTypes = new Set();

        for (const item of val) {
          if (item === null) primTypes.add("null");
          else if (Array.isArray(item)) {
            hasNestedArray = true;
            arrTypes.add(resolveType(item, hintName + "Nested"));
          } else if (typeof item === "object") {
            objItems.push(item);
          } else {
            primTypes.add(typeof item);
          }
        }

        const unionParts = [...primTypes];
        if (objItems.length) {
          unionParts.push(mergeObjectTypes(objItems, hintName));
        }
        if (hasNestedArray) {
          arrTypes.forEach((t) => unionParts.push(t));
        }
        if (!unionParts.length) return "unknown[]";
        if (unionParts.length === 1) return `${unionParts[0]}[]`;
        return `(${unionParts.join(" | ")})[]`;
      }
      if (typeof val === "object") {
        return mergeObjectTypes([val], hintName);
      }
      return typeof val;
    }

    if (Array.isArray(input)) {
      const elemType = resolveType(input, rootName + "Item");
      if (defs.length) {
        return `export type ${rootName} = ${elemType};\n\n${defs.slice().reverse().join("\n\n")}`;
      }
      return `export type ${rootName} = ${elemType};`;
    }

    if (input !== null && typeof input === "object") {
      const rootIface = mergeObjectTypes([input], rootName);
      if (rootIface !== rootName) {
        return `export type ${rootName} = ${rootIface};\n\n${defs.slice().reverse().join("\n\n")}`;
      }
      return defs.slice().reverse().join("\n\n");
    }

    return `export type ${rootName} = ${input === null ? "null" : typeof input};`;
  }

  function detectCsvDelimiter(firstLine) {
    const candidates = [",", ";", "\t"];
    let best = ",";
    let bestCount = 0;
    for (const delim of candidates) {
      let inQ = false;
      let count = 0;
      for (let i = 0; i < firstLine.length; i++) {
        const ch = firstLine[i];
        if (ch === '"') inQ = !inQ;
        else if (ch === delim && !inQ) count++;
      }
      if (count > bestCount) {
        bestCount = count;
        best = delim;
      }
    }
    return bestCount > 0 ? best : null;
  }

  function parseCsv(text) {
    if (!text || !text.trim()) return null;
    const firstNewline = text.search(/\r?\n/);
    const firstLine = firstNewline === -1 ? text : text.slice(0, firstNewline);
    const delimiter = detectCsvDelimiter(firstLine);
    if (!delimiter) return null;

    const rows = [];
    let row = [];
    let cell = "";
    let inQ = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQ) {
        if (ch === '"') {
          if (text[i + 1] === '"') {
            cell += '"';
            i++;
          } else {
            inQ = false;
          }
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"') {
          inQ = true;
        } else if (ch === delimiter) {
          row.push(cell);
          cell = "";
        } else if (ch === "\r" && text[i + 1] === "\n") {
          row.push(cell);
          if (row.some((c) => c.length > 0) || row.length > 1) rows.push(row);
          row = [];
          cell = "";
          i++;
        } else if (ch === "\n" || ch === "\r") {
          row.push(cell);
          if (row.some((c) => c.length > 0) || row.length > 1) rows.push(row);
          row = [];
          cell = "";
        } else {
          cell += ch;
        }
      }
    }
    row.push(cell);
    if (row.some((c) => c.length > 0)) rows.push(row);

    if (rows.length < 2 || rows[0].length < 2) return null;
    return { headers: rows[0], rows: rows.slice(1), delimiter };
  }

  function jsonArrayToCsv(arr) {
    if (!Array.isArray(arr) || !arr.length || typeof arr[0] !== "object" || arr[0] === null) return null;
    const keys = [...new Set(arr.flatMap((o) => (o && typeof o === "object" && !Array.isArray(o) ? Object.keys(o) : [])))];
    if (!keys.length) return null;
    const esc = (v) => {
      const raw = v !== null && typeof v === "object" ? JSON.stringify(v) : String(v ?? "");
      return `"${raw.replace(/"/g, '""')}"`;
    };
    return [keys.map(esc).join(","), ...arr.map((o) => keys.map((k) => esc(o?.[k])).join(","))].join("\n");
  }

  global.TreeLensCore = {
    inferTs,
    parseCsv,
    jsonArrayToCsv
  };
})(typeof window !== "undefined" ? window : globalThis);
