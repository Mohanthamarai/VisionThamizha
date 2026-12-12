import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { AnalysisResult, SourceInfo } from '../../types';
import { TAMIL_SOURCE_DATABASE } from '../services/sources';

const DB_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DB_DIR, 'vision_thamizha.db');

let dbInstance: DatabaseSync | null = null;

export function getDatabase(): DatabaseSync {
  if (dbInstance) return dbInstance;

  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }

  const db = new DatabaseSync(DB_PATH);

  // Initialize Schema
  db.exec(`
    CREATE TABLE IF NOT EXISTS analyses (
      analysis_id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      input_type TEXT NOT NULL,
      raw_input TEXT NOT NULL,
      language TEXT NOT NULL,
      extracted_claim TEXT NOT NULL,
      claim_assessment TEXT NOT NULL,
      classification TEXT NOT NULL,
      confidence REAL,
      evidence_strength TEXT,
      json_data TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sources (
      domain TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      tier TEXT NOT NULL,
      reliability_score REAL NOT NULL,
      category TEXT NOT NULL,
      is_verified_media INTEGER NOT NULL,
      description TEXT
    );

    CREATE TABLE IF NOT EXISTS ml_audit_logs (
      id TEXT PRIMARY KEY,
      timestamp TEXT NOT NULL,
      service TEXT NOT NULL,
      action TEXT NOT NULL,
      status TEXT NOT NULL,
      details TEXT
    );
  `);

  // Seed default sources if empty
  const countStmt = db.prepare('SELECT COUNT(*) as count FROM sources');
  const result = countStmt.get() as { count: number | bigint };
  if (Number(result.count) === 0) {
    const insertSource = db.prepare(`
      INSERT INTO sources (domain, name, tier, reliability_score, category, is_verified_media, description)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const [key, src] of Object.entries(TAMIL_SOURCE_DATABASE)) {
      insertSource.run(
        key.toLowerCase(),
        src.name,
        src.tier,
        src.reliability_score,
        src.category,
        src.is_verified_media ? 1 : 0,
        src.description || ''
      );
    }
  }

  dbInstance = db;
  return dbInstance;
}

export function saveAnalysis(analysis: AnalysisResult): void {
  const db = getDatabase();
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO analyses (
      analysis_id, created_at, input_type, raw_input, language, 
      extracted_claim, claim_assessment, classification, confidence, 
      evidence_strength, json_data
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    analysis.analysis_id,
    analysis.created_at,
    analysis.input_type,
    analysis.raw_input,
    analysis.language,
    analysis.extracted_claim,
    analysis.claim_assessment,
    analysis.classification,
    analysis.confidence !== null ? analysis.confidence : null,
    analysis.evidence_strength || null,
    JSON.stringify(analysis)
  );
}

export function getAnalysisById(id: string): AnalysisResult | null {
  const db = getDatabase();
  const stmt = db.prepare('SELECT json_data FROM analyses WHERE analysis_id = ?');
  const row = stmt.get(id) as { json_data: string } | undefined;
  if (!row) return null;
  return JSON.parse(row.json_data) as AnalysisResult;
}

export function getRecentAnalyses(limit: number = 50): AnalysisResult[] {
  const db = getDatabase();
  const stmt = db.prepare('SELECT json_data FROM analyses ORDER BY created_at DESC LIMIT ?');
  const rows = stmt.all(limit) as { json_data: string }[];
  return rows.map((r) => JSON.parse(r.json_data) as AnalysisResult);
}

export function getAllSources(): SourceInfo[] {
  const db = getDatabase();
  const stmt = db.prepare('SELECT * FROM sources');
  const rows = stmt.all() as any[];
  return rows.map((r) => ({
    name: r.name,
    domain: r.domain,
    tier: r.tier,
    reliability_score: Number(r.reliability_score),
    category: r.category,
    is_verified_media: Boolean(r.is_verified_media),
    description: r.description,
  }));
}

export function saveOrUpdateSource(source: SourceInfo): void {
  const db = getDatabase();
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO sources (domain, name, tier, reliability_score, category, is_verified_media, description)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    source.domain.toLowerCase(),
    source.name,
    source.tier,
    source.reliability_score,
    source.category,
    source.is_verified_media ? 1 : 0,
    source.description || ''
  );
}

export function logMLAudit(service: string, action: string, status: string, details: any): void {
  try {
    const db = getDatabase();
    const stmt = db.prepare(`
      INSERT INTO ml_audit_logs (id, timestamp, service, action, status, details)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      `audit_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      new Date().toISOString(),
      service,
      action,
      status,
      typeof details === 'string' ? details : JSON.stringify(details)
    );
  } catch (err) {
    console.error('Failed to write ML audit log:', err);
  }
}

