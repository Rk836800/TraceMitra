import initSqlJs, { type Database } from "sql.js";
import sqliteWasmUrl from "sql.js/dist/sql-wasm.wasm?url";

import type { AnalysisResult, HistoryEntry } from "@/lib/analysis-types";
import { MAX_HISTORY_ITEMS } from "@/lib/sandbox-limits";

const DATABASE_NAME = "tracemitra-local";
const DATABASE_STORE = "files";
const DATABASE_KEY = "analysis.sqlite";
let databasePromise: Promise<Database> | null = null;

function openFileStore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("Browser-local storage is unavailable in this session."));
      return;
    }

    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(DATABASE_STORE)) {
        database.createObjectStore(DATABASE_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local history storage."));
  });
}

async function readDatabaseBytes(): Promise<Uint8Array | undefined> {
  const store = await openFileStore();
  return new Promise((resolve, reject) => {
    const transaction = store.transaction(DATABASE_STORE, "readonly");
    const request = transaction.objectStore(DATABASE_STORE).get(DATABASE_KEY);
    request.onsuccess = () => {
      const saved = request.result as Uint8Array | ArrayBuffer | undefined;
      if (saved instanceof Uint8Array) resolve(saved);
      else if (saved instanceof ArrayBuffer) resolve(new Uint8Array(saved));
      else resolve(undefined);
    };
    request.onerror = () => reject(request.error ?? new Error("Could not read local history."));
    transaction.oncomplete = () => store.close();
    transaction.onerror = () => {
      store.close();
      reject(transaction.error ?? new Error("Could not read local history."));
    };
  });
}

async function persistDatabase(database: Database): Promise<void> {
  const store = await openFileStore();
  return new Promise((resolve, reject) => {
    const transaction = store.transaction(DATABASE_STORE, "readwrite");
    transaction.objectStore(DATABASE_STORE).put(database.export(), DATABASE_KEY);
    transaction.oncomplete = () => {
      store.close();
      resolve();
    };
    transaction.onerror = () => {
      store.close();
      reject(transaction.error ?? new Error("Could not save local history."));
    };
    transaction.onabort = () => {
      store.close();
      reject(transaction.error ?? new Error("Could not save local history."));
    };
  });
}

async function getDatabase(): Promise<Database> {
  if (!databasePromise) {
    databasePromise = (async () => {
      const SQL = await initSqlJs({ locateFile: () => sqliteWasmUrl });
      const bytes = await readDatabaseBytes();
      const database = bytes ? new SQL.Database(bytes) : new SQL.Database();
      database.run(`
        CREATE TABLE IF NOT EXISTS analyses (
          id TEXT PRIMARY KEY,
          created_at INTEGER NOT NULL,
          source TEXT NOT NULL,
          result_json TEXT NOT NULL
        );
      `);
      return database;
    })().catch((error: unknown) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

export async function listHistory(): Promise<HistoryEntry[]> {
  const database = await getDatabase();
  const statement = database.prepare(
    "SELECT id, created_at, source, result_json FROM analyses ORDER BY created_at DESC LIMIT ?",
  );
  const rows: HistoryEntry[] = [];
  try {
    statement.bind([MAX_HISTORY_ITEMS]);
    while (statement.step()) {
      const row = statement.getAsObject();
      const id = row["id"];
      const createdAt = row["created_at"];
      const source = row["source"];
      const resultJson = row["result_json"];
      if (
        typeof id === "string" &&
        typeof createdAt === "number" &&
        typeof source === "string" &&
        typeof resultJson === "string"
      ) {
        rows.push({
          id,
          createdAt,
          source,
          result: JSON.parse(resultJson) as AnalysisResult,
        });
      }
    }
  } finally {
    statement.free();
  }
  return rows;
}

export async function saveHistory(source: string, result: AnalysisResult): Promise<HistoryEntry> {
  const database = await getDatabase();
  const entry: HistoryEntry = {
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    source,
    result,
  };
  const statement = database.prepare(
    "INSERT INTO analyses (id, created_at, source, result_json) VALUES (?, ?, ?, ?)",
  );
  try {
    statement.run([entry.id, entry.createdAt, entry.source, JSON.stringify(entry.result)]);
  } finally {
    statement.free();
  }
  database.run(
    "DELETE FROM analyses WHERE id NOT IN (SELECT id FROM analyses ORDER BY created_at DESC LIMIT ?)",
    [MAX_HISTORY_ITEMS],
  );
  await persistDatabase(database);
  return entry;
}

export async function deleteHistory(id: string): Promise<void> {
  const database = await getDatabase();
  const statement = database.prepare("DELETE FROM analyses WHERE id = ?");
  try {
    statement.run([id]);
  } finally {
    statement.free();
  }
  await persistDatabase(database);
}