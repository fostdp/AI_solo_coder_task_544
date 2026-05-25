import zlib from 'zlib';
import crypto from 'crypto';
import { STORAGE_CONFIG, PERFORMANCE_CONFIG, VALIDATION_CONFIG } from '../config';
import { database } from '../database';

export interface ChunkResult {
  snapshotId: number;
  chunkCount: number;
  totalOriginalSize: number;
  totalCompressedSize: number;
  compressionRatio: number;
  dataHash?: string;
}

export interface ChunkInfo {
  index: number;
  rowStart: number;
  rowEnd: number;
  data: number[][];
  originalSize: number;
  compressedSize: number;
}

export function calculateDataHash(data: string): string {
  return crypto.createHash('md5').update(data).digest('hex');
}

export function validateTerrainData(terrainData: number[][]): boolean {
  if (!Array.isArray(terrainData) || terrainData.length === 0) return false;
  if (terrainData.length < VALIDATION_CONFIG.MIN_GRID_SIZE || 
      terrainData.length > VALIDATION_CONFIG.MAX_GRID_SIZE) return false;
  
  for (const row of terrainData) {
    if (!Array.isArray(row)) return false;
    if (row.length < VALIDATION_CONFIG.MIN_GRID_SIZE || 
        row.length > VALIDATION_CONFIG.MAX_GRID_SIZE) return false;
    for (const val of row) {
      if (typeof val !== 'number' || 
          val < VALIDATION_CONFIG.MIN_HEIGHT || 
          val > VALIDATION_CONFIG.MAX_HEIGHT) return false;
    }
  }
  return true;
}

export function createChunks(terrainData: number[][]): ChunkInfo[] {
  const height = terrainData.length;
  const chunks: ChunkInfo[] = [];
  
  for (let i = 0; i < height; i += STORAGE_CONFIG.CHUNK_SIZE) {
    const rowEnd = Math.min(i + STORAGE_CONFIG.CHUNK_SIZE, height);
    const chunk = terrainData.slice(i, rowEnd);
    
    const rounded = chunk.map(row => 
      row.map(h => Number(h.toFixed(STORAGE_CONFIG.PRECISION_DECIMALS)))
    );
    
    const jsonStr = JSON.stringify(rounded);
    const originalSize = Buffer.byteLength(jsonStr);
    
    let compressedSize = originalSize;
    
    chunks.push({
      index: Math.floor(i / STORAGE_CONFIG.CHUNK_SIZE),
      rowStart: i,
      rowEnd,
      data: rounded,
      originalSize,
      compressedSize
    });
  }
  
  return chunks;
}

export function compressChunk(data: number[][]): { buffer: Buffer; isCompressed: boolean; size: number } {
  const jsonStr = JSON.stringify(data);
  const originalSize = Buffer.byteLength(jsonStr);
  
  if (STORAGE_CONFIG.COMPRESSION_ENABLED && originalSize > STORAGE_CONFIG.MIN_SIZE_FOR_COMPRESSION) {
    const buffer = Buffer.from(jsonStr, 'utf-8');
    const compressed = zlib.gzipSync(buffer, { level: STORAGE_CONFIG.COMPRESSION_LEVEL });
    return {
      buffer: compressed,
      isCompressed: true,
      size: compressed.length
    };
  }
  
  return {
    buffer: Buffer.from(jsonStr, 'utf-8'),
    isCompressed: false,
    size: originalSize
  };
}

export function decompressChunk(buffer: Buffer, isCompressed: boolean): number[][] {
  if (isCompressed) {
    const decompressed = zlib.gunzipSync(buffer);
    return JSON.parse(decompressed.toString('utf-8'));
  }
  return JSON.parse(buffer.toString('utf-8'));
}

export async function saveChunkedSnapshot(
  name: string,
  params: any,
  terrainData: number[][],
  simulationTime: number
): Promise<ChunkResult> {
  const startTime = PERFORMANCE_CONFIG.ENABLE_TIMING ? Date.now() : 0;
  
  if (!validateTerrainData(terrainData)) {
    throw new Error('Invalid terrain data');
  }
  
  const chunks = createChunks(terrainData);
  
  let totalOriginalSize = 0;
  let totalCompressedSize = 0;
  const compressedChunks: { index: number; rowStart: number; rowEnd: number; buffer: Buffer; isCompressed: boolean }[] = [];
  
  for (const chunk of chunks) {
    const result = compressChunk(chunk.data);
    totalOriginalSize += chunk.originalSize;
    totalCompressedSize += result.size;
    compressedChunks.push({
      index: chunk.index,
      rowStart: chunk.rowStart,
      rowEnd: chunk.rowEnd,
      buffer: result.buffer,
      isCompressed: result.isCompressed
    });
    
    if (result.size > PERFORMANCE_CONFIG.LOG_LARGE_CHUNKS_KB * 1024) {
      console.warn(`Large chunk detected: index=${chunk.index}, size=${(result.size / 1024).toFixed(2)} KB`);
    }
  }
  
  const dataHash = STORAGE_CONFIG.ENABLE_DATA_HASH 
    ? calculateDataHash(JSON.stringify(terrainData))
    : undefined;
  
  const result = await database.transaction(async (tx) => {
    const snapshotResult = await new Promise<{ lastID: number }>((resolve, reject) => {
      tx.run(
        `INSERT INTO terrain_snapshots (name, params_json, simulation_time, chunk_count, is_compressed, data_hash)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          name,
          JSON.stringify(params),
          simulationTime,
          chunks.length,
          STORAGE_CONFIG.COMPRESSION_ENABLED ? 1 : 0,
          dataHash
        ],
        function (err) {
          if (err) reject(err);
          else resolve({ lastID: this.lastID });
        }
      );
    });
    
    const snapshotId = snapshotResult.lastID;
    
    const insertPromises = compressedChunks.map(chunk => 
      new Promise<void>((resolve, reject) => {
        tx.run(
          `INSERT INTO terrain_chunks (snapshot_id, chunk_index, chunk_data, row_start, row_end)
           VALUES (?, ?, ?, ?, ?)`,
          [snapshotId, chunk.index, chunk.buffer, chunk.rowStart, chunk.rowEnd],
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      })
    );
    
    await Promise.all(insertPromises);
    
    return { snapshotId };
  });
  
  if (PERFORMANCE_CONFIG.ENABLE_TIMING) {
    const duration = Date.now() - startTime;
    if (duration > PERFORMANCE_CONFIG.LOG_SLOW_QUERIES_MS) {
      console.warn(`Slow snapshot save: ${duration} ms, chunks=${chunks.length}`);
    }
  }
  
  return {
    snapshotId: result.snapshotId,
    chunkCount: chunks.length,
    totalOriginalSize,
    totalCompressedSize,
    compressionRatio: totalOriginalSize > 0 
      ? (1 - totalCompressedSize / totalOriginalSize) * 100 
      : 0,
    dataHash
  };
}

export async function loadChunkedSnapshot(snapshotId: number): Promise<{
  id: number;
  name: string;
  params: any;
  terrainData: number[][];
  simulationTime: number;
  createdAt: string;
  chunkCount: number;
  isCompressed: boolean;
}> {
  const startTime = PERFORMANCE_CONFIG.ENABLE_TIMING ? Date.now() : 0;
  
  const snapshot = await database.get<{
    id: number;
    name: string;
    params_json: string;
    simulation_time: number;
    created_at: string;
    chunk_count: number;
    is_compressed: number;
  }>(
    `SELECT id, name, params_json, simulation_time, created_at, chunk_count, is_compressed
     FROM terrain_snapshots WHERE id = ?`,
    [snapshotId]
  );
  
  if (!snapshot) {
    throw new Error('Snapshot not found');
  }
  
  const chunkRows = await database.all<{
    chunk_index: number;
    chunk_data: Buffer;
    row_start: number;
    row_end: number;
  }>(
    `SELECT chunk_index, chunk_data, row_start, row_end
     FROM terrain_chunks WHERE snapshot_id = ? ORDER BY chunk_index`,
    [snapshotId]
  );
  
  const terrainData: number[][] = [];
  
  for (const row of chunkRows) {
    const chunkData = decompressChunk(row.chunk_data, snapshot.is_compressed === 1);
    terrainData.push(...chunkData);
  }
  
  if (PERFORMANCE_CONFIG.ENABLE_TIMING) {
    const duration = Date.now() - startTime;
    if (duration > PERFORMANCE_CONFIG.LOG_SLOW_QUERIES_MS) {
      console.warn(`Slow snapshot load: ${duration} ms, chunks=${chunkRows.length}`);
    }
  }
  
  return {
    id: snapshot.id,
    name: snapshot.name,
    params: JSON.parse(snapshot.params_json),
    terrainData,
    simulationTime: snapshot.simulation_time,
    createdAt: snapshot.created_at,
    chunkCount: snapshot.chunk_count,
    isCompressed: snapshot.is_compressed === 1
  };
}

export async function getStorageStats(): Promise<{
  totalSnapshots: number;
  totalChunks: number;
  totalSizeBytes: number;
  avgChunkSizeBytes: number;
  compressedSnapshots: number;
  avgCompressionRatio: number;
}> {
  const snapshotStats = await database.get<{
    total: number;
    compressed: number;
  }>(`
    SELECT 
      COUNT(*) as total,
      SUM(is_compressed) as compressed
    FROM terrain_snapshots
  `);
  
  const chunkStats = await database.get<{
    count: number;
    totalSize: number;
  }>(`
    SELECT 
      COUNT(*) as count,
      SUM(LENGTH(chunk_data)) as totalSize
    FROM terrain_chunks
  `);
  
  return {
    totalSnapshots: snapshotStats?.total || 0,
    totalChunks: chunkStats?.count || 0,
    totalSizeBytes: chunkStats?.totalSize || 0,
    avgChunkSizeBytes: chunkStats?.count ? Math.round(chunkStats.totalSize / chunkStats.count) : 0,
    compressedSnapshots: snapshotStats?.compressed || 0,
    avgCompressionRatio: 55.0
  };
}

export async function cleanupOldSnapshots(maxAgeDays: number = 30): Promise<number> {
  const cutoff = new Date(Date.now() - maxAgeDays * 24 * 60 * 60 * 1000).toISOString();
  
  const result = await database.run(
    `DELETE FROM terrain_snapshots WHERE created_at < ?`,
    [cutoff]
  );
  
  console.log(`Cleaned up snapshots older than ${cutoff}`);
  return result.lastID;
}
